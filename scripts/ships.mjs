/**
 * Vendors the team ship sprites out of IPFS and into a checked-in module.
 *
 * The `shipImage` originals are 3000x2600 PNGs, but they are not really
 * 3000x2600 pictures: they are ~30x26 pixel-art sprites that someone scaled up
 * 100x with nearest-neighbour. Every 100x100 block is a single flat colour, so
 * throwing away 99.99% of the pixels loses *nothing* — we can recover the
 * original artwork exactly.
 *
 * That matters because the hero paints 26 of them into 48px boxes. Handing the
 * browser the originals costs ~3.9MB of transfer and ~811MB of decoded bitmap
 * (3000 * 2600 * 4 bytes * 26); handing it the real artwork costs ~8KB and
 * ~81KB decoded, with no network requests at all.
 *
 * Run after editing public/teams.json:
 *
 *   pnpm ships          # reuses cached downloads
 *   pnpm ships --force  # re-downloads everything
 *
 * Output: docs/components/ships.generated.ts
 */

import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const TEAMS = join(root, "public/teams.json");
const OUT = join(root, "docs/components/ships.generated.ts");
const CACHE = join(root, "node_modules/.cache/ships");

// Candidate upscale factors, largest first. A sprite drawn at 30x26 and scaled
// 100x reports 100 here; one drawn at 60x52 reports 50.
const FACTORS = [100, 50, 40, 25, 20, 16, 10, 8, 5, 4, 2, 1];

// Largest edge we will keep from grid detection. A sprite with a few stray
// off-grid pixels detects as a huge "lossless" grid (Degen finds 2x, i.e.
// 1500x1300) which is lossless but still a 7.8MB decode — the exact thing this
// script exists to avoid. Past this we take the averaged path instead.
const MAX_NATIVE = 240;

// Fallback size for sprites with no usable pixel grid. The hero draws into a
// 48px box, so 120px still has headroom at 2x DPR.
const FALLBACK = 120;

const force = process.argv.includes("--force");

/** Downloads a URL, caching by content hash of the URL (IPFS CIDs are immutable). */
async function fetchCached(url) {
  const key = createHash("sha256").update(url).digest("hex").slice(0, 16);
  const path = join(CACHE, `${key}.png`);
  if (!force) {
    try {
      return await readFile(path);
    } catch {
      // not cached yet
    }
  }
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${res.status} ${res.statusText} for ${url}`);
  const buf = Buffer.from(await res.arrayBuffer());
  await mkdir(CACHE, { recursive: true });
  await writeFile(path, buf);
  return buf;
}

/**
 * Finds the largest N such that the image is made entirely of NxN blocks of a
 * single colour. Returns 1 when the image has no such grid.
 */
function detectScale(pixels, width, height, channels) {
  outer: for (const n of FACTORS) {
    if (width % n || height % n) continue;
    if (Math.max(width, height) / n > MAX_NATIVE) continue;
    for (let by = 0; by < height; by += n) {
      for (let bx = 0; bx < width; bx += n) {
        const anchor = (by * width + bx) * channels;
        for (let y = by; y < by + n; y++) {
          for (let x = bx; x < bx + n; x++) {
            const px = (y * width + x) * channels;
            for (let c = 0; c < channels; c++)
              if (pixels[px + c] !== pixels[anchor + c]) continue outer;
          }
        }
      }
    }
    return n;
  }
  return 1;
}

/** Extracts the true artwork, and reports whether it was lossless. */
async function extract(buf) {
  const { data: pixels, info } = await sharp(buf)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const { width, height, channels } = info;

  const scale = detectScale(pixels, width, height, channels);
  const target = { width: Math.round(width / scale), height: Math.round(height / scale) };

  if (scale > 1) {
    // Perfect grid: sample one pixel per block. Exactly the original artwork.
    const out = Buffer.allocUnsafe(target.width * target.height * channels);
    for (let y = 0; y < target.height; y++) {
      for (let x = 0; x < target.width; x++) {
        const src = ((y * scale + (scale >> 1)) * width + (x * scale + (scale >> 1))) * channels;
        pixels.copy(out, (y * target.width + x) * channels, src, src + channels);
      }
    }
    const webp = await sharp(out, { raw: { ...target, channels } })
      .webp({ lossless: true, effort: 6 })
      .toBuffer();
    return { webp, ...target, scale, lossless: true };
  }

  // No usable grid — either genuinely smooth art, or a sprite carrying stray
  // off-grid pixels that make the detected grid uselessly fine. Area-average
  // down to FALLBACK, which keeps every detail visible at 48px without dragging
  // a 3000px bitmap along.
  const ratio = FALLBACK / Math.max(width, height);
  const size = { width: Math.round(width * ratio), height: Math.round(height * ratio) };
  const webp = await sharp(buf)
    .ensureAlpha()
    .resize({ ...size, kernel: "lanczos3", fit: "fill" })
    .webp({ lossless: true, effort: 6 })
    .toBuffer();
  return { webp, ...size, scale: 1, lossless: false };
}

/** Re-upscales the artwork and checks it against the original, pixel for pixel. */
async function verifyLossless(original, webp) {
  const a = await sharp(original).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const b = await sharp(webp)
    .ensureAlpha()
    .resize({ width: a.info.width, height: a.info.height, kernel: "nearest", fit: "fill" })
    .raw()
    .toBuffer();
  return a.data.equals(b);
}

const teams = JSON.parse(await readFile(TEAMS, "utf8"));
const rows = [];
let originalBytes = 0;
let spriteBytes = 0;

for (const team of teams) {
  const original = await fetchCached(team.shipImage);
  const { webp, width, height, scale, lossless } = await extract(original);

  const verified = lossless && (await verifyLossless(original, webp));
  if (lossless && !verified) throw new Error(`sprite ${team.id} failed lossless verification`);

  originalBytes += original.length;
  spriteBytes += webp.length;

  rows.push({
    id: team.id,
    name: team.name,
    width,
    height,
    src: `data:image/webp;base64,${webp.toString("base64")}`,
  });

  const note = verified ? `lossless ${scale}x` : "averaged (no pixel grid)";
  console.log(`  ${team.name.padEnd(12)} ${String(width).padStart(4)}x${String(height).padEnd(4)} ${String(webp.length).padStart(5)}B  ${note}`);
}

const banner = `// Generated by scripts/ships.mjs from public/teams.json — do not edit.
// Run \`pnpm ships\` to regenerate after changing teams.json.
`;

const body = `${banner}
export type Ship = {
  id: string;
  name: string;
  /** Intrinsic width of the artwork, in art pixels. */
  width: number;
  /** Intrinsic height of the artwork, in art pixels. */
  height: number;
  /** Inline WebP data URI — no network request, so ships paint on first frame. */
  src: string;
};

export const ships: Ship[] = ${JSON.stringify(rows, null, 2)};
`;

await writeFile(OUT, body);

const pct = (100 * (1 - spriteBytes / originalBytes)).toFixed(2);
console.log(
  `\n${rows.length} sprites: ${(originalBytes / 1e6).toFixed(2)}MB of IPFS originals -> ` +
    `${(spriteBytes / 1024).toFixed(1)}KB inline (${pct}% smaller)`,
);
console.log(`wrote ${OUT.replace(`${root}/`, "")}`);
