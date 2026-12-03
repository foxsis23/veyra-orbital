import { describe, expect, it } from "vitest";
import { createPool, POOL_QUERY_TIMEOUT_MS } from "../src/db/pool.js";
import { TEST_DATABASE_URL } from "./helpers.js";

describe("createPool timeouts", () => {
  it("configures a statement timeout on every connection", async () => {
    const pool = createPool(TEST_DATABASE_URL);
    try {
      const { rows } = await pool.query("SHOW statement_timeout");
      expect(rows[0].statement_timeout).toBe(`${POOL_QUERY_TIMEOUT_MS / 1000}s`);
    } finally {
      await pool.end();
    }
  });
});
