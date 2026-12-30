/* eslint-disable @typescript-eslint/no-require-imports -- a CommonJS script run directly by node, not app code */
/**
 * Cuts every icon, the header mark and the picture a shared link shows from the owner's logo
 * (brand/logo-source.jpeg, see brand/SOURCE.md), plan 016, D46.
 * Run from apps/web: `node scripts/render-logo.cjs`. Do not hand-edit the
 * outputs; change the crops here and re-run.
 *
 * The source is 2048 x 2048: a rounded navy tile (228 to 1820 on both axes)
 * on a darker ground, the portrait and sun in its upper two thirds and the
 * words "RIZAL AI" under them.
 * - the install icons (192, 512) are the whole tile, its corners cut round;
 * - the apple icon is the tile with square corners (iOS rounds it itself
 *   and paints transparent corners black);
 * - the maskable icon is the whole source, so the tile sits inside the
 *   safe circle and the ground bleeds to the edge;
 * - the tab icon and the header mark leave the words out, which cannot be
 *   read at those sizes: the tab icon is the portrait and sun in a rounded
 *   square, the header mark is the face and the sun's disc in a circle.
 *
 * sharp is the copy Next ships (no dependency of our own). At the end of a
 * run the script writes brand/CHECKSUMS.md, the md5 of every render, which
 * lib/theme/logo.test.tsx checks the committed files against.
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
    console.error(`render-logo: sharp could not be loaded. It normally comes with next; run \`pnpm install\` in apps/web.\n(${err.message})`);
    process.exit(1);
  }
}

const sharp = loadSharp();
const SOURCE = path.join(WEB, "brand/logo-source.jpeg");

const TILE = { left: 228, top: 228, width: 1592, height: 1592 };
const FULL = { left: 0, top: 0, width: 2048, height: 2048 };
/** The portrait and the whole sun, without the border or the words. */
const SUN = { left: 463, top: 300, width: 1120, height: 1120 };
/** The face and the sun's disc. */
const FACE = { left: 620, top: 470, width: 800, height: 800 };

/** A crop of the source at size s, masked by an SVG shape drawn on an s x s canvas (or not masked). */
async function cut(region, s, shape) {
  const img = sharp(SOURCE).extract(region).resize(s, s, { kernel: "lanczos3" });
  if (!shape) return img.removeAlpha().png();
  const mask = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${s}" height="${s}">${shape}</svg>`);
  return sharp(await img.ensureAlpha().png().toBuffer()).composite([{ input: mask, blend: "dest-in" }]).png();
}

const rounded = (s, share) => `<rect width="${s}" height="${s}" rx="${Math.round(s * share)}"/>`;
const circle = (s) => `<circle cx="${s / 2}" cy="${s / 2}" r="${s / 2}"/>`;

/**
 * The picture a shared link shows (plan 030, D57): 1200 x 630, the size the
 * sites that build link previews ask for. The whole source, scaled to the
 * card's height, in the middle of a ground of the source's own edge color.
 * The source's ground is a little darker at its corners than at its sides,
 * so the square's left and right edges fade into the ground over 48px and no
 * seam shows. A JPEG, not a PNG: a preview's picture has to be small (some
 * apps skip one over 300 kB), and nothing in it needs clear corners.
 */
const SHARE = { width: 1200, height: 630, fade: 48, ground: { r: 13, g: 21, b: 40 } };

async function shareCard() {
  const s = SHARE.height;
  const edge = (SHARE.fade / s) * 100;
  const mask = Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${s}" height="${s}"><defs><linearGradient id="g"><stop offset="0" stop-opacity="0"/><stop offset="${edge}%" stop-opacity="1"/><stop offset="${100 - edge}%" stop-opacity="1"/><stop offset="100%" stop-opacity="0"/></linearGradient></defs><rect width="${s}" height="${s}" fill="url(#g)"/></svg>`,
  );
  const logo = await sharp(SOURCE).resize(s, s, { kernel: "lanczos3" }).ensureAlpha().composite([{ input: mask, blend: "dest-in" }]).png().toBuffer();
  return sharp({ create: { width: SHARE.width, height: SHARE.height, channels: 3, background: SHARE.ground } })
    .composite([{ input: logo, left: (SHARE.width - s) / 2, top: 0 }])
    .jpeg({ quality: 88, mozjpeg: true });
}

const OUTPUTS = [
  ["app/icon.png", () => cut(SUN, 96, rounded(96, 0.22))],
  ["app/apple-icon.png", () => cut(TILE, 180)],
  ["public/icon-192.png", () => cut(TILE, 192, rounded(192, 0.19))],
  ["public/icon-512.png", () => cut(TILE, 512, rounded(512, 0.19))],
  ["public/icon-maskable-512.png", () => cut(FULL, 512)],
  ["public/logo/mark-64.png", () => cut(FACE, 64, circle(64))],
  ["public/logo/mark-128.png", () => cut(FACE, 128, circle(128))],
  ["public/share/rizalai.jpg", shareCard],
];

async function main() {
  const sums = [];
  for (const [file, render] of OUTPUTS) {
    const img = await render();
    fs.mkdirSync(path.dirname(path.join(WEB, file)), { recursive: true });
    // The share picture is a JPEG and is written as rendered; every other output is a PNG, packed as small as it goes.
    if (file.endsWith(".jpg")) await img.toFile(path.join(WEB, file));
    else await sharp(await img.toBuffer()).png({ compressionLevel: 9 }).toFile(path.join(WEB, file));
    const { width, height } = await sharp(path.join(WEB, file)).metadata();
    const md5 = crypto.createHash("md5").update(fs.readFileSync(path.join(WEB, file))).digest("hex");
    sums.push(`- \`${md5}\` ${file}`);
    console.log(`${file} ${width}x${height} ${fs.statSync(path.join(WEB, file)).size} bytes ${md5}`);
  }
  const header = [
    "# Logo render checksums",
    "",
    "Written by scripts/render-logo.cjs at the end of every run; do not edit by hand.",
    "lib/theme/logo.test.tsx fails if a committed render no longer matches its md5,",
    "so re-run the script after any change to the crops and commit this file with the renders.",
    "",
  ];
  fs.writeFileSync(path.join(WEB, "brand/CHECKSUMS.md"), [...header, ...sums, ""].join("\n"));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
