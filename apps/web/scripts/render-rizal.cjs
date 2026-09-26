/* eslint-disable @typescript-eslint/no-require-imports -- a CommonJS script run directly by node, not app code */
/**
 * Renders every Rizal portrait asset from the public domain photograph
 * (public/rizal/source.jpg, see public/rizal/SOURCE.md), plan 013 E, D40.
 * Run from apps/web: `node scripts/render-rizal.cjs`. Do not hand-edit the
 * outputs; change the treatment here and re-run.
 *
 * The treatment, in order:
 * 1. crop to head and shoulders, the face centered and about 60 percent of
 *    the frame height;
 * 2. grayscale, levels normalized;
 * 3. a sepia duotone in the app's ink: shadows toward the ink (#3f2717),
 *    midtones and highlights toward the paper (#f6ead1);
 * 4. an engraving line screen (fine horizontal lines that darken the
 *    shadows only), from 128px up; below that it muddies the face, so the
 *    32px header portrait is left clean;
 * 5. a soft vignette: the round portraits fade to transparent inside their
 *    circle, the plate fades to the paper inside an oval, and the icons fade
 *    to the paper inside a hard circle framed by a thin gold ring on the flag
 *    blue.
 *
 * sharp is the copy Next ships (no dependency of our own), resolved through
 * next's own package. At the end of a run the script writes
 * public/rizal/CHECKSUMS.md, the md5 of every render, which
 * lib/theme/rizal.test.tsx checks the committed files against.
 */
const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");

const WEB = path.resolve(__dirname, "..");

function loadSharp() {
  try {
    const next = path.dirname(require.resolve("next/package.json", { paths: [WEB] }));
    return require(require.resolve("sharp", { paths: [next] }));
  } catch (err) {
    console.error(
      "render-rizal: sharp could not be loaded. It normally comes with next; run `pnpm install` in apps/web, " +
        "or add sharp as a devDependency (`pnpm add -D sharp`) if next stops shipping it.\n" +
        `(${err.message})`,
    );
    process.exit(1);
  }
}

const sharp = loadSharp();

const SOURCE = path.join(WEB, "public/rizal/source.jpg");
const INK = [63, 39, 23]; // --foreground, light
const PAPER = [246, 234, 209]; // --background, light
const BLUE = "#0038A8"; // the flag's blue
const GOLD = "#FCD116"; // the flag's yellow

/**
 * Crops on the 955x1358 source. The icons take head and shoulders with the
 * hair clear of the ring; the 32px header mark takes a tighter square so the
 * face (hairline to chin, about 460px) is about 60 percent of its height; the
 * plate is 3:4.
 */
const CROP_SQUARE = { left: 75, top: 30, width: 820, height: 820 };
const CROP_HEAD = { left: 125, top: 110, width: 720, height: 720 };
const CROP_PLATE = { left: 105, top: 20, width: 750, height: 1000 };

const smoothstep = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const mix = (a, b, t) => a + (b - a) * t;

/** The sepia, engraved grayscale of a crop at w x h, as a function of each pixel. */
async function toned(crop, w, h, { engrave }) {
  const { data } = await sharp(SOURCE).extract(crop).resize(w, h).grayscale().normalise().raw().toBuffer({ resolveWithObject: true });
  // The line period in output pixels: about 3 lines per 1 percent of the height, never under 3px.
  const period = Math.max(3, Math.round(h / 90));
  return (x, y) => {
    let g = data[y * w + x] / 255;
    if (engrave) {
      const line = 0.5 + 0.5 * Math.cos((2 * Math.PI * y) / period);
      g -= 0.22 * (1 - g) * line;
    }
    const t = Math.pow(Math.min(1, Math.max(0, g)), 0.85);
    return [mix(INK[0], PAPER[0], t), mix(INK[1], PAPER[1], t), mix(INK[2], PAPER[2], t)];
  };
}

/** A round portrait of size n, fading to transparent inside its circle. */
async function roundPortrait(n) {
  const px = await toned(CROP_HEAD, n, n, { engrave: n >= 128 });
  const out = Buffer.alloc(n * n * 4);
  const r = n / 2;
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const d = Math.hypot(x + 0.5 - r, y + 0.5 - r) / r;
      const [R, G, B] = px(x, y);
      const i = (y * n + x) * 4;
      out[i] = R;
      out[i + 1] = G;
      out[i + 2] = B;
      out[i + 3] = Math.round(255 * (1 - smoothstep(0.86, 1, d)));
    }
  }
  return sharp(out, { raw: { width: n, height: n, channels: 4 } }).png();
}

