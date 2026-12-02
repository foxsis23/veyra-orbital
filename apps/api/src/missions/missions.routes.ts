import type { FastifyInstance } from "fastify";
import type { Pool } from "pg";
import { ok } from "../http/envelope.js";
import { listMissions } from "./missions.repo.js";

export function registerMissionRoutes(app: FastifyInstance, pool: Pool): void {
  app.get("/api/missions", async () => ok(await listMissions(pool)));
}
