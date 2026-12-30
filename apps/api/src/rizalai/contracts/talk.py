"""Contract for POST /talk: the chat with Piso (plan 033, SPEC.md 4.2).

The browser keeps the conversation and sends it with every question,
because the server stores no message. The caps below give one message a
known highest cost: a question or a history over them is refused before
anything is called.
"""

import uuid
from typing import Literal

from pydantic import BaseModel, Field, field_validator

MAX_QUESTION_CHARS = 500
MAX_HISTORY_TURNS = 6
MAX_HISTORY_ANSWER_CHARS = 4000


class TalkExchange(BaseModel):
    """An earlier question and the answer it got, as the browser kept them."""

    question: str = Field(max_length=MAX_QUESTION_CHARS)
    answer: str = Field(max_length=MAX_HISTORY_ANSWER_CHARS)


class TalkIn(BaseModel):
    question: str = Field(min_length=1, max_length=MAX_QUESTION_CHARS)
    # The interface language the reader chose: the character answers in it.
    lang: Literal["en", "tl"]
    # True only once the reader has agreed to an answer that tells of a chapter not yet read.
    allow_spoilers: bool = False
    history: list[TalkExchange] = Field(default_factory=list, max_length=MAX_HISTORY_TURNS)

    @field_validator("question")
    @classmethod
    def _has_words(cls, value: str) -> str:
        if not value.strip():
            raise ValueError("the question has no words")
        return value


class TalkPassage(BaseModel):
    """One stored passage that an answer was written from."""

    id: uuid.UUID
    text: str
    # Where it comes from, in words for the reader, in the reader's language.
    source: str
    language: Literal["es", "tl", "en"]


class TalkQuote(BaseModel):
    """Words of the answer that are Rizal's own. The API sends one only
    after finding it word for word in the passage it names, and the web
    checks it again before marking it (D03, D50)."""

    text: str = Field(min_length=1)
    passage_id: uuid.UUID


class TalkAnswer(BaseModel):
    text: str
    quotes: list[TalkQuote]
    passages: list[TalkPassage]


class TalkOut(BaseModel):
    """answered: the answer is there. spoiler_warning: no answer was written;
    the same question with allow_spoilers true gets one. resting: a limit was
    reached, and opens says when the chat opens again."""

    status: Literal["answered", "spoiler_warning", "resting"]
    opens: Literal["tomorrow", "next_month"] | None = None
    answer: TalkAnswer | None = None
