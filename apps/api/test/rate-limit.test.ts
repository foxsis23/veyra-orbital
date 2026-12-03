import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { buildApp } from "../src/app.js";
import { withTestDb } from "./helpers.js";

const db = withTestDb();
beforeAll(() => db.reset());

const apps: Array<{ close(): Promise<unknown> }> = [];
afterEach(async () => {
  await Promise.all(apps.splice(0).map((a) => a.close()));
});

describe("read endpoint rate limit", () => {
  it("returns 429 RATE_LIMITED past the cap on missions and health, per route", async () => {
    const app = buildApp({ pool: db.pool, corsOrigins: [], readRateLimit: 2 });
    apps.push(app);
    for (const url of ["/api/missions", "/api/health"]) {
      expect((await app.inject({ method: "GET", url })).statusCode).toBe(200);
      expect((await app.inject({ method: "GET", url })).statusCode).toBe(200);
      const limited = await app.inject({ method: "GET", url });
      expect(limited.statusCode).toBe(429);
      expect(limited.json().error.code).toBe("RATE_LIMITED");
    }
  });

  it("does not affect normal use at the default cap", async () => {
    const app = buildApp({ pool: db.pool, corsOrigins: [] });
    apps.push(app);
    for (let i = 0; i < 30; i++) {
      expect((await app.inject({ method: "GET", url: "/api/missions" })).statusCode).toBe(200);
      expect((await app.inject({ method: "GET", url: "/api/health" })).statusCode).toBe(200);
    }
  });
});
