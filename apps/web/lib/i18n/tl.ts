import type { Messages } from "./en";

/**
 * The interface in Tagalog (plan 014 F). A fluent speaker approves every line
 * here before launch (SPEC.md section 5); the test for good is whether it
 * reads as if it were written in Tagalog, not translated.
 */
const ORDINALS = ["Unang", "Ikalawang", "Ikatlong", "Ikaapat na", "Ikalimang", "Ikaanim na", "Ikapitong", "Ikawalong", "Ikasiyam na", "Ikasampung"];
const DUE_LIMIT = 10;

/** 4, 6 and 9 end in a consonant when read aloud (apat, anim, siyam), so they take "na". */
const counted = (n: number) => ([4, 6, 9].includes(n % 10) ? `${n} na` : String(n));

const PARTS_OF_SPEECH: Record<string, string> = {
  noun: "pangngalan",
  verb: "pandiwa",
  adjective: "pang-uri",
  adverb: "pang-abay",
  pronoun: "panghalip",
  conjunction: "pangatnig",
  interjection: "pandamdam",
  particle: "kataga",
};

const LAYERS: Record<string, string> = {
  "Spanish (Rizal's original, 1887)": "Espanyol (orihinal ni Rizal, 1887)",
  "Tagalog (Pascual Poblete's 1909 translation)": "Tagalog (salin ni Pascual Poblete, 1909)",
  "English (Charles Derbyshire's 1912 translation)": "Ingles (salin ni Charles Derbyshire, 1912)",
};

