import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { loadEnv, type Plugin } from "vite";
import { defineConfig } from "vitest/config";

/**
 * Fills `__SITE_URL__` in index.html with VITE_SITE_URL (no trailing slash).
 * Social crawlers need absolute og:image URLs; unset, links stay relative.
 */
function siteUrl(mode: string): Plugin {
  const url = (loadEnv(mode, process.cwd(), "VITE_").VITE_SITE_URL ?? "").replace(/\/+$/, "");
  return {
    name: "veyra-site-url",
    transformIndexHtml: (html) => html.replaceAll("__SITE_URL__", url),
  };
}

export default defineConfig(({ mode }) => ({
  plugins: [react(), tailwindcss(), siteUrl(mode)],
  server: {
    proxy: { "/api": "http://localhost:3000" },
  },
  test: {
    environment: "jsdom",
    setupFiles: ["./src/test/setup.ts"],
    css: false,
    // Playwright owns e2e/ (pnpm e2e).
    include: ["src/**/*.test.{ts,tsx}"],
  },
}));
