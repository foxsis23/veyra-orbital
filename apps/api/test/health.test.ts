import { afterEach, beforeAll, describe, expect, it } from "vitest";
import type { Pool } from "pg";
import { buildApp } from "../src/app.js";
import { withTestDb } from "./helpers.js";

const db = withTestDb();
beforeAll(() => db.reset());

describe("GET /api/health", () => {
  const apps: Array<{ close(): Promise<unknown> }> = [];
  afterEach(async () => {
    await Promise.all(apps.splice(0).map((a) => a.close()));
  });

  it("returns 200 with db ok", async () => {
    const app = buildApp({ pool: db.pool, corsOrigins: [] });
    apps.push(app);
    const res = await app.inject({ method: "GET", url: "/api/health" });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({ success: true, data: { db: "ok" } });
  });

  it("returns 503 DB_UNAVAILABLE when the database fails", async () => {
    const broken = { query: () => Promise.reject(new Error("boom")) } as unknown as Pool;
    const app = buildApp({ pool: broken, corsOrigins: [] });
    apps.push(app);
    const res = await app.inject({ method: "GET", url: "/api/health" });
    expect(res.statusCode).toBe(503);
    expect(res.json().error.code).toBe("DB_UNAVAILABLE");
    expect(res.json().success).toBe(false);
  });

  it("returns an envelope 404 for unknown routes", async () => {
    const app = buildApp({ pool: db.pool, corsOrigins: [] });
    apps.push(app);
    const res = await app.inject({ method: "GET", url: "/api/nope" });
    expect(res.statusCode).toBe(404);
    expect(res.json().error.code).toBe("NOT_FOUND");
  });
});
