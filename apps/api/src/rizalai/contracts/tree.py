"""Skill tree contract for GET /tree."""

import uuid
from typing import Literal

from pydantic import BaseModel

LessonStatus = Literal["locked", "active", "done"]


class TreeLesson(BaseModel):
    id: uuid.UUID
    slug: str
    title: str
    title_tl: str | None = None  # shown when the interface is in Tagalog (plan 014 F)
    order_index: int
    status: LessonStatus
    xp_reward: int
    estimated_minutes: int
    # The Noli chapters its pinned passages come from, for the contents page
    # (plan 014 E).
    chapters: list[int] = []
    # False for a stub that is not written yet: "locked" alone cannot tell it
    # from a chapter that opens once the one before it is read.
    published: bool = True


class TreeUnit(BaseModel):
    id: uuid.UUID
    slug: str
    title: str
    title_tl: str | None = None
    order_index: int
    lessons: list[TreeLesson]


class Tree(BaseModel):
    units: list[TreeUnit]
