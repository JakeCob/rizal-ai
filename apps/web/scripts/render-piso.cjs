/* eslint-disable @typescript-eslint/no-require-imports -- a CommonJS script run directly by node, not app code */
/**
 * Renders Piso, the picture on the chat's round button (plan 026, D52), from a
 * photograph of the one peso coin's front, the side with Rizal's portrait
 * (public/piso/source.jpg, see public/piso/SOURCE.md for whose it is and its
 * license). Run from apps/web: `node scripts/render-piso.cjs`. Do not
 * hand-edit the outputs; change the treatment here and re-run.
 *
 * The treatment, in order:
 * 1. trim the white around the coin, and bring the coin to a square: the scan
 *    is a little wider than it is tall, and the coin is round;
 * 2. brighten: the scan is darker than the coin is in the hand. A gamma curve
 *    lifts the middle greys and a straight line then lifts the whole a little.
 *    Nothing is redrawn, sharpened or recolored;
 * 3. cut it round, with everything outside the coin see-through, a hair
 *    inside the edge so that none of the scan's white is left;
 * 4. size it for the button's 56px at 1x, 2x and 3x, as WebP (about 1.5, 4
 *    and 8 kilobytes).
 *
 * At the end the script writes public/piso/CHECKSUMS.md: the md5 of every
 * render, and the photograph's average silver. lib/theme/piso.test.ts checks
 * the committed files against the first and the --coin token of
 * app/globals.css against the second, so the contrast the theme tests hold
 * that token to is the picture's own. If the average changes, the script
 * prints the token's new value: put it in globals.css, three times.
 *
 * sharp is the copy Next ships (no dependency of our own), resolved through
 * next's own package, as in scripts/render-rizal.cjs.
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
      "render-piso: sharp could not be loaded. It normally comes with next; run `pnpm install` in apps/web, " +
        "or add sharp as a devDependency (`pnpm add -D sharp`) if next stops shipping it.\n" +
        `(${err.message})`,
    );
    process.exit(1);
  }
}

const sharp = loadSharp();

const SOURCE = path.join(WEB, "public/piso/source.jpg");
/** The square the trimmed coin is brought to before it is sized down. */
const WORK = 944;
/** The round cut, as a share of the half width: just inside the coin's edge. */
const INSIDE = 0.985;
const GAMMA = 1.6;
const LIFT = { times: 1.15, plus: 18 };

const OUTPUTS = [
  ["public/piso/coin-56.webp", 56],
  ["public/piso/coin-112.webp", 112],
  ["public/piso/coin-168.webp", 168],
];

/** The coin alone: trimmed, squared and brightened, WORK pixels a side. */
async function coin() {
  const trimmed = await sharp(SOURCE).trim({ background: "#ffffff", threshold: 40 }).toBuffer();
  return sharp(trimmed).resize(WORK, WORK, { fit: "fill", kernel: "lanczos3" }).gamma(GAMMA).linear(LIFT.times, LIFT.plus).toBuffer();
}

async function render(face, size) {
  const sized = await sharp(face).resize(size, size, { kernel: "lanczos3" }).ensureAlpha().toBuffer();
  const round = Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}"><circle cx="${size / 2}" cy="${size / 2}" r="${(size / 2) * INSIDE}" fill="#fff"/></svg>`,
  );
  return sharp(sized).composite([{ input: round, blend: "dest-in" }]).webp({ quality: 82, alphaQuality: 90, effort: 6 });
}

/** The average color of a render's coin, each pixel weighed by how solid it is. */
async function average(file) {
  const { data, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const sum = [0, 0, 0];
  let weight = 0;
  for (let i = 0; i < data.length; i += info.channels) {
    const a = data[i + 3] / 255;
    for (let c = 0; c < 3; c++) sum[c] += data[i + c] * a;
    weight += a;
  }
  return sum.map((s) => Math.round(s / weight));
}

/** sRGB (0 to 255) as the oklch() the theme's tokens are written in. */
function oklch([r, g, b]) {
  const lin = (v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4);
  const [R, G, B] = [lin(r), lin(g), lin(b)];
  const l = Math.cbrt(0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * B);
  const m = Math.cbrt(0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B);
  const s = Math.cbrt(0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B);
  const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
  const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const Bb = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  const hue = (Math.atan2(Bb, A) * 180) / Math.PI;
  return `oklch(${L.toFixed(4)} ${Math.hypot(A, Bb).toFixed(4)} ${((hue + 360) % 360).toFixed(1)})`;
}

async function main() {
  const face = await coin();
  const sums = [];
  for (const [file, size] of OUTPUTS) {
    await (await render(face, size)).toFile(path.join(WEB, file));
    const bytes = fs.readFileSync(path.join(WEB, file));
    const md5 = crypto.createHash("md5").update(bytes).digest("hex");
    sums.push(`- \`${md5}\` ${file}`);
    console.log(`${file} ${size}x${size} ${bytes.length} bytes ${md5}`);
  }
  // Measured on the 2x file, the one most phones draw.
  const silver = await average(path.join(WEB, "public/piso/coin-112.webp"));
  console.log(`average silver: rgb(${silver.join(", ")}), so --coin: ${oklch(silver)};`);
  const lines = [
    "# Piso render checksums",
    "",
    "Written by scripts/render-piso.cjs at the end of every run; do not edit by hand.",
    "lib/theme/piso.test.ts fails if a committed render no longer matches its md5, or if the",
    "--coin token of app/globals.css is not the average below, so re-run the script after any",
    "change to the treatment and commit this file with the renders.",
    "",
    ...sums,
    "",
    `The photograph's average silver: rgb(${silver.join(", ")}), which is --coin: ${oklch(silver)}`,
    "",
  ];
  fs.writeFileSync(path.join(WEB, "public/piso/CHECKSUMS.md"), lines.join("\n"));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
