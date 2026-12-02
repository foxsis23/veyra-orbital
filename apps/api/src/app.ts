import Fastify, { type FastifyInstance, type FastifyServerOptions } from "fastify";
import helmet from "@fastify/helmet";
import cors from "@fastify/cors";
import rateLimit from "@fastify/rate-limit";
import type { Pool } from "pg";
import { fail, ok } from "./http/envelope.js";
import { installErrorHandling } from "./http/errors.js";
import { registerMissionRoutes } from "./missions/missions.routes.js";
import {
  DEFAULT_RESERVATION_RATE_LIMIT,
  reservationRoutes,
} from "./reservations/reservations.routes.js";

export interface AppDeps {
  pool: Pool;
  corsOrigins: string[];
  logger?: FastifyServerOptions["logger"];
  /** Max POST /api/reservations per IP per minute (default 5). */
  reservationRateLimit?: number;
}

export function buildApp(deps: AppDeps): FastifyInstance {
  const app = Fastify({
    logger: deps.logger ?? false,
    bodyLimit: 16 * 1024,
    // Behind the hosting proxy: use X-Forwarded-For so rate limits apply per client IP.
    trustProxy: true,
  });

  installErrorHandling(app);
  void app.register(helmet);
  void app.register(cors, {
    origin: deps.corsOrigins,
    methods: ["GET", "POST", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Idempotency-Key"],
  });
  void app.register(rateLimit, { global: false });

  app.get("/api/health", async (_req, reply) => {
    try {
      await deps.pool.query("SELECT 1");
      return ok({ db: "ok" });
    } catch (err) {
      app.log.error({ err }, "health check: database unavailable");
      return reply.status(503).send(fail("DB_UNAVAILABLE", "Database unavailable"));
    }
  });

  registerMissionRoutes(app, deps.pool);
  void app.register(reservationRoutes, {
    pool: deps.pool,
    rateLimit: deps.reservationRateLimit ?? DEFAULT_RESERVATION_RATE_LIMIT,
  });
  return app;
}
