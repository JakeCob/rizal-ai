/**
 * Behaviors (plan 014 F, SPEC.md 6.1.1): the interface language.
 * - English for a first visit; the choice is Tagalog only when stored
 * - setLang changes <html lang>, remembers the choice on this device, and
 *   still switches when storage is blocked
 * - a choice made in another tab applies here too; a choice cleared there,
 *   alone or with all of the storage, goes back to the default by place
 * - the inline script puts a stored choice on <html> before paint
 * - every Tagalog message differs from the English one, names aside, and
 *   neither file has an em dash (a missing one already fails the type check)
 * - numbers read right in both: one and many, and the Tagalog linker
 * - plan 015: both say that the voices are AI-generated, each in its own words
 */
import { act, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi, afterEach } from "vitest";
import { MOCK_TREE } from "@/lib/api/fixtures";
import { en } from "./en";
import { tl } from "./tl";
import { setLang, titleIn, useT } from "./index";
import { LANG_KEY, LANG_SCRIPT } from "./script";

const html = document.documentElement;
function Probe() {
  return <p>{useT().continue}</p>;
}

beforeEach(() => {
  localStorage.clear();
  html.lang = "en";
});
afterEach(() => vi.unstubAllGlobals());

describe("the choice", () => {
  it("is English first, then what was picked, remembered", () => {
    render(<Probe />);
    expect(screen.getByText("Continue")).toBeInTheDocument();
    act(() => setLang("tl"));
    expect(screen.getByText("Magpatuloy")).toBeInTheDocument();
    expect(html.lang).toBe("tl");
    expect(localStorage.getItem(LANG_KEY)).toBe("tl");
    act(() => setLang("en"));
    expect(screen.getByText("Continue")).toBeInTheDocument();
  });

  it("switches for the session when storage is blocked", () => {
    const boom = () => {
      throw new Error("blocked");
    };
    vi.stubGlobal("localStorage", { getItem: boom, setItem: boom });
    render(<Probe />);
    act(() => setLang("tl"));
    expect(screen.getByText("Magpatuloy")).toBeInTheDocument();
  });

  it("follows another tab", () => {
    render(<Probe />);
    act(() => void window.dispatchEvent(new StorageEvent("storage", { key: LANG_KEY, newValue: "tl" })));
    expect(screen.getByText("Magpatuloy")).toBeInTheDocument();
    act(() => void window.dispatchEvent(new StorageEvent("storage", { key: LANG_KEY, newValue: null })));
    expect(screen.getByText("Continue")).toBeInTheDocument();
  });

  it.each([
    ["tl", "tl"],
    ["<img>", "en"],
  ])("the inline script turns a stored %s into %s", (stored, lang) => {
    localStorage.setItem(LANG_KEY, stored);
    new Function(LANG_SCRIPT)();
    expect(html.lang).toBe(lang);
  });
});

describe("the first visit, by place (plan 020, D49)", () => {
  /** The browser's own timezone is the only sign of place the page reads: no request, no lookup of an address. */
  const inZone = (zone: string | undefined) =>
    vi.stubGlobal("Intl", { ...Intl, DateTimeFormat: () => ({ resolvedOptions: () => ({ timeZone: zone }) }) });

  it("starts in Tagalog for a visitor in the Philippines who has not chosen", () => {
    inZone("Asia/Manila");
    new Function(LANG_SCRIPT)();
    expect(html.lang).toBe("tl");
    // Nothing is stored: it is a default, not a choice.
    expect(localStorage.getItem(LANG_KEY)).toBeNull();
  });

  it.each(["America/New_York", "Asia/Singapore", "UTC", undefined])("starts in English in %s", (zone) => {
    inZone(zone);
    new Function(LANG_SCRIPT)();
    expect(html.lang).toBe("en");
  });

  it("keeps a stored English choice in the Philippines", () => {
    inZone("Asia/Manila");
    localStorage.setItem(LANG_KEY, "en");
    new Function(LANG_SCRIPT)();
    expect(html.lang).toBe("en");
  });

  it("stays English when the browser cannot say its timezone", () => {
    vi.stubGlobal("Intl", {
      ...Intl,
      DateTimeFormat: () => {
        throw new Error("no Intl");
      },
    });
    new Function(LANG_SCRIPT)();
    expect(html.lang).toBe("en");
  });

  it("goes back to the place's default when another tab clears the choice", () => {
    inZone("Asia/Manila");
    render(<Probe />);
    act(() => void window.dispatchEvent(new StorageEvent("storage", { key: LANG_KEY, newValue: "en" })));
    expect(screen.getByText("Continue")).toBeInTheDocument();
    act(() => void window.dispatchEvent(new StorageEvent("storage", { key: LANG_KEY, newValue: null })));
    expect(screen.getByText("Magpatuloy")).toBeInTheDocument();
  });

  it("goes back to the place's default when another tab clears all of the storage", () => {
    inZone("Asia/Manila");
    render(<Probe />);
    act(() => void window.dispatchEvent(new StorageEvent("storage", { key: LANG_KEY, newValue: "en" })));
    expect(screen.getByText("Continue")).toBeInTheDocument();
    // localStorage.clear() in another tab: one event, with no key at all.
    act(() => void window.dispatchEvent(new StorageEvent("storage", { key: null, newValue: null })));
    expect(screen.getByText("Magpatuloy")).toBeInTheDocument();
    expect(html.lang).toBe("tl");
  });

  it("ignores another key changing in another tab", () => {
    render(<Probe />);
    act(() => setLang("tl"));
    act(() => void window.dispatchEvent(new StorageEvent("storage", { key: "theme", newValue: null })));
    expect(screen.getByText("Magpatuloy")).toBeInTheDocument();
  });
});

