#!/usr/bin/env node
/**
 * Composes the social card (public/og-image.jpg, 1200x630) from the hero render,
 * the wordmark and the headline, set in the site's own fonts.
 *
 *   node scripts/build-og-image.mjs
 *
 * Uses Playwright's Chromium (a dev dependency, also used by the e2e suite) to
 * lay the card out as HTML, then sharp to encode a progressive JPEG.
 */
import path from "node:path";
import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";
import sharp from "sharp";

const PUBLIC_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../public");
const OUT = path.join(PUBLIC_DIR, "og-image.jpg");
const WIDTH = 1200;
const HEIGHT = 630;

async function dataUrl(relativePath, mime) {
  const bytes = await readFile(path.join(PUBLIC_DIR, relativePath));
  return `data:${mime};base64,${bytes.toString("base64")}`;
}

async function cardHtml() {
  const [poster, display, sans] = await Promise.all([
    dataUrl("images/earth-poster-hero.webp", "image/webp"),
    dataUrl("fonts/bodoni-moda-latin-opsz-normal.woff2", "font/woff2"),
    dataUrl("fonts/hanken-grotesk-latin-wght-normal.woff2", "font/woff2"),
  ]);
  return `<!doctype html><html><head><style>
    @font-face { font-family: "Bodoni Moda"; src: url(${display}) format("woff2"); font-weight: 400 900; }
    @font-face { font-family: "Hanken Grotesk"; src: url(${sans}) format("woff2"); font-weight: 100 900; }
    * { margin: 0; box-sizing: border-box; }
    body { width: ${WIDTH}px; height: ${HEIGHT}px; background: #07080b; color: #ece7de; overflow: hidden;
      font-family: "Hanken Grotesk", sans-serif; position: relative; }
    .poster { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; object-position: 50% 100%; }
    .shade { position: absolute; inset: 0;
      background: linear-gradient(180deg, rgb(7 8 11 / 0.55) 0%, rgb(7 8 11 / 0) 55%); }
    .copy { position: absolute; left: 72px; top: 64px; right: 72px; }
    .mark { display: flex; align-items: center; gap: 14px; font-size: 18px; font-weight: 500;
      letter-spacing: 0.32em; text-transform: uppercase; }
    .mark svg { width: 30px; height: 30px; }
    h1 { margin-top: 18px; font-family: "Bodoni Moda", serif; font-weight: 400; font-size: 76px;
      line-height: 1.02; letter-spacing: -0.015em; }
    .eyebrow { margin-top: 48px; display: flex; align-items: center; gap: 14px; font-size: 17px;
      letter-spacing: 0.22em; text-transform: uppercase; color: #a8a299; }
    .eyebrow span { width: 40px; height: 1px; background: #a88d5c; }
  </style></head><body>
    <img class="poster" src="${poster}" alt="" />
    <div class="shade"></div>
    <div class="copy">
      <div class="mark">
        <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <circle cx="12" cy="12" r="9.25" stroke="#ece7de" stroke-opacity="0.55" stroke-width="1" />
          <circle cx="12" cy="12" r="4.5" fill="#ece7de" fill-opacity="0.9" />
          <circle cx="19.2" cy="6.2" r="1.6" fill="#e6c992" />
        </svg>
        Veyra Orbital
      </div>
      <p class="eyebrow"><span></span>First departures 2031</p>
      <h1>Seven nights.<br />Sixteen sunrises<br />every day.</h1>
    </div>
  </body></html>`;
}

async function main() {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({
      viewport: { width: WIDTH, height: HEIGHT },
      deviceScaleFactor: 1,
    });
    await page.setContent(await cardHtml(), { waitUntil: "load" });
    await page.evaluate(() => document.fonts.ready);
    const png = await page.screenshot({ type: "png" });
    const jpeg = await sharp(png)
      .jpeg({ quality: 86, progressive: true, mozjpeg: true })
      .toBuffer();
    await writeFile(OUT, jpeg);
    console.log(
      `wrote ${path.relative(process.cwd(), OUT)} (${Math.round(jpeg.length / 1024)} KB)`,
    );
  } finally {
    await browser.close();
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
