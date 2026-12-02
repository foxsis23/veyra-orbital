import { beforeAll, describe, expect, it } from "vitest";
import { migrate } from "../src/db/migrate.js";
import { withTestDb } from "./helpers.js";

const db = withTestDb();

describe("migrations", () => {
  beforeAll(async () => {
    await db.resetSchema();
  });

  it("migrate applies once and is idempotent", async () => {
    const first = await migrate(db.pool);
    expect(first).toEqual(["001_init.sql", "002_seed.sql"]);
    expect(await migrate(db.pool)).toEqual([]);
    const { rows } = await db.pool.query(
      "SELECT filename FROM schema_migrations ORDER BY filename",
    );
    expect(rows).toHaveLength(2);
  });

  it("seeds 8 missions and one sold out", async () => {
    const { rows: m } = await db.pool.query<{ n: number }>(
      "SELECT count(*)::int AS n FROM missions",
    );
    expect(m[0]?.n).toBe(8);
    const { rows } = await db.pool.query<{ code: string }>(
      "SELECT m.code FROM mission_cabins mc JOIN missions m ON m.id = mc.mission_id WHERE mc.capacity = 0 GROUP BY m.code",
    );
    expect(rows.map((r) => r.code)).toEqual(["VO-034"]);
    const { rows: caps } = await db.pool.query<{ capacity: number }>(
      "SELECT DISTINCT capacity FROM mission_cabins mc JOIN missions m ON m.id = mc.mission_id WHERE m.code <> 'VO-034'",
    );
    expect(caps.map((c) => c.capacity)).toEqual([50]);
  });

  it("seeds three cabin types with prices", async () => {
    const { rows } = await db.pool.query(
      "SELECT slug, name, price_from, max_guests FROM cabin_types ORDER BY price_from",
    );
    expect(rows).toEqual([
      { slug: "ascent", name: "Ascent", price_from: 1250000, max_guests: 2 },
      { slug: "orbit", name: "Orbit", price_from: 2400000, max_guests: 2 },
      { slug: "zenith", name: "Zenith", price_from: 4800000, max_guests: 2 },
    ]);
  });

  it("returns DATE columns as YYYY-MM-DD strings, 7 nights apart", async () => {
    const { rows } = await db.pool.query<{ departure_date: unknown; return_date: string }>(
      "SELECT departure_date, return_date FROM missions ORDER BY code",
    );
    for (const r of rows) {
      expect(typeof r.departure_date).toBe("string");
      expect(r.departure_date as string).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
    const { rows: d } = await db.pool.query<{ ok: boolean }>(
      "SELECT bool_and(return_date - departure_date = 7) AS ok FROM missions",
    );
    expect(d[0]?.ok).toBe(true);
  });

  it("reset truncates reservations", async () => {
    await db.reset();
    const { rows } = await db.pool.query<{ n: number }>(
      "SELECT count(*)::int AS n FROM reservations",
    );
    expect(rows[0]?.n).toBe(0);
  });
});

describe("test DB safety guard", () => {
  it("refuses a non-_test database url", () => {
    expect(() => withTestDb("postgres://veyra:veyra@localhost:5432/veyra")).toThrow(/_test/);
  });
});
