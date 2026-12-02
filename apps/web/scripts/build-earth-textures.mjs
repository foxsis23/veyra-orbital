#!/usr/bin/env node
/**
 * One-off converter: NASA public-domain source imagery -> WebP textures in
 * public/textures. Sources are NOT committed (see public/textures/CREDITS.md
 * for the exact URLs). Usage:
 *
 *   node scripts/build-earth-textures.mjs <dir-with-sources>
 *
 * Expected files in <dir>:
 *   world.topo.bathy.200407.3x5400x2700.jpg   Blue Marble NG, July (day)
 *   gebco_08_rev_bath_5400x2700.jpg           GEBCO bathymetry (ocean mask)
 *   BlackMarble_2016_3km.jpg                  Black Marble 2016 (night lights)
 *   cloud_combined_2048.jpg                   Blue Marble clouds
 */
import { stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const OUT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../public/textures");

const SOURCES = {
  day: "world.topo.bathy.200407.3x5400x2700.jpg",
  bathymetry: "gebco_08_rev_bath_5400x2700.jpg",
  night: "BlackMarble_2016_3km.jpg",
  clouds: "cloud_combined_2048.jpg",
};

/** GEBCO bathymetry renders land as pure white; anything darker is water. */
const LAND_THRESHOLD = 253;
/** Alpha written for ocean pixels (land = 255). Kept well above 0 so a browser
 * that premultiplies on decode cannot wipe the ocean colour. */
const OCEAN_ALPHA = 128;
/** Black Marble's land backdrop is dark blue; lights are warm. Red channel
 * isolates the lights; the black point sits just above the brightest backdrop
 * (ice sheets, ~R 42) so only artificial light survives. */
const NIGHT_BLACK_POINT = 48;

async function oceanMask(file, width, height) {
  // Extract one channel and threshold to a binary land/ocean mask.
  const { data, info } = await sharp(file)
    .extractChannel(0)
    .resize(width, height, { kernel: "lanczos3" })
    .raw()
    .toBuffer({ resolveWithObject: true });
  const mask = Buffer.alloc(info.width * info.height);
  for (let i = 0; i < mask.length; i += 1) {
    mask[i] = data[i] >= LAND_THRESHOLD ? 255 : OCEAN_ALPHA;
  }
  // A one-pixel blur keeps coastlines from aliasing in the specular term.
  return (
    sharp(mask, { raw: { width: info.width, height: info.height, channels: 1 } })
      .blur(0.6)
      // blur() promotes to sRGB; take one channel back so the buffer stays 1 byte/px.
      .extractChannel(0)
      .raw()
      .toBuffer()
  );
}

async function buildDay(srcDir, width, height, quality) {
  const out = path.join(OUT_DIR, `earth-day-${width === 4096 ? "4k" : "2k"}.webp`);
  const mask = await oceanMask(path.join(srcDir, SOURCES.bathymetry), width, height);
  const rgb = await sharp(path.join(srcDir, SOURCES.day))
    .resize(width, height, { kernel: "lanczos3" })
    .removeAlpha()
    .raw()
    .toBuffer();
  await sharp(rgb, { raw: { width, height, channels: 3 } })
    .joinChannel(mask, { raw: { width, height, channels: 1 } })
    .webp({ quality, alphaQuality: 80, effort: 6, smartSubsample: true })
    .toFile(out);
  return out;
}

async function buildNight(srcDir, width, height, blur) {
  const out = path.join(OUT_DIR, `earth-night-${width === 4096 ? "4k" : "2k"}.webp`);
  const scale = 255 / (255 - NIGHT_BLACK_POINT);
  await sharp(path.join(srcDir, SOURCES.night))
    .extractChannel(0)
    .resize(width, height, { kernel: "lanczos3" })
    .linear(scale, -NIGHT_BLACK_POINT * scale)
    // Soften the thresholded edges just enough that texels do not read as blocks.
    .blur(blur)
    .extractChannel(0)
    .webp({ quality: 80, effort: 6 })
    .toFile(out);
  return out;
}

async function buildClouds(srcDir) {
  const out = path.join(OUT_DIR, "earth-clouds-2k.webp");
  await sharp(path.join(srcDir, SOURCES.clouds))
    .extractChannel(0)
    .resize(2048, 1024, { kernel: "lanczos3" })
    .webp({ quality: 78, effort: 6 })
    .toFile(out);
  return out;
}

async function main() {
  const srcDir = process.argv[2];
  if (!srcDir) {
    console.error("Usage: node scripts/build-earth-textures.mjs <dir-with-sources>");
    process.exit(1);
  }
  for (const name of Object.values(SOURCES)) {
    await stat(path.join(srcDir, name)).catch(() => {
      throw new Error(`Missing source image: ${name}`);
    });
  }
  const outputs = [
    await buildDay(srcDir, 4096, 2048, 80),
    await buildDay(srcDir, 2048, 1024, 82),
    await buildNight(srcDir, 4096, 2048, 0.5),
    await buildNight(srcDir, 2048, 1024, 0.8),
    await buildClouds(srcDir),
  ];
  for (const file of outputs) {
    const { size } = await stat(file);
    console.log(`${path.basename(file).padEnd(24)} ${(size / 1024).toFixed(0).padStart(5)} KB`);
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
