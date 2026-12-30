"""Behaviors for a chapter named in a question (plan 033, the second round):
- "chapter 6", "Chapter 12", "kabanata 3", "capítulo 1" give the number
- so do "the first chapter", "chapter one", "unang kabanata", "ikalawang
  kabanata", "pangatlong kabanata" and "ika-5 kabanata"
- a question that names no chapter gives none, and so does a number that
  is no chapter of a novel
- the first chapter named is the one taken
"""

import pytest

from rizalai.talk.chapter import chapter_named


@pytest.mark.parametrize(
    ("question", "chapter"),
    [
        ("What happens in chapter 6?", 6),
        ("Tell me about Chapter 12 of the Noli.", 12),
        ("Ano ang nangyari sa kabanata 3?", 3),
        ("Sipiin mo ang simula ng Kabanata 25.", 25),
        ("¿Qué pasa en el capítulo 1?", 1),
        ("How did you describe his house in the first chapter?", 1),
        ("Who speaks in the second chapter?", 2),
        ("Quote a line from chapter one.", 1),
        ("In the 3rd chapter, who arrives?", 3),
        ("Sino ang dumating sa unang kabanata?", 1),
        ("Ano ang pinag-usapan sa ikalawang kabanata?", 2),
        ("Ano ang pinag-usapan sa pangalawang kabanata?", 2),
        ("Sino ang nasa pangatlong kabanata?", 3),
        ("Ano ang nasa ika-5 kabanata?", 5),
        ("Ano ang nasa ikasampung kabanata?", 10),
        ("Compare chapter 4 and chapter 9.", 4),
    ],
)
def test_a_named_chapter_is_found(question, chapter):
    assert chapter_named(question) == chapter


@pytest.mark.parametrize(
    "question",
    [
        "Who is Capitan Tiago?",
        "Sino si Sisa?",
        "What chapter does Elias first appear in?",
        "Ilang kabanata ang Noli Me Tángere?",
        "What happens in chapter 0?",
        "What happens in chapter 250?",
        "I was born in 1861, the first of June?",
    ],
)
def test_a_question_that_names_no_chapter_gives_none(question):
    assert chapter_named(question) is None
