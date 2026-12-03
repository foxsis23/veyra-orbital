import pg from "pg";

const DATE_OID = 1082;

// Return DATE columns as raw 'YYYY-MM-DD' strings instead of JS Dates.
const types = {
  getTypeParser: (oid: number, format?: "text" | "binary") =>
    oid === DATE_OID ? (value: string) => value : pg.types.getTypeParser(oid, format as "text"),
};

/** Fail fast instead of hanging: waiting for a connection, and any single statement. */
export const POOL_CONNECTION_TIMEOUT_MS = 5_000;
export const POOL_QUERY_TIMEOUT_MS = 10_000;

export function createPool(url: string): pg.Pool {
  const pool = new pg.Pool({
    connectionString: url,
    types,
    connectionTimeoutMillis: POOL_CONNECTION_TIMEOUT_MS,
    statement_timeout: POOL_QUERY_TIMEOUT_MS,
    query_timeout: POOL_QUERY_TIMEOUT_MS,
  });
  pool.on("error", (err) => {
    console.error("Unexpected idle Postgres client error:", err.message);
  });
  return pool;
}
