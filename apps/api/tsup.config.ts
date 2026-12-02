import { defineConfig } from "tsup";

export default defineConfig({
  entry: { server: "src/server.ts", migrate: "src/db/migrate-cli.ts" },
  outDir: "dist",
  format: ["esm"],
  target: "node24",
  noExternal: ["@veyra/shared"],
  clean: true,
});
