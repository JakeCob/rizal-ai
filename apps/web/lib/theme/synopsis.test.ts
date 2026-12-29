/**
 * Behaviors (plan 020, the novels' synopsis audio):
 * - The words the narrator reads are the words the page prints in Tagalog,
 *   so the audio and the text cannot drift apart.
 * - Each synopsis says the year the novel was published, and the year is
 *   spoken from Tagalog words (the voice model reads digits badly).
 * - Each clip is a committed MP3 that starts with an ID3 tag (the
 *   "AI-generated speech" label), is small enough for a phone, and matches
 *   the checksum recorded beside the texts.
 */
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { tl } from "@/lib/i18n/tl";
import synopsis from "../../brand/audio/synopsis.json";

const root = join(__dirname, "..", "..");
const sums = readFileSync(join(root, "brand/audio/CHECKSUMS.md"), "utf8");

describe.each([
  ["noli", tl.noliAbout, "1887"],
  ["fili", tl.filiAbout, "1891"],
] as const)("the %s synopsis", (novel, printed, year) => {
  const entry = synopsis[novel];

  it("is read from the words the page prints in Tagalog", () => {
    expect(entry.text).toBe(printed);
  });

  it("says the year of publication, spoken in words", () => {
    expect(entry.year).toBe(year);
    expect(entry.text.split(year)).toHaveLength(2);
    expect(entry.year_spoken).not.toMatch(/\d/);
  });

  it("is a labeled MP3 under 600 kB that matches its checksum", () => {
    const file = readFileSync(join(root, `public/audio/synopsis-${novel}.mp3`));
    expect(file.subarray(0, 3).toString("latin1")).toBe("ID3");
    expect(file.includes(Buffer.from("AI-generated speech"))).toBe(true);
    expect(file.length).toBeLessThan(600_000);
    expect(sums).toContain(`synopsis-${novel}.mp3 | ${createHash("sha256").update(file).digest("hex")}`);
  });
});