/** The reflection card's plate, w wide at 3:4, fading to the paper inside an oval. */
async function plate(w) {
  const h = Math.round((w * 4) / 3);
  const px = await toned(CROP_PLATE, w, h, { engrave: true });
  const out = Buffer.alloc(w * h * 3);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const d = Math.hypot((x + 0.5 - w / 2) / (w * 0.46), (y + 0.5 - h / 2) / (h * 0.47));
      const k = smoothstep(0.78, 1, d);
      const c = px(x, y);
      const i = (y * w + x) * 3;
      for (let j = 0; j < 3; j++) out[i + j] = Math.round(mix(c[j], PAPER[j], k));
    }
  }
  return sharp(out, { raw: { width: w, height: h, channels: 3 } }).png();
}

/**
 * An icon of size s: the flag blue (rounded corners unless full bleed), the
 * portrait disc fading to the paper at its rim, and a thin gold ring round it.
 * `disc` is the portrait's radius as a share of s (smaller on the maskable,
 * so the ring stays inside the 40 percent safe circle).
 */
async function icon(s, { disc, rounded }) {
  const d = Math.round(s * disc * 2);
  const px = await toned(CROP_SQUARE, d, d, { engrave: s >= 192 });
  const face = Buffer.alloc(d * d * 4);
  const r = d / 2;
  for (let y = 0; y < d; y++) {
    for (let x = 0; x < d; x++) {
      const dist = Math.hypot(x + 0.5 - r, y + 0.5 - r);
      const k = smoothstep(0.78, 1, dist / r);
      const c = px(x, y);
      const i = (y * d + x) * 4;
      for (let j = 0; j < 3; j++) face[i + j] = Math.round(mix(c[j], PAPER[j], k));
      face[i + 3] = Math.round(255 * Math.min(1, Math.max(0, r - dist + 0.5)));
    }
  }
  const ring = Math.max(1.5, s * 0.022);
  const rx = rounded ? Math.round(s * 0.22) : 0;
  const bg = `<svg xmlns="http://www.w3.org/2000/svg" width="${s}" height="${s}"><rect width="${s}" height="${s}" rx="${rx}" fill="${BLUE}"/></svg>`;
  const rim = `<svg xmlns="http://www.w3.org/2000/svg" width="${s}" height="${s}"><circle cx="${s / 2}" cy="${s / 2}" r="${r + ring / 2}" fill="none" stroke="${GOLD}" stroke-width="${ring}"/></svg>`;
  const off = Math.round((s - d) / 2);
  const facePng = await sharp(face, { raw: { width: d, height: d, channels: 4 } }).png().toBuffer();
  return sharp(Buffer.from(bg)).composite([
    { input: facePng, left: off, top: off },
    { input: Buffer.from(rim), left: 0, top: 0 },
  ]).png();
}

const OUTPUTS = [
  ["public/rizal/portrait-64.png", () => roundPortrait(64)],
  ["public/rizal/portrait-128.png", () => roundPortrait(128)],
  ["public/rizal/plate-240.png", () => plate(240)],
  ["public/rizal/plate-480.png", () => plate(480)],
  // iOS rounds the apple icon itself and paints transparent corners black, so it is full bleed.
  ["app/apple-icon.png", () => icon(180, { disc: 0.38, rounded: false })],
  ["public/icon-192.png", () => icon(192, { disc: 0.38, rounded: true })],
  ["public/icon-512.png", () => icon(512, { disc: 0.38, rounded: true })],
  // The maskable icon is full bleed, with the ring inside the 40 percent safe circle.
  ["public/icon-maskable-512.png", () => icon(512, { disc: 0.33, rounded: false })],
];

async function main() {
  const sums = [];
  for (const [file, render] of OUTPUTS) {
    const img = await render();
    // The duotone lies on one ink-to-paper ramp, so a 256-color palette keeps it intact at a fraction of the size.
    await sharp(await img.toBuffer()).png({ palette: true, colours: 256, compressionLevel: 9, dither: 0 }).toFile(path.join(WEB, file));
    const { width, height } = await sharp(path.join(WEB, file)).metadata();
    const md5 = crypto.createHash("md5").update(fs.readFileSync(path.join(WEB, file))).digest("hex");
    sums.push(`- \`${md5}\` ${file}`);
    console.log(`${file} ${width}x${height} ${md5}`);
  }
  const header = [
    "# Rizal render checksums",
    "",
    "Written by scripts/render-rizal.cjs at the end of every run; do not edit by hand.",
    "lib/theme/rizal.test.tsx fails if a committed render no longer matches its md5,",
    "so re-run the script after any change to the treatment and commit this file with the renders.",
    "",
  ];
  fs.writeFileSync(path.join(WEB, "public/rizal/CHECKSUMS.md"), [...header, ...sums, ""].join("\n"));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
