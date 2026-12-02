import { afterEach, describe, expect, it } from "vitest";
import type { FastifyInstance } from "fastify";
import type { Pool } from "pg";
import { buildApp } from "../src/app.js";

let app: FastifyInstance | undefined;
afterEach(async () => {
  await app?.close();
});

/** Pool stub whose queries always fail, to exercise the 500 path without a database. */
const brokenPool = {
  query: () => Promise.reject(new Error("connection refused")),
  connect: () => Promise.reject(new Error("connection refused")),
} as unknown as Pool;

describe("global error handler", () => {
  it("malformed JSON → 400 BAD_REQUEST", async () => {
    app = buildApp({ pool: brokenPool, corsOrigins: [] });
    const res = await app.inject({
      method: "POST",
      url: "/api/reservations",
      headers: { "content-type": "application/json" },
      payload: "{not json",
    });
    expect(res.statusCode).toBe(400);
    expect(res.json()).toEqual({
      success: false,
      error: { code: "BAD_REQUEST", message: "Bad request" },
    });
  });

  it("unexpected failure → 500 with a generic message", async () => {
    app = buildApp({ pool: brokenPool, corsOrigins: [] });
    const res = await app.inject({ method: "GET", url: "/api/missions" });
    expect(res.statusCode).toBe(500);
    expect(res.json()).toEqual({
      success: false,
      error: { code: "INTERNAL", message: "Something went wrong" },
    });
    expect(res.body).not.toContain("connection refused");
  });
});
