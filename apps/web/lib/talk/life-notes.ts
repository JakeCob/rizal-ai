import { en, type Messages } from "@/lib/i18n/en";
import { tl } from "@/lib/i18n/tl";

/**
 * The Life page's facts, as notes the chat can answer from (plan 033).
 *
 * The chat's answers are written by the API from stored sources. The novel
 * is stored there already; what the site says about Rizal's life was only
 * in the web's two message files. This builds one note per fact from those
 * same strings, in both languages, and content/sources/life.json is the
 * result, which the API loads into its passages. A test fails when the file
 * and the message files disagree, so the Life page and the chat cannot tell
 * two stories. To write the file again after a change to the Life page:
 * WRITE_LIFE_NOTES=1 pnpm exec vitest run lib/talk/life-notes.test.ts
 *
 * Each note carries its section's title, so that a note found alone still
 * says what it is about ("Family: Rizal was the seventh of eleven..."). The
 * Tagalog is the owner's approved Life page text, joined by punctuation
 * only: no word here is new.
 */
export interface LifeNote {
  /** A stable name. The API numbers the notes by their order in the file. */
  key: string;
  en: string;
  tl: string;
}

type Key = keyof Messages;

function both(key: string, build: (t: Messages) => string): LifeNote {
  return { key, en: build(en), tl: build(tl) };
}

const say = (t: Messages, key: Key) => t[key] as string;

/** "Title: sentence." for the sections that are plain paragraphs. */
function told(section: Key, keys: Key[]): LifeNote[] {
  return keys.map((key) => both(key, (t) => `${say(t, section)}: ${say(t, key)}`));
}

export function lifeNotes(): LifeNote[] {
  const numbered = (stem: string, count: number) => Array.from({ length: count }, (_, i) => `${stem}${i + 1}`);
  return [
    both("lifePreview", (t) => `${t.lifeTitle}. ${t.lifePreview}`),
    both("lifeBorn", (t) => `${t.lifeBorn}: ${t.lifeBornTold}. ${t.lifeDied}: ${t.lifeDiedTold}.`),
    ...told("lifeFamilyTitle", ["lifeFamily1", "lifeFamily2", "lifeFamily3"]),
    both("lifeSiblings", (t) => `${t.lifeSiblingsTitle}: ${t.lifeSiblings}.`),
    ...numbered("lifeSchool", 5).map((stem) =>
      both(stem, (t) => `${t.lifeSchoolTitle}: ${say(t, `${stem}Place` as Key)} (${say(t, `${stem}When` as Key)}). ${say(t, `${stem}Told` as Key)}`),
    ),
    ...numbered("lifeTravel", 7).map((stem) => both(stem, (t) => `${t.lifeTravelTitle}, ${say(t, `${stem}When` as Key)}: ${say(t, `${stem}Told` as Key)}`)),
    ...numbered("lifeLove", 4).map((stem) => both(stem, (t) => `${t.lifeLovesTitle}: ${say(t, `${stem}Name` as Key)}. ${say(t, `${stem}Told` as Key)}`)),
    ...told("lifeLovesTitle", ["lifeLovesOthers"]),
    ...told("lifeWorksTitle", ["lifeWorks1", "lifeWorks2", "lifeWorks3", "lifeWorks4"]),
    ...told("lifeLastTitle", ["lifeLast1", "lifeLast2", "lifeLast3"]),
  ];
}
