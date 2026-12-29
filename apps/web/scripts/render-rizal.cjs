/* eslint-disable @typescript-eslint/no-require-imports -- a CommonJS script run directly by node, not app code */
/**
 * Renders the Rizal plate (the engraved portrait beside "In Rizal's voice")
 * from the public domain photograph (public/rizal/source.jpg, see
 * public/rizal/SOURCE.md), plan 013 E, D40. Since plan 016 (D46) the icons
 * and the header mark come from the owner's logo (scripts/render-logo.cjs).
 * Run from apps/web: `node scripts/render-rizal.cjs`. Do not hand-edit the
 * outputs; change the treatment here and re-run.
 *
 * The treatment, in order:
 * 1. crop to head and shoulders;
 * 2. grayscale, levels normalized;
 * 3. a sepia duotone in the app's ink: shadows toward the ink (#3f2717),
 *    midtones and highlights toward the paper (#f6ead1);
 * 4. an engraving line screen (fine horizontal lines that darken the
 *    shadows only);
 * 5. a soft vignette: the plate fades to the paper inside an oval.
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

/** The crop on the 955x1358 source: the plate is 3:4. */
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
 * The photograph itself in grey, whole, for behind the front page's title (plan 017). No sepia and no engraving:
 * the page lays it into the navy band at under half strength. A photograph, so it is saved as a JPEG (see main).
 */
async function hero(w) {
  return sharp(SOURCE).resize({ width: w }).grayscale().normalise().png();
}

const OUTPUTS = [
  ["public/rizal/plate-240.png", () => plate(240)],
  ["public/rizal/plate-480.png", () => plate(480)],
  ["public/rizal/hero-600.jpg", () => hero(600)],
];

async function main() {
  const sums = [];
  for (const [file, render] of OUTPUTS) {
    const img = await render();
    // The duotone lies on one ink-to-paper ramp, so a 256-color palette keeps it intact at a fraction of the size.
    const pixels = sharp(await img.toBuffer());
    if (file.endsWith(".jpg")) await pixels.jpeg({ quality: 68, mozjpeg: true }).toFile(path.join(WEB, file));
    else await pixels.png({ palette: true, colours: 256, compressionLevel: 9, dither: 0 }).toFile(path.join(WEB, file));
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
