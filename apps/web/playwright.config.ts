import { defineConfig, devices } from "@playwright/test";

/**
 * End-to-end suite: the production build (`vite preview`) against the real API
 * on a dedicated database (`veyra_e2e` on the docker compose Postgres, :5432),
 * migrated and cleared of reservations before every run.
 *
 *   docker compose up -d && pnpm --filter @veyra/web e2e
 */
const API_PORT = 3110;
const WEB_PORT = 4180;
const API_URL = `http://127.0.0.1:${API_PORT}`;
const WEB_URL = `http://127.0.0.1:${WEB_PORT}`;
const DATABASE_URL =
  process.env.E2E_DATABASE_URL ?? "postgres://veyra:veyra@localhost:5432/veyra_e2e";

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  workers: 1,
  forbidOnly: !!process.env.CI,
  retries: 0,
  reporter: [["list"]],
  use: {
    baseURL: WEB_URL,
    trace: "retain-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: [
    {
      name: "api",
      command:
        "node e2e/prepare-db.mjs && pnpm --filter @veyra/api db:migrate && pnpm --filter @veyra/api exec tsx src/server.ts",
      url: `${API_URL}/api/health`,
      env: {
        DATABASE_URL,
        E2E_DATABASE_URL: DATABASE_URL,
        CORS_ORIGIN: WEB_URL,
        PORT: String(API_PORT),
      },
      reuseExistingServer: false,
      timeout: 60_000,
    },
    {
      name: "web",
      command: `vite build && vite preview --host 127.0.0.1 --port ${WEB_PORT} --strictPort`,
      url: WEB_URL,
      env: { VITE_API_URL: API_URL },
      reuseExistingServer: false,
      timeout: 120_000,
    },
  ],
});
