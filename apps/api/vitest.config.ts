import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    fileParallelism: false,
    hookTimeout: 30_000,
    coverage: {
      provider: "v8",
      include: ["src/**/*.ts"],
      // Process entry point: env parsing + listen(); exercised by running the server, not unit tests.
      exclude: ["src/server.ts", "src/**/__tests__/**"],
      thresholds: { lines: 80, statements: 80, functions: 80 },
    },
  },
});
