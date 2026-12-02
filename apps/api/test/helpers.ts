import { afterAll } from "vitest";
import type { Pool } from "pg";
import { createPool } from "../src/db/pool.js";
import { migrate } from "../src/db/migrate.js";

export const TEST_DATABASE_URL =
  process.env.DATABASE_URL_TEST ?? "postgres://veyra:veyra@localhost:5433/veyra_test";

export interface TestDb {
  pool: Pool;
  reset(): Promise<void>;
  /** Destructive: drops and recreates the public schema. Guarded to *_test DBs. */
  resetSchema(): Promise<void>;
}

export function assertTestDatabaseUrl(url: string): void {
  let name: string;
  try {
    name = new URL(url).pathname;
  } catch {
    throw new Error("Refusing to use test DB: invalid database URL");
  }
  if (!/_test$/.test(name)) {
    throw new Error(`Refusing to use non-test database "${name}": name must end in _test`);
  }
}

/** Call at the top level of a test file; closes the pool after all tests. */
export function withTestDb(url: string = TEST_DATABASE_URL): TestDb {
  assertTestDatabaseUrl(url);
  const pool = createPool(url);
  let ready: Promise<string[]> | undefined;
  const ensureMigrated = () => (ready ??= migrate(pool));

  afterAll(async () => {
    await pool.end();
  });

  return {
    pool,
    async resetSchema() {
      assertTestDatabaseUrl(url);
      await pool.query("DROP SCHEMA public CASCADE; CREATE SCHEMA public;");
      ready = undefined;
    },
    async reset() {
      await ensureMigrated();
      await pool.query("TRUNCATE reservation_guests, reservations RESTART IDENTITY CASCADE");
    },
  };
}
