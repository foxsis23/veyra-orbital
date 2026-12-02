import Fastify, { type FastifyInstance, type FastifyServerOptions } from "fastify";
import helmet from "@fastify/helmet";
import cors from "@fastify/cors";
import rateLimit from "@fastify/rate-limit";
import type { Pool } from "pg";
import { fail, ok } from "./http/envelope.js";
import { installErrorHandling } from "./http/errors.js";
import { registerMissionRoutes } from "./missions/missions.routes.js";

export interface AppDeps {
  pool: Pool;
  corsOrigins: string[];
  logger?: FastifyServerOptions["logger"];
}

export function buildApp(deps: AppDeps): FastifyInstance {
  const app = Fastify({ logger: deps.logger ?? false, bodyLimit: 16 * 1024 });

  installErrorHandling(app);
  void app.register(helmet);
  void app.register(cors, { origin: deps.corsOrigins });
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
  return app;
}
