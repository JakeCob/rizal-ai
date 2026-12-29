/* eslint-disable @typescript-eslint/no-require-imports -- a CommonJS script run directly by node, not app code */
/**
 * Cuts the two book images of the landing page (plan 017) from their sources
 * in brand/books (see brand/books/SOURCE.md). Run from apps/web:
 * `node scripts/render-books.cjs`. Do not hand-edit the outputs; change the
 * crops here and re-run.
 *
 * - The Noli source is a 282 x 450 greyscale photograph of the manuscript
 *   cover. It is used whole. The page shows it 140 CSS px wide, so the 2x
 *   file (560) is an enlargement of a small original and no sharper than it.
 * - The Fili source is a 402 x 590 picture of a later edition's cover that
 *   the owner supplied. The crop drops the white margin around the board.
 *   Like the Noli, its 2x file is an enlargement of a small original.
 *
 * Nothing is recolored or redrawn: the images are resized and saved as JPEG,
 * no more. sharp is the copy Next ships (no dependency of our own). At the
 * end of a run the script writes brand/books/CHECKSUMS.md, which
 * lib/theme/books.test.ts checks the committed files against.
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
    console.error(`render-books: sharp could not be loaded. It normally comes with next; run \`pnpm install\` in apps/web.\n(${err.message})`);
    process.exit(1);
  }
}

const sharp = loadSharp();

const NOLI = { file: "brand/books/noli-cover-source.jpg", region: null };
const FILI = { file: "brand/books/fili-cover-source.jpg", region: { left: 16, top: 4, width: 372, height: 558 } };

function cut(source, width) {
  let img = sharp(path.join(WEB, source.file));
  if (source.region) img = img.extract(source.region);
  return img.resize({ width, kernel: "lanczos3" }).jpeg({ quality: 82, mozjpeg: true });
}

const OUTPUTS = [
  ["public/books/noli-cover-280.jpg", () => cut(NOLI, 280)],
  ["public/books/noli-cover-560.jpg", () => cut(NOLI, 560)],
  ["public/books/fili-cover-280.jpg", () => cut(FILI, 280)],
  ["public/books/fili-cover-560.jpg", () => cut(FILI, 560)],
];

async function main() {
  const lines = [];
  for (const [file, make] of OUTPUTS) {
    const out = path.join(WEB, file);
    fs.mkdirSync(path.dirname(out), { recursive: true });
    const info = await make().toFile(out);
    const md5 = crypto.createHash("md5").update(fs.readFileSync(out)).digest("hex");
    lines.push(`- \`${md5}\` ${file}`);
    console.log(`${file}: ${info.width} x ${info.height}, ${info.size} bytes`);
  }
  const header = [
    "# Book image checksums",
    "",
    "Written by scripts/render-books.cjs at the end of every run; do not edit by hand.",
    "lib/theme/books.test.ts fails if a committed render no longer matches its md5,",
    "so re-run the script after any change to the crops and commit this file with the renders.",
    "",
  ];
  fs.writeFileSync(path.join(WEB, "brand/books/CHECKSUMS.md"), [...header, ...lines, ""].join("\n"));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
