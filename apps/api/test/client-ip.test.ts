import { Writable } from "node:stream";
import { randomUUID } from "node:crypto";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { buildApp } from "../src/app.js";
import { withTestDb } from "./helpers.js";

const db = withTestDb();
beforeAll(() => db.reset());

const apps: Array<{ close(): Promise<unknown> }> = [];
afterEach(async () => {
  await Promise.all(apps.splice(0).map((a) => a.close()));
});

describe("LOG_CLIENT_IP", () => {
  async function postAndCollectLogs(logClientIp: boolean | undefined): Promise<string> {
    let out = "";
    const stream = new Writable({
      write(chunk, _enc, cb) {
        out += String(chunk);
        cb();
      },
    });
    const app = buildApp({
      pool: db.pool,
      corsOrigins: [],
      logClientIp,
      logger: { level: "info", stream },
    });
    apps.push(app);
    await app.inject({
      method: "POST",
      url: "/api/reservations",
      headers: { "idempotency-key": randomUUID(), "x-forwarded-for": "198.51.100.9" },
      payload: {},
    });
    return out;
  }

  it("logs req.ip and raw x-forwarded-for when enabled", async () => {
    const logs = await postAndCollectLogs(true);
    expect(logs).toContain('"msg":"client ip"');
    expect(logs).toContain('"xForwardedFor":"198.51.100.9"');
    expect(logs).toContain('"ip":"198.51.100.9"');
  });

  it("logs nothing about the client ip by default", async () => {
    expect(await postAndCollectLogs(undefined)).not.toContain("client ip");
  });
});
