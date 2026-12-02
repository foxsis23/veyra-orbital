import { defineConfig } from "tsup";

export default defineConfig({
  entry: ["src/server.ts"],
  outDir: "dist",
  format: ["esm"],
  target: "node24",
  noExternal: ["@veyra/shared"],
  clean: true,
});