describe("the messages", () => {
  /** The same in both on purpose: "Tama!" and, on the landing page (plan 017), the two titles and where each was printed. */
  // Names of people, places and schools, and bare years, are the same in both languages.
  // So is "Menu", the name of the bar's menu button (plan 025): Tagalog uses the word, as the foot's "Menu ng site" does.
  const SAME = new Set([
    "correct", "noliTitle", "noliPrinted", "filiTitle", "filiPrinted",
    "rizalFullName", "lifeSiblings", "lifeSchool1Place", "lifeSchool2Place", "lifeSchool4Place",
    "lifeTravel1When", "lifeTravel3When", "lifeTravel4When", "lifeTravel7When",
    "lifeLove1Name", "lifeLove2Name", "lifeLove3Name", "lifeLove4Name",
    "navMenu",
    "talkCoinLicense",
    // A license's name is the same in every language (D52).
    "privacyTitle",
    // Tagalog says "privacy": phones and the sites a student uses name the page so (plan 033).
  ]);

  it("are all translated", () => {
    for (const key of Object.keys(en) as (keyof typeof en)[]) {
      const [a, b] = [en[key], tl[key]];
      if (typeof a === "string" && !SAME.has(key)) expect(b, key).not.toBe(a);
    }
  });

  it("have no em dash", () => {
    for (const messages of [en, tl]) expect(JSON.stringify(messages) + Object.values(messages).map(String).join()).not.toMatch(/\u2014|\\u2014/);
  });

  it("name Piso as an AI character that speaks as Rizal, and say its words are AI's and not Rizal's own (D54)", () => {
    for (const messages of [en, tl]) {
      // The speaker beside each answer is Piso, and the label there already says AI.
      expect(messages.talkPiso).toMatch(/^Piso, AI .*Rizal$/);
      expect(messages.talkTitle).toMatch(/Piso$/);
      for (const line of [messages.talkLabel, messages.talkAbout]) expect(line).toMatch(/Piso.*AI|AI.*Piso/);
    }
    // Who speaks, who wrote it, and whose the marked quotes are: all three in the line on every chat screen.
    expect(en.talkLabel).toMatch(/speaks as Rizal/);
    expect(en.talkLabel).toMatch(/written by AI, not by Rizal/);
    expect(en.talkLabel).toMatch(/Only a marked quote is Rizal's own/);
    expect(tl.talkLabel).toMatch(/gumaganap bilang si Rizal/);
    expect(tl.talkLabel).toMatch(/AI ang sumusulat ng mga sagot, hindi si Rizal/);
    expect(tl.talkLabel).toMatch(/Ang siping may marka lamang ang kay Rizal mismo/);
    // The line every visitor reads on the front page says the same.
    expect(en.talkAbout).toMatch(/AI character of José Rizal/);
    expect(en.talkAbout).toMatch(/written by AI in his voice/);
    expect(en.talkAbout).toMatch(/not Rizal's own words, apart from quotes marked as his/);
    expect(tl.talkAbout).toMatch(/gumaganap bilang si José Rizal/);
    expect(tl.talkAbout).toMatch(/Hindi ito mga sariling salita ni Rizal, maliban sa mga siping may marka/);
    // The greeting beside the round button, in the owner's own words for both (plan 029).
    expect(en.talkGreeting).toBe("Talk to me");
    expect(tl.talkGreeting).toBe("Kausapin mo ako");
    // No line may say that the answers are Rizal's own words. In Tagalog "niya" right after "Rizal" would.
    for (const line of [tl.talkLabel, tl.talkAbout]) expect(line).not.toMatch(/Sarili niyang salita|sagot niya/);
    // The sample answer is in the first person, as the character speaks, and still calls itself a sample.
    expect(en.talkSampleLead).toMatch(/^This is a sample answer/);
    expect(en.talkSampleLead).toMatch(/my Noli Me Tángere I wrote/);
    expect(tl.talkSampleLead).toMatch(/^Halimbawang sagot ito/);
    expect(tl.talkSampleLead).toMatch(/isinulat ko .* aking Noli Me Tángere/);
    // The coin's photograph is credited by name in both languages, with what was changed (D52).
    expect(en.talkCoinCredit).toBe("Photo of the coin by John Alan Elson, cropped and brightened");
    expect(tl.talkCoinCredit).toMatch(/John Alan Elson/);
    expect(en.talkCoinLicense).toBe("CC BY-SA 4.0");
    expect(tl.talkCoinLicense).toBe("CC BY-SA 4.0");
  });

  it("say that the voices are AI-generated", () => {
    // Plan 015, decision 9. "are all translated" lets a missing Tagalog line
    // through (undefined is not the English), so both are spelled out here.
    expect(en.aiVoicesNote).toBe("The voices here are AI-generated, not recordings of real people.");
    expect(tl.aiVoicesNote).toBe("Gawa ng AI ang mga boses dito, hindi boses ng totoong tao.");
  });

  it("say where a question to Piso goes, and that it is not stored (plan 033; plan 018, behavior 10)", () => {
    // "are all translated" lets a missing Tagalog line through, so the notice's two texts are held here.
    expect(en.privacyTalkLive).toMatch(/sent to an AI service \(OpenRouter/);
    expect(en.privacyTalkLive).toMatch(/does not store your messages/);
    expect(tl.privacyTalkLive).toMatch(/ipinapadala .* sa isang serbisyong AI \(ang OpenRouter/);
    expect(tl.privacyTalkLive).toMatch(/Hindi iniimbak ng RizalAI ang mga mensahe mo/);
    expect(en.privacyTalkSample).toMatch(/does not leave your browser/);
    expect(tl.privacyTalkSample).toMatch(/Hindi lumalabas sa browser mo/);
    const keys = (Object.keys(en) as (keyof typeof en)[]).filter((key) => key.startsWith("privacy"));
    expect(keys.length).toBeGreaterThan(15);
    for (const key of keys) expect(tl[key], key).toEqual(expect.stringMatching(/\S/));
  });

  it("count right", () => {
    expect([en.due(1), en.due(6), en.due(10)]).toEqual(["1 exercise is ready to review.", "6 exercises are ready to review.", "10 or more exercises are ready to review."]);
    expect([tl.minutes(4), tl.minutes(5), tl.minutes(6)]).toEqual(["Mga 4 na minuto", "Mga 5 minuto", "Mga 6 na minuto"]);
    expect([tl.due(6), tl.due(10)]).toEqual(["May 6 na pagsasanay na puwede nang balikan.", "May 10 o higit pang pagsasanay na puwede nang balikan."]);
  });

  it("name parts and chapters", () => {
    expect([1, 3, 11].map(en.part)).toEqual(["Part one", "Part three", "Part 11"]);
    expect([1, 2, 11].map(tl.part)).toEqual(["Unang bahagi", "Ikalawang bahagi", "Bahagi 11"]);
    expect([en.chapters([3]), en.chapters([1, 2])]).toEqual(["chapter 3", "chapters 1 and 2"]);
    expect([tl.chapters([3]), tl.chapters([1, 2])]).toEqual(["kabanata 3", "kabanata 1 at 2"]);
  });
});

describe("titleIn", () => {
  const lesson = MOCK_TREE.units[0].lessons[0];
  it("uses the Tagalog title in Tagalog, and the English one where there is none", () => {
    expect(titleIn("tl", { ...lesson, title_tl: "Ang hapunan" })).toBe("Ang hapunan");
    expect(titleIn("tl", { ...lesson, title_tl: null })).toBe(lesson.title);
    expect(titleIn("en", { ...lesson, title_tl: "Ang hapunan" })).toBe(lesson.title);
  });
});
