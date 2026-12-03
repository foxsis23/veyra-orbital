import { createPool } from "./db/pool.js";
import { buildApp } from "./app.js";
import { parseTrustProxyHops } from "./config.js";

function requireEnv(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) {
    console.error(`Missing required environment variable: ${name}`);
    process.exit(1);
  }
  return value;
}

async function main(): Promise<void> {
  const databaseUrl = requireEnv("DATABASE_URL");
  const corsOrigins = requireEnv("CORS_ORIGIN")
    .split(",")
    .map((o) => o.trim())
    .filter(Boolean);
  const port = Number(process.env.PORT ?? 3000);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    console.error(`Invalid PORT: ${process.env.PORT}`);
    process.exit(1);
  }

  let trustProxyHops: number;
  try {
    trustProxyHops = parseTrustProxyHops(process.env.TRUST_PROXY_HOPS);
  } catch (err) {
    console.error(err instanceof Error ? err.message : String(err));
    process.exit(1);
  }

  const pool = createPool(databaseUrl);
  const app = buildApp({
    pool,
    corsOrigins,
    trustProxyHops,
    logClientIp: process.env.LOG_CLIENT_IP === "1",
    logger: { level: "info" },
  });

  let closing = false;
  const shutdown = async (signal: string): Promise<void> => {
    if (closing) return;
    closing = true;
    app.log.info({ signal }, "shutting down");
    try {
      await app.close();
      await pool.end();
      process.exit(0);
    } catch (err) {
      app.log.error({ err }, "error during shutdown");
      process.exit(1);
    }
  };
  process.on("SIGTERM", () => void shutdown("SIGTERM"));
  process.on("SIGINT", () => void shutdown("SIGINT"));

  await app.listen({ host: "0.0.0.0", port });
}

main().catch((err: unknown) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
