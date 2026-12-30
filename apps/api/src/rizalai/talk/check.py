"""The mechanical half of "no hallucinated Rizal" for the chat (D03, D50).

Piso speaks in the first person as Rizal, so a made-up sentence is one pair
of quotation marks away from reading as his. Two rules, checked by code on
every reply before it is sent:

1. A quote is kept only if its words are, letter for letter, in a passage
   of Rizal's own text (not a translation, not the site's notes), and in
   the answer. Spaces and line breaks are made single on both sides;
   nothing else is forgiven, not case, not punctuation, not accents.
2. Words inside quotation marks in the answer must be part of a kept quote.
   The one other thing allowed there is a run of words copied from the
   site's notes, which is how a title stands ("The Indolence of the
   Filipino"). Anything else in quotation marks fails the reply.

A reply that fails is not repaired here: the caller asks once more, and
then sends nothing.
"""

import re
import uuid
from dataclasses import dataclass, field

_WS = re.compile(r"\s+")
# «...», “...”, "..." and „...“: what an answer might put a quotation in.
_MARKED = re.compile(r"«([^«»]+)»|“([^“”]+)”|\"([^\"]+)\"|„([^„“]+)“")
_EDGE = " .,;:!?¡¿…()[]"
# Shorter runs in quotation marks are names and single words, not quotations.
MIN_QUOTED_WORDS = 4
EM_DASH = "\u2014"
_DASH = re.compile(rf"\s*{EM_DASH}\s*")


@dataclass(frozen=True)
class Source:
    """A passage the model was shown, as much of it as the check needs."""

    id: uuid.UUID
    text: str
    rizals_own: bool
    note: bool


@dataclass
class Checked:
    text: str
    quotes: list[tuple[str, uuid.UUID]] = field(default_factory=list)
    # Reasons, in words that never repeat the reply's own: they are logged.
    errors: list[str] = field(default_factory=list)


def norm(text: str) -> str:
    return _WS.sub(" ", text).strip()


def _without_pisos_dashes(text: str, kept: list[str]) -> str:
    """No em dash in generated sentences (AGENTS.md). Rizal's words are not edited."""
    if EM_DASH not in text:
        return text
    if not kept:
        return _DASH.sub(", ", text)
    pattern = "(" + "|".join(re.escape(q) for q in sorted(kept, key=len, reverse=True)) + ")"
    parts = re.split(pattern, text)
    return "".join(part if part in kept else _DASH.sub(", ", part) for part in parts)


def check_answer(text: str, quotes: list[tuple[str, Source]], shown: list[Source]) -> Checked:
    """quotes: each claimed quote with the source it names. shown: every source the model saw."""
    answer = norm(text)
    checked = Checked(text=answer)
    for i, (claimed, source) in enumerate(quotes):
        words = norm(claimed)
        if not words:
            checked.errors.append(f"quote {i}: empty")
        elif not source.rizals_own:
            checked.errors.append(f"quote {i}: its source is not Rizal's own text")
        elif words not in norm(source.text):
            checked.errors.append(f"quote {i}: not word for word in its source")
        elif words not in answer:
            checked.errors.append(f"quote {i}: not in the answer")
        elif all(words != kept for kept, _ in checked.quotes):
            checked.quotes.append((words, source.id))

    kept = [q for q, _ in checked.quotes]
    notes = [norm(s.text) for s in shown if s.note]
    for found in _MARKED.finditer(answer):
        said = next(g for g in found.groups() if g is not None).strip(_EDGE)
        if len(said.split()) < MIN_QUOTED_WORDS:
            continue
        if any(said in q for q in kept) or any(said in note for note in notes):
            continue
        checked.errors.append("words in quotation marks that are no checked quote")

    checked.text = _without_pisos_dashes(answer, kept)
    return checked
