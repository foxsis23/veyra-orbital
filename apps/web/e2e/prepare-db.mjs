#!/usr/bin/env node
/**
 * E2E database prep: makes sure the dedicated e2e database exists on the local
 * Postgres (docker compose `db`, :5432) and clears earlier reservations, so
 * every run sees the seeded availability. Migrations run after this (see
 * playwright.config.ts). Never points at the dev database.
 */
import pg from "pg";

const url = new URL(
  process.env.E2E_DATABASE_URL ?? "postgres://veyra:veyra@localhost:5432/veyra_e2e",
);
const database = url.pathname.slice(1);
if (!/^[a-z_][a-z0-9_]*_e2e$/.test(database)) {
  throw new Error(`Refusing to prepare "${database}": the e2e database name must end in _e2e.`);
}

async function ensureDatabase() {
  const admin = new pg.Client({
    connectionString: Object.assign(new URL(url), { pathname: "/postgres" }).href,
  });
  await admin.connect();
  try {
    const { rowCount } = await admin.query("SELECT 1 FROM pg_database WHERE datname = $1", [
      database,
    ]);
    if (!rowCount) await admin.query(`CREATE DATABASE ${database}`);
  } finally {
    await admin.end();
  }
}

async function clearReservations() {
  const client = new pg.Client({ connectionString: url.href });
  await client.connect();
  try {
    const { rows } = await client.query("SELECT to_regclass('public.reservations') AS t");
    if (rows[0]?.t) await client.query("TRUNCATE reservations, reservation_guests");
  } finally {
    await client.end();
  }
}

await ensureDatabase();
await clearReservations();
console.log(`e2e database ready: ${database}`);
