import Fastify, { type FastifyInstance, type FastifyServerOptions } from "fastify";
import helmet from "@fastify/helmet";
import cors from "@fastify/cors";
import rateLimit from "@fastify/rate-limit";
import type { Pool } from "pg";
import { fail, ok } from "./http/envelope.js";
import { DEFAULT_TRUST_PROXY_HOPS } from "./config.js";
import { installErrorHandling } from "./http/errors.js";
import { registerMissionRoutes } from "./missions/missions.routes.js";
import { DEFAULT_READ_RATE_LIMIT } from "./http/rate-limits.js";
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
  /** Max GET /api/missions and /api/health per IP per minute (default 120). */
  readRateLimit?: number;
  /** Log req.ip and raw X-Forwarded-For on each reservation, to verify TRUST_PROXY_HOPS. */
  logClientIp?: boolean;
  /** Reverse proxies in front of the API whose X-Forwarded-For entries are trusted (default 1). */
  trustProxyHops?: number;
}

export function buildApp(deps: AppDeps): FastifyInstance {
  const trustedHops = deps.trustProxyHops ?? DEFAULT_TRUST_PROXY_HOPS;
  const app = Fastify({
    logger: deps.logger ?? false,
    bodyLimit: 16 * 1024,
    // Trust only the configured number of proxy hops (same as proxy-addr's numeric form, which
    // Fastify's types omit). `true` would take the left-most X-Forwarded-For entry, which the
    // client controls, making per-IP rate limits bypassable.
    trustProxy: (_address: string, hop: number) => hop < trustedHops,
  });

  installErrorHandling(app);
  void app.register(helmet);
  void app.register(cors, {
    origin: deps.corsOrigins,
    methods: ["GET", "POST", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Idempotency-Key"],
  });
  void app.register(rateLimit, { global: false });

  const readLimit = deps.readRateLimit ?? DEFAULT_READ_RATE_LIMIT;
  const readRateConfig = { rateLimit: { max: readLimit, timeWindow: "1 minute" } };

  // Plugin scope so the route-level rate limit config is picked up after @fastify/rate-limit loads.
  void app.register(async (scope) => {
    scope.get("/api/health", { config: readRateConfig }, async (_req, reply) => {
      try {
        await deps.pool.query("SELECT 1");
        return ok({ db: "ok" });
      } catch (err) {
        app.log.error({ err }, "health check: database unavailable");
        return reply.status(503).send(fail("DB_UNAVAILABLE", "Database unavailable"));
      }
    });
    registerMissionRoutes(scope, deps.pool, readRateConfig);
  });
  void app.register(reservationRoutes, {
    pool: deps.pool,
    rateLimit: deps.reservationRateLimit ?? DEFAULT_RESERVATION_RATE_LIMIT,
    logClientIp: deps.logClientIp ?? false,
  });
  return app;
}