export const tl: Messages = {
  // Header
  languageLabel: "Wika: Tagalog",
  toDark: "Lumipat sa madilim na kulay",
  toLight: "Lumipat sa maliwanag na kulay",

  // Home
  contentsLoading: "Binubuksan ang talaan",
  contentsFailed: "Hindi mabuksan ang talaan. Tingnan ang iyong koneksyon at subukan muli.",
  chaptersRead: (read, total) => `${read} sa ${total} kabanata ang nabasa`,
  part: (n) => (ORDINALS[n - 1] ? `${ORDINALS[n - 1]} bahagi` : `Bahagi ${n}`),
  chapterColumn: "Kabanata",
  chapters: (list) => (list.length === 1 ? `kabanata ${list[0]}` : `kabanata ${list.slice(0, -1).join(", ")} at ${list[list.length - 1]}`),
  read: "nabasa na",
  current: "kasalukuyan",
  locked: "nakasara pa",
  startHere: "Magsimula rito.",
  youAreHere: "Narito ka na.",
  minutes: (n) => `Mga ${counted(n)} minuto`,
  lockedNote: "Magbubukas ito kapag nabasa mo na ang naunang kabanata.",
  stillWritten: "Isinusulat pa",
  moreWritten: "Isinusulat pa ang iba",
  endLabel: "Hanggang dito muna",
  endTitle: "Nabasa mo na ang lahat ng kabanata sa ngayon.",
  endNote: "May mga isinusulat pa. Samantala, babalik dito ang mga hindi mo nakuha kapag oras na para balikan.",
  startReading: "Simulan ang pagbasa",
  continueReading: "Ituloy ang pagbasa",
  aiVoicesNote: "Gawa ng AI ang mga boses dito, hindi boses ng totoong tao.",
  sendFeedback: "Magpadala ng puna",
  newTab: "(magbubukas sa bagong tab)",

  // Home, side columns
  parts: "Mga bahagi",
  partProgress: (part) => `Pag-usad sa ${part}`,
  upNext: "Susunod",
  allCaughtUp: "Nabasa mo na lahat",
  allCaughtUpNote: "Dito magbubukas ang mga bagong kabanata kapag naisulat na.",
  goToLesson: "Buksan ang aralin",

  // Review
  review: "Balik-aral",
  due: (n) => `May ${n >= DUE_LIMIT ? `${DUE_LIMIT} o higit pang` : counted(n)} pagsasanay na puwede nang balikan.`,
  practiceNow: "Magsanay na",
  practiceLoading: "Binubuksan ang balik-aral",
  nothingDue: "Wala pang babalikan ngayon",
  practiceDone: "Tapos na ang pagsasanay",
  comeBack: "Bumalik mamaya, o basahin muli ang isang kabanata mula sa talaan.",
  closePractice: "Isara ang pagsasanay",
  reviewOf: (i, n) => `Balik-aral ${i} sa ${n}`,
  answerNotChecked: "Hindi nasuri ang sagot mo. Tingnan ang iyong koneksyon at subukan muli.",

  // Lesson
  lessonLoading: "Binubuksan ang aralin",
  lessonFailed: "Hindi mabuksan ang araling ito.",
  closeLesson: "Isara ang aralin",
  lessonProgress: "Pag-usad sa aralin",
  continue: "Magpatuloy",
  check: "Suriin",
  correct: "Tama!",
  notQuite: "Hindi pa tama",
  correctAnswer: "Tamang sagot:",
  story: "Kuwento",
  playLine: (n) => `Pakinggan ang linya ${n}`,
  wordGloss: "Kahulugan ng salita",
  close: "Isara",
  partOfSpeech: (pos) => PARTS_OF_SPEECH[pos] ?? pos,

  // Exercises
  sentence_assembly: "Buuin ang pangungusap sa Tagalog",
  translate_line: "Isalin ang linyang ito",
  listen_tap: "Pindutin ang mga salitang maririnig mo",
  comprehension_mc: "Tungkol sa binasa",
  playAudio: "Pakinggan",
  yourAnswer: "Ang sagot mo",
  wordBank: "Mga salita",
  options: "Mga pagpipilian",
  keyboardHint: "1 hanggang 9 para pumili ng salita, Backspace para magbawas, Enter para suriin",

  // The end of a story (plan 019): the quiz is optional
  chapterRead: "Nabasa mo na ang kabanatang ito.",
  takeQuiz: (n) => `Sagutan ang pagsusulit (${n} tanong)`,
  nextChapter: "Susunod na kabanata",
  quizOptional: "Hindi sapilitan ang pagsusulit. Maaari mo itong balikan kahit kailan.",
  readNotSaved: "Hindi naitala na nabasa mo ang kabanatang ito. Tingnan ang iyong koneksyon; maaaring manatiling sarado ang susunod na kabanata.",
  // The end of a lesson
  lessonComplete: "Tapos na ang aralin",
  notSaved: "Hindi naitala ang iyong pag-usad. Tingnan ang iyong koneksyon at tapusin muli ang aralin.",
  xOfYCorrect: (x, y) => `${x} sa ${y} ang tama`,
  nothingLost: "Walang nabawas sa iyo. Babalik sa balik-aral ang mga hindi mo nakuha.",
  backToContents: "Bumalik sa talaan",
  thePassage: "Ang sipi",
  layer: (label) => LAYERS[label] ?? label,
  rizalsVoice: "Sa tinig ni Rizal",
  generated: "Binuo mula sa mga siping nakatala rito. Ang mga salitang may kulay lamang ang mismong isinulat ni Rizal.",
  noReflection: "Wala pang pagninilay ni Rizal para sa araling ito.",
  reflectionLanguage: "Wika ng pagninilay",
  plateCaption: "Jose Rizal, dekada 1890",

  // Ang pambungad na pahina (plan 017). Burador: hinihintay ang pagsang-ayon ng may-ari.
  landingTitle: "Kilalanin ang pambansang bayani ng Pilipinas na si José Rizal.",
  landingLead: "Basahin at pakinggan ang Noli Me Tángere sa maiikling kabanata, muling isinalaysay sa Tagalog ngayon, na may pagsusulit pagkatapos ng bawat isa.",
  seeAllChapters: "Tingnan ang lahat ng kabanata",
  theNovels: "Ang mga nobela",
  noliTitle: "Noli Me Tángere",
  noliPrinted: "Berlin, 1887",
  noliAbout: "Ang Noli Me Tángere ang unang nobela ni José Rizal, na inilathala noong 1887. Umuwi si Crisostomo Ibarra mula sa pitong taon sa Europa, at natuklasan niya ang sinapit ng kanyang ama at ng kanyang bayan. Sa kuwento ng pag-ibig niya kay Maria Clara, ipinakita ni Rizal ang pang-aabuso at kawalang-katarungan noong panahon ng mga Espanyol.",
  noliCoverAlt: "Pabalat ng manuskrito ng Noli Me Tángere, mga 1887, na sulat-kamay ang pamagat",
  noliCoverCaption: "Pabalat ng manuskrito, mga 1887",
  listenSynopsis: "Pakinggan ang buod",
  retoldNote: "Muling isinalaysay ng mga aralin ang bawat tagpo sa Tagalog ngayon. Hindi ito ang mismong mga salita ni Rizal.",
  filiTitle: "El Filibusterismo",
  filiPrinted: "Ghent, 1891",
  filiAbout: "Ang El Filibusterismo ang ikalawang nobela ni Rizal at karugtong ng Noli, na inilathala noong 1891. Makalipas ang labintatlong taon, dumating sa Maynila si Simoun, isang mayaman at mahiwagang mag-aalahas na may lihim na balak laban sa pamahalaan.",
  filiCoverAlt: "Pabalat ng isang mas huling limbag ng El Filibusterismo: pahilis ang pamagat, may bukas na aklat, pluma at punyal",
  filiCoverCaption: "Pabalat ng isang mas huling limbag",
  comingLater: "Isusunod",
  lifeTitle: "José Rizal, 1861 hanggang 1896",
  life1861: "Ipinanganak noong Hunyo 19 sa Calamba, Laguna.",
  life1887: "Nalimbag sa Berlin ang Noli Me Tángere.",
  life1891: "Nalimbag sa Ghent ang El Filibusterismo.",
  life1892: "Dinakip sa Maynila at ipinatapon sa Dapitan, sa Mindanao. Apat na taon siya roon.",
  navLabel: "Mga pahina ng site",
  footerNavLabel: "Menu ng site",
  navHome: "Unang pahina",
  navWorks: "Mga akda",
  navLife: "Buhay",
  navTalk: "Kausapin",
  navQuiz: "Pagsusulit",
  navContact: "Makipag-ugnayan",
  // Ang pahina ng mga pagsusulit (plan 021). Burador: hinihintay ang pagsang-ayon ng may-ari.
  quizTitle: "Mga pagsusulit",
  quizAbout: "May maikling pagsusulit ang bawat kabanata. Basahin ang kabanata, saka subukin ang iyong natandaan.",
  quizTake: "Sagutan ang pagsusulit",
  quizReadFirst: "Basahin muna ang kabanatang ito",
  quizLocked: "Mabubuksan pagkatapos ng mga naunang kabanata",
  quizEmpty: "Wala pang pagsusulit. Isinusulat pa ang iba pang kabanata.",
  backToQuizzes: "Bumalik sa mga pagsusulit",
  talkTitle: "Kausapin si Rizal",
  talkAbout: "Magtanong tungkol sa kanyang buhay at mga akda, at sasagot ang isang AI na gumaganap bilang Rizal. Hindi mismong mga salita niya ang isasagot nito.",
  contactTitle: "Makipag-ugnayan",
  contactAbout: "May tanong, pagwawasto o mungkahi? Ipadala rito.",
  life1896: "Binaril sa Bagumbayan, Maynila, noong Disyembre 30. Tatlumpu't limang taong gulang siya.",
};
