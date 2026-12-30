/**
 * The notes on Rizal's life that the chat answers from (plan 033):
 * - content/sources/life.json is exactly what the Life page's strings build, in both languages
 * - every note has words in both languages, a name of its own, and no em dash
 * - the note of the brothers and sisters names the eldest first, as the Life page does
 */
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { lifeNotes } from "./life-notes";

const FILE = path.resolve(__dirname, "../../../../content/sources/life.json");

describe("the notes on Rizal's life", () => {
  const notes = lifeNotes();

  it("are the file the API loads, word for word", () => {
    const text = `${JSON.stringify({ notes }, null, 2)}\n`;
    if (process.env.WRITE_LIFE_NOTES === "1") writeFileSync(FILE, text);
    expect(readFileSync(FILE, "utf8")).toBe(text);
  });

  it("each have a name of their own and words in both languages, with no em dash", () => {
    expect(new Set(notes.map((n) => n.key)).size).toBe(notes.length);
    expect(notes.length).toBeGreaterThanOrEqual(25);
    for (const note of notes) {
      for (const words of [note.en, note.tl]) {
        expect(words.length, note.key).toBeGreaterThan(20);
        expect(words, note.key).not.toMatch(/\u2014|undefined/);
      }
      expect(note.tl, note.key).not.toBe(note.en);
    }
  });

  it("name the eleven children eldest first", () => {
    const siblings = notes.find((n) => n.key === "lifeSiblings")!;
    expect(siblings.en).toBe("The eleven children, eldest first: Saturnina, Paciano, Narcisa, Olimpia, Lucia, Maria, José, Concepcion, Josefa, Trinidad, Soledad.");
    expect(siblings.tl).toContain("Saturnina, Paciano");
  });
});
