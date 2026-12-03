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

/** Production builds without these ship a broken API base or relative social-image URLs. */
function warnMissingProdEnv(mode: string): void {
  if (mode !== "production") return;
  const env = loadEnv(mode, process.cwd(), "VITE_");
  if (!env.VITE_API_URL?.trim()) {
    console.warn(
      "\n[veyra] WARNING: VITE_API_URL is empty. The built site will call /api on its own origin, which only works behind a proxy.\n",
    );
  }
  if (!env.VITE_SITE_URL?.trim()) {
    console.warn(
      "\n[veyra] WARNING: VITE_SITE_URL is empty. og:image and twitter:image URLs will stay relative, so link previews will not show an image.\n",
    );
  }
}

export default defineConfig(({ mode }) => {
  warnMissingProdEnv(mode);
  return {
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
  };
});
