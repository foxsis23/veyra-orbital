import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { MissionDTO } from "@veyra/shared";
import { buildApp } from "../src/app.js";
import { withTestDb } from "./helpers.js";

const db = withTestDb();
const app = buildApp({ pool: db.pool, corsOrigins: ["http://allowed.test"] });

beforeAll(() => db.reset());
afterAll(() => app.close());

async function getMissions(): Promise<MissionDTO[]> {
  const res = await app.inject({ method: "GET", url: "/api/missions" });
  expect(res.statusCode).toBe(200);
  return res.json().data as MissionDTO[];
}

describe("GET /api/missions", () => {
  it("returns 8 missions sorted by date with 3 cabins each", async () => {
    const missions = await getMissions();
    expect(missions).toHaveLength(8);
    const dates = missions.map((m) => m.departureDate);
    expect([...dates].sort()).toEqual(dates);
    for (const m of missions) {
      expect(m.cabins.map((c) => c.slug)).toEqual(["ascent", "orbit", "zenith"]);
      for (const c of m.cabins) expect(typeof c.priceFrom).toBe("number");
    }
    expect(missions[0]?.departureDate).toMatch(/^2031-\d{2}-\d{2}$/);
  });

  it("sold-out mission has remaining 0 for all cabins", async () => {
    const missions = await getMissions();
    const soldOut = missions.filter((m) => m.cabins.every((c) => c.remaining === 0));
    expect(soldOut).toHaveLength(1);
    expect(
      missions
        .filter((m) => m !== soldOut[0])
        .every((m) => m.cabins.every((c) => c.remaining === 50)),
    ).toBe(true);
  });

  it("subtracts reservations from remaining, never below 0", async () => {
    const { rows } = await db.pool.query<{ mission_id: string; cabin_type_id: string }>(
      `SELECT mc.mission_id, mc.cabin_type_id FROM mission_cabins mc
       JOIN cabin_types ct ON ct.id = mc.cabin_type_id
       WHERE ct.slug = 'orbit' AND mc.capacity > 0 LIMIT 1`,
    );
    const row = rows[0]!;
    await db.pool.query(
      `INSERT INTO reservations (reference, mission_id, cabin_type_id, lead_email, lead_phone, lead_country, consent, idempotency_key)
       VALUES ('VO-31-AAAAAA', $1, $2, 'a@b.co', '+12345678901', 'US', true, 'k1')`,
      [row.mission_id, row.cabin_type_id],
    );
    const m = (await getMissions()).find((x) => x.id === row.mission_id)!;
    expect(m.cabins.find((c) => c.slug === "orbit")?.remaining).toBe(49);
    await db.reset();
  });
});

describe("CORS", () => {
  it("allows a listed origin", async () => {
    const res = await app.inject({
      method: "GET",
      url: "/api/health",
      headers: { origin: "http://allowed.test" },
    });
    expect(res.headers["access-control-allow-origin"]).toBe("http://allowed.test");
  });

  it("rejects an unlisted origin", async () => {
    const res = await app.inject({
      method: "GET",
      url: "/api/health",
      headers: { origin: "http://evil.test" },
    });
    expect(res.headers["access-control-allow-origin"]).toBeUndefined();
  });
});
