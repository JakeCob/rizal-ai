"""The chapter a question names, if it names one (plan 033, the second round).

Asked to quote "how you described his house in the first chapter", the
search by meaning brought the house from chapters 6 and 27, and every
model tried said, rightly, that it could not find the passage. A reader
who names a chapter has said where to look, so that chapter is searched
as well (rizalai.talk.search), and it counts for the spoiler rule
(rizalai.talk.service).

Only plain ways of naming a chapter are read: a number after the word,
and the first ten in words, in English and Tagalog. A question that
names none is searched as before.
"""

import re

# No novel here has more chapters than this; a larger number is something else.
MAX_CHAPTER = 99

_ENGLISH_ORDINALS = [
    "first",
    "second",
    "third",
    "fourth",
    "fifth",
    "sixth",
    "seventh",
    "eighth",
    "ninth",
    "tenth",
]
_ENGLISH_NUMBERS = ["one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"]
# Each with the linker a speaker adds before "kabanata": unang, ikalawang, ikaapat na.
_TAGALOG = {
    "una": 1,
    "ikalawa": 2,
    "pangalawa": 2,
    "ikatlo": 3,
    "pangatlo": 3,
    "ikaapat": 4,
    "pang-apat": 4,
    "ikalima": 5,
    "panlima": 5,
    "ikaanim": 6,
    "pang-anim": 6,
    "ikapito": 7,
    "pampito": 7,
    "ikawalo": 8,
    "pangwalo": 8,
    "ikasiyam": 9,
    "pansiyam": 9,
    "ikasampu": 10,
    "pansampu": 10,
}
_WORDS = {
    **{word: n for n, word in enumerate(_ENGLISH_ORDINALS, start=1)},
    **{word: n for n, word in enumerate(_ENGLISH_NUMBERS, start=1)},
    **_TAGALOG,
}


def _any(words: list[str]) -> str:
    return "|".join(re.escape(word) for word in sorted(words, key=len, reverse=True))


_PATTERNS = [
    re.compile(r"\b(?:chapter|kabanatang|kabanata|cap[ií]tulo)\s+(?P<n>\d{1,3})\b", re.IGNORECASE),
    re.compile(r"\b(?P<n>\d{1,3})(?:st|nd|rd|th)\s+chapter\b", re.IGNORECASE),
    re.compile(r"\bika-?\s?(?P<n>\d{1,3})\s+(?:na\s+)?kabanata\b", re.IGNORECASE),
    re.compile(rf"\bchapter\s+(?P<w>{_any(_ENGLISH_NUMBERS)})\b", re.IGNORECASE),
    re.compile(rf"\b(?P<w>{_any(_ENGLISH_ORDINALS)})\s+chapter\b", re.IGNORECASE),
    re.compile(rf"(?<![\w-])(?P<w>{_any(list(_TAGALOG))})(?:ng)?(?:\s+na)?\s+kabanata\b", re.IGNORECASE),
]


def chapter_named(question: str) -> int | None:
    """The first chapter the question names, or None."""
    first: tuple[int, int] | None = None
    for pattern in _PATTERNS:
        for match in pattern.finditer(question):
            groups = match.groupdict()
            number = int(groups["n"]) if groups.get("n") else _WORDS[groups["w"].lower()]
            if 1 <= number <= MAX_CHAPTER and (first is None or match.start() < first[0]):
                first = (match.start(), number)
    return first[1] if first else None
