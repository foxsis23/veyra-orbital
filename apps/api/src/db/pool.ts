import pg from "pg";

const DATE_OID = 1082;

// Return DATE columns as raw 'YYYY-MM-DD' strings instead of JS Dates.
const types = {
  getTypeParser: (oid: number, format?: "text" | "binary") =>
    oid === DATE_OID ? (value: string) => value : pg.types.getTypeParser(oid, format as "text"),
};

export function createPool(url: string): pg.Pool {
  const pool = new pg.Pool({ connectionString: url, types });
  pool.on("error", (err) => {
    console.error("Unexpected idle Postgres client error:", err.message);
  });
  return pool;
}
