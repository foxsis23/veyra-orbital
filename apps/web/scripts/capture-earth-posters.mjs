#!/usr/bin/env node
/**
 * Renders the Earth posters from the real scene.
 *
 *   pnpm --filter @veyra/web dev            # serves scripts/earth-capture/
 *   node scripts/capture-earth-posters.mjs [http://localhost:5173] [name,...]
 *
 * Needs Playwright with Chromium (not a project dependency: `npm i -g playwright`
 * or run it from a directory that has it). A GPU-backed browser gives the same
 * shading as users see; posters are 2x supersampled, then downscaled to WebP.
 */
import path from "node:path";
import { stat } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import sharp from "sharp";

const OUT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../public/images");
const BASE_URL = process.argv[2] ?? "http://localhost:5173";
/** Optional comma-separated output names to (re)capture, e.g. `journey-orbit`. Default: all. */
const ONLY = process.argv[3]?.split(",");

/** `t` picks the moment: the hero frame catches the station mid-pass over the limb. */
const POSTERS = [
  { preset: "hero", width: 1600, height: 900, t: 7, quality: 90 },
  { preset: "explorer", width: 800, height: 800, scale: 2, t: 0, quality: 84 },
  // The journey's Orbit chapter shows the globe ~900 px tall on desktop: a larger, sharper frame.
  {
    preset: "explorer",
    name: "journey-orbit",
    width: 1200,
    height: 1200,
    scale: 2,
    t: 0,
    quality: 88,
  },
  // The Station chapter: the station close up, back-lit by a sunrise on the limb (?scene=station).
  {
    preset: "hero",
    scene: "station",
    name: "journey-station",
    width: 1600,
    height: 1000,
    scale: 2,
    t: 0,
    quality: 90,
  },
  // The Station section: views from orbit (?scene=view&view=<id>), 4:5 cards.
  ...["aurora", "sunrise", "ocean", "cities"].map((view) => ({
    preset: "hero",
    scene: "view",
    view,
    name: `station-view-${view}`,
    width: 800,
    height: 1000,
    scale: 2,
    t: 0,
    quality: 82,
  })),
  // ...and the view from each cabin's window, framed to its card.
  ...[
    { view: "cabin-ascent", width: 800, height: 1000 },
    { view: "cabin-orbit", width: 1600, height: 900 },
    { view: "cabin-zenith", width: 1200, height: 1200 },
  ].map(({ view, width, height }) => ({
    preset: "hero",
    scene: "view",
    view,
    name: `station-${view}`,
    width,
    height,
    scale: 2,
    t: 0,
    quality: 84,
  })),
];

async function capture(
  browser,
  {
    preset,
    scene = "",
    view = "",
    name = `earth-poster-${preset}`,
    width,
    height,
    t,
    quality,
    scale = 1,
  },
) {
  const page = await browser.newPage({
    viewport: { width: width / scale, height: height / scale },
    deviceScaleFactor: 2 * scale,
  });
  await page.goto(
    `${BASE_URL}/scripts/earth-capture/?preset=${preset}&t=${t}&scene=${scene}&view=${view}`,
  );
  await page.waitForFunction(() => window.__earthReady === true, null, { timeout: 60_000 });
  const png = await page.screenshot();
  await page.close();

  const out = path.join(OUT_DIR, `${name}.webp`);
  await sharp(png)
    .resize(width, height, { kernel: "lanczos3" })
    .webp({ quality, effort: 6, smartSubsample: true })
    .toFile(out);
  const { size } = await stat(out);
  console.log(`${path.basename(out).padEnd(28)} ${(size / 1024).toFixed(0).padStart(4)} KB`);
}

const browser = await chromium.launch({ args: ["--enable-gpu", "--ignore-gpu-blocklist"] });
try {
  for (const poster of POSTERS) {
    const name = poster.name ?? `earth-poster-${poster.preset}`;
    if (!ONLY || ONLY.includes(name)) await capture(browser, poster);
  }
} finally {
  await browser.close();
}
