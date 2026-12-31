"""Behaviors for the chat's quote check (plan 033, non-negotiable 1):
- a quote is kept only when it is word for word in a passage of Rizal's own
  text and in the answer; spaces and line breaks are forgiven, nothing else
- a quote from a translation or from the site's notes is refused: those are
  not his words
- words inside quotation marks in the answer must be a kept quote, or copied
  from the site's notes (a title); anything else in quotation marks is a
  sentence made up and shown as said, and is refused
- an em dash in Piso's own sentences becomes a comma; one inside a quote of
  Rizal's stays, because his words are not edited
- the labels the prompt gives its sources (S1, S2) are not for the reader: a
  bracket of them is taken out of the answer, and a label left standing in a
  sentence refuses the reply
"""

import uuid

from rizalai.talk.check import Source, check_answer

RIZAL = Source(
    id=uuid.uuid4(),
    text="Capitán Tiago pasaba entonces por el hombre más rumboso, y sabíase que su casa, como su país, "
    "no cerraba las puertas á nadie, como no fuese al comercio ó á toda idea nueva ó atrevida.",
    rizals_own=True,
    note=False,
)
POBLETE = Source(
    id=uuid.uuid4(),
    text="Si Capitang Tiago ay isang taong mapagbigay, at ang kaniyang bahay ay bukás sa lahat.",
    rizals_own=False,
    note=False,
)
NOTE = Source(
    id=uuid.uuid4(),
    text='Writings: Essays in La Solidaridad, among them "The Philippines a Century Hence" and '
    '"The Indolence of the Filipino".',
    rizals_own=False,
    note=True,
)
QUOTE = "su casa, como su país, no cerraba las puertas á nadie"


def test_a_verbatim_quote_of_rizals_own_text_is_kept():
    checked = check_answer(f"I wrote of him: «{QUOTE}». He welcomed all.", [(QUOTE, RIZAL)], [RIZAL, POBLETE])
    assert checked.errors == []
    assert checked.quotes == [(QUOTE, RIZAL.id)]
    assert QUOTE in checked.text


def test_spaces_and_line_breaks_are_forgiven_and_the_answer_is_made_to_match():
    loose = "su casa,  como su país,\nno cerraba las puertas á nadie"
    checked = check_answer(f"I wrote: «{loose}».", [(loose, RIZAL)], [RIZAL])
    assert checked.errors == []
    # The web looks for the quote letter for letter in both the answer and the passage.
    assert checked.quotes == [(QUOTE, RIZAL.id)]
    assert QUOTE in checked.text and QUOTE in RIZAL.text


def test_a_quote_that_is_not_word_for_word_is_refused():
    wrong = "su casa, como su patria, no cerraba las puertas á nadie"
    checked = check_answer(f"I wrote: «{wrong}».", [(wrong, RIZAL)], [RIZAL])
    assert checked.quotes == []
    assert any("not word for word" in e for e in checked.errors)


def test_case_and_accents_are_not_forgiven():
    for wrong in (QUOTE.upper(), QUOTE.replace("á", "a")):
        assert check_answer(f"«{wrong}»", [(wrong, RIZAL)], [RIZAL]).quotes == []


def test_a_quote_from_a_translation_or_a_note_is_refused():
    for source in (POBLETE, NOTE):
        words = source.text[10:60]
        checked = check_answer(f"I said: «{words}».", [(words, source)], [RIZAL, POBLETE, NOTE])
        assert checked.quotes == []
        assert any("not Rizal's own" in e for e in checked.errors)


def test_a_quote_that_is_not_in_the_answer_is_refused():
    checked = check_answer("I welcomed everyone.", [(QUOTE, RIZAL)], [RIZAL])
    assert checked.quotes == []
    assert any("not in the answer" in e for e in checked.errors)


def test_an_empty_quote_is_refused():
    assert check_answer("Yes.", [("  ", RIZAL)], [RIZAL]).errors


def test_words_in_quotation_marks_that_are_no_kept_quote_are_refused():
    for marks in ("«{}»", "“{}”", '"{}"'):
        said = marks.format("My country is the one great love of my life")
        checked = check_answer(f"As I once wrote, {said}.", [], [RIZAL])
        assert any("quotation marks" in e for e in checked.errors), marks


def test_part_of_a_kept_quote_in_quotation_marks_is_fine_and_so_is_a_short_name():
    text = (
        f'I wrote «{QUOTE}». Note the words «no cerraba las puertas á nadie», and my novel "Noli Me Tángere".'
    )
    assert check_answer(text, [(QUOTE, RIZAL)], [RIZAL]).errors == []


def test_a_title_copied_from_the_sites_notes_may_stand_in_quotation_marks():
    text = 'Among my essays was "The Philippines a Century Hence".'
    assert check_answer(text, [], [RIZAL, NOTE]).errors == []
    # The same words in quotation marks with no note behind them are refused.
    assert check_answer(text, [], [RIZAL]).errors


def test_a_translations_words_in_quotation_marks_are_refused():
    text = "Sinabi ko: «ang kaniyang bahay ay bukás sa lahat»."
    assert check_answer(text, [], [RIZAL, POBLETE]).errors


def test_an_em_dash_of_pisos_becomes_a_comma_and_one_of_rizals_stays():
    dashed = Source(
        id=uuid.uuid4(),
        text="\u2014¡Buenas noches, señores! \u2014dijo Capitán Tiago.",
        rizals_own=True,
        note=False,
    )
    quote = "\u2014¡Buenas noches, señores! \u2014dijo Capitán Tiago."
    checked = check_answer(
        f"He greeted them \u2014 warmly \u2014 and I wrote: «{quote}»", [(quote, dashed)], [dashed]
    )
    assert checked.errors == []
    assert checked.text == f"He greeted them, warmly, and I wrote: «{quote}»"


def test_a_bracket_of_source_labels_is_taken_out_of_the_answer():
    # Seen in the three runs of plan 033: two answers of 150 ended this way.
    said = "Ibarra wants to carry out his father's plans. (S1, S5, S6)"
    assert check_answer(said, [], [NOTE]).text == "Ibarra wants to carry out his father's plans."
    said = "I founded La Liga Filipina in Manila on July 3, 1892. [S1]"
    assert check_answer(said, [], [NOTE]).text == "I founded La Liga Filipina in Manila on July 3, 1892."
    said = "In the first chapter (S2 and S14), I describe the house [S3]. It stood by the river (S12)."
    checked = check_answer(said, [], [NOTE])
    assert checked.errors == []
    assert checked.text == "In the first chapter, I describe the house. It stood by the river."


def test_brackets_that_hold_no_label_are_left_alone():
    said = "I was born in Calamba (Laguna) in 1861 [the year is in the notes]."
    assert check_answer(said, [], [NOTE]).text == said


def test_a_label_left_standing_in_a_sentence_refuses_the_reply():
    checked = check_answer("As S3 says, the house stood by the river.", [], [NOTE])
    assert checked.errors == ["a source's label in the words of the answer"]


def test_a_quote_of_rizals_is_not_searched_for_labels():
    own = Source(id=uuid.uuid4(), text="Nota (S1) de la casa, como su país.", rizals_own=True, note=False)
    quote = "Nota (S1) de la casa, como su país"
    checked = check_answer(f"I wrote: «{quote}». (S2)", [(quote, own)], [own])
    assert checked.errors == []
    assert checked.text == f"I wrote: «{quote}»."
