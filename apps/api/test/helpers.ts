import { afterAll } from "vitest";
import type { Pool } from "pg";
import { createPool } from "../src/db/pool.js";
import { migrate } from "../src/db/migrate.js";

export const TEST_DATABASE_URL =
  process.env.DATABASE_URL_TEST ?? "postgres://veyra:veyra@localhost:5433/veyra_test";

export interface TestDb {
  pool: Pool;
  reset(): Promise<void>;
}

/** Call at the top level of a test file; closes the pool after all tests. */
export function withTestDb(): TestDb {
  const pool = createPool(TEST_DATABASE_URL);
  let ready: Promise<string[]> | undefined;
  const ensureMigrated = () => (ready ??= migrate(pool));

  afterAll(async () => {
    await pool.end();
  });

  return {
    pool,
    async reset() {
      await ensureMigrated();
      await pool.query("TRUNCATE reservation_guests, reservations RESTART IDENTITY CASCADE");
    },
  };
}
