import { existsSync } from "node:fs";
import { readdir, readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";
import type { Pool } from "pg";

// Source layout: src/db/migrate.ts -> ../../migrations. Bundled layout: dist/*.js -> ../migrations.
const HERE = path.dirname(fileURLToPath(import.meta.url));
const MIGRATIONS_DIR =
  [path.resolve(HERE, "../../migrations"), path.resolve(HERE, "../migrations")].find((dir) =>
    existsSync(dir),
  ) ?? path.resolve(HERE, "../../migrations");
// pg_advisory_lock is session-level: DATABASE_URL must be a direct/session-mode connection,
// not a transaction-mode pooler (e.g. PgBouncer / Neon -pooler), or lock and unlock can hit different backends.
const LOCK_KEY = 7_310_031;

/** Applies pending .sql migrations (one transaction each). Returns applied filenames. */
export async function migrate(pool: Pool): Promise<string[]> {
  const client = await pool.connect();
  const applied: string[] = [];
  try {
    await client.query("SELECT pg_advisory_lock($1)", [LOCK_KEY]);
    await client.query(
      `CREATE TABLE IF NOT EXISTS schema_migrations (
         filename text PRIMARY KEY,
         applied_at timestamptz NOT NULL DEFAULT now()
       )`,
    );
    const done = new Set(
      (await client.query<{ filename: string }>("SELECT filename FROM schema_migrations")).rows.map(
        (r) => r.filename,
      ),
    );
    const files = (await readdir(MIGRATIONS_DIR)).filter((f) => f.endsWith(".sql")).sort();
    for (const file of files) {
      if (done.has(file)) continue;
      const sql = await readFile(path.join(MIGRATIONS_DIR, file), "utf8");
      try {
        await client.query("BEGIN");
        await client.query(sql);
        await client.query("INSERT INTO schema_migrations (filename) VALUES ($1)", [file]);
        await client.query("COMMIT");
      } catch (err) {
        await client.query("ROLLBACK").catch(() => undefined);
        throw new Error(
          `Migration ${file} failed: ${err instanceof Error ? err.message : String(err)}`,
        );
      }
      applied.push(file);
    }
    return applied;
  } finally {
    await client.query("SELECT pg_advisory_unlock($1)", [LOCK_KEY]).catch(() => undefined);
    client.release();
  }
}
