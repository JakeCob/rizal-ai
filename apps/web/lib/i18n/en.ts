/**
 * Every word of the interface in English (plan 014 F). lib/i18n/tl.ts has the
 * same keys in Tagalog and is typed by this file, so a string added here and
 * not there fails the type check. Lesson text is content, not interface: it
 * lives in content/units.
 */
const NUMBERS = ["one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];

/** GET /review/due lists at most this many, so a full list means "or more". */
const DUE_LIMIT = 10;

export const en = {
  // Header
  languageLabel: "Language: English",
  toDark: "Switch to dark mode",
  toLight: "Switch to light mode",
  streak: "Streak",

  // Home
  contentsLoading: "Loading contents",
  contentsFailed: "Could not load the contents. Check your connection and try again.",
  chaptersRead: (read: number, total: number) => `${read} of ${total} chapters read`,
  part: (n: number) => `Part ${NUMBERS[n - 1] ?? n}`,
  chapterColumn: "Chapter",
  chapters: (list: number[]) => (list.length === 1 ? `chapter ${list[0]}` : `chapters ${list.slice(0, -1).join(", ")} and ${list[list.length - 1]}`),
  read: "read",
  current: "current",
  locked: "locked",
  startHere: "Start here.",
  youAreHere: "You are here.",
  minutes: (n: number) => `About ${n} ${n === 1 ? "minute" : "minutes"}`,
  lockedNote: "This opens once you have read the chapter before it.",
  stillWritten: "Still being written",
  moreWritten: "More is being written",
  endLabel: "The end, for now",
  endTitle: "You have read every chapter so far.",
  endNote: "More are being written. Until then, what you missed comes back here for review when it is ready.",
  startReading: "Start reading",
  continueReading: "Continue reading",
  /** The voice model's card asks that generated speech is labeled (plan 015, D44). */
  aiVoicesNote: "The voices here are AI-generated, not recordings of real people.",
  sendFeedback: "Send feedback",
  newTab: "(opens in a new tab)",

  // Home, side columns
  parts: "Parts",
  partProgress: (part: string) => `${part} progress`,
  yourProgress: "Your progress",
  chaptersReadTerm: "Chapters read",
  xOfY: (x: number, y: number) => `${x} of ${y}`,
  days: (n: number) => `${n} ${n === 1 ? "day" : "days"}`,
  upNext: "Up next",
  allCaughtUp: "All caught up",
  allCaughtUpNote: "New chapters open here as they are written.",
  goToLesson: "Go to lesson",

  // Review
  review: "Review",
  due: (n: number) => (n === 1 ? "1 exercise is ready to review." : `${n >= DUE_LIMIT ? `${DUE_LIMIT} or more` : n} exercises are ready to review.`),
  practiceNow: "Practice now",
  practiceLoading: "Loading review items",
  nothingDue: "Nothing due right now",
  practiceDone: "Practice done",
  comeBack: "Come back later, or read a chapter again from the contents.",
  closePractice: "Close practice",
  reviewOf: (i: number, n: number) => `Review ${i} of ${n}`,
  answerNotChecked: "Your answer could not be checked. Check your connection and try again.",

  // Lesson
  lessonLoading: "Loading lesson",
  lessonFailed: "Could not load this lesson.",
  closeLesson: "Close lesson",
  lessonProgress: "Lesson progress",
  continue: "Continue",
  check: "Check",
  correct: "Tama!",
  notQuite: "Not quite",
  correctAnswer: "Correct answer:",
  story: "Story",
  playLine: (n: number) => `Play line ${n}`,
  wordGloss: "Word gloss",
  close: "Close",
  partOfSpeech: (pos: string) => pos,

  // Exercises
  sentence_assembly: "Build the Tagalog sentence",
  translate_line: "Translate this line",
  listen_tap: "Tap what you hear",
  comprehension_mc: "About the passage",
  playAudio: "Play audio",
  yourAnswer: "Your answer",
  wordBank: "Word bank",
  options: "Options",
  keyboardHint: "1 to 9 picks a word, Backspace removes, Enter checks",

  // The end of a lesson
  lessonComplete: "Lesson complete",
  notSaved: "Progress could not be saved. Check your connection and finish again.",
  xOfYCorrect: (x: number, y: number) => `${x} of ${y} correct`,
  nothingLost: "Nothing lost. The ones you missed come back in review.",
  dayStreak: (n: number) => `${n} day streak`,
  backToContents: "Back to contents",
  thePassage: "The passage",
  /** The API's own label for a passage layer. */
  layer: (label: string) => label,
  rizalsVoice: "In Rizal's voice",
  generated: "Generated from the cited passages. Only the highlighted words are Rizal's own.",
  noReflection: "Rizal's reflection is not available for this lesson yet.",
  reflectionLanguage: "Reflection language",
  plateCaption: "Jose Rizal, 1890s",
};

export type Messages = typeof en;
