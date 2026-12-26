"""Behaviors for casting (plan 015, decision 2): content/audio.yaml decides
which voice speaks each line, and nothing else does.

- a beat with a speaker is cast in that speaker's voice, one without in the
  narrator's; a speaker the file does not list fails and names the speaker
- a listen_tap takes the voice of the one beat of its lesson that contains
  its words as a whole-word run; with several such beats the one that leads
  into the exercise; with none it fails and names the exercise
- an override sets a line's take and voice; one that names no line fails
- every problem is reported at once, one per line
- the lines are the beats and then the listen_taps of each lesson, in
  content order; a line id shared by a beat and an exercise, or a "|" in a
  text, is refused
- the casting file is checked when it is loaded, and each mistake is named
- the real content casts with the real file, and each reference clip is the
  file its checksum says it is
"""

import copy
import dataclasses
import hashlib
from pathlib import Path

import pytest

from rizalai.audio.casting import (
    Casting,
    CastingError,
    CastLine,
    Line,
    Override,
    Voice,
    cast_lines,
    content_lines,
    load_casting,
)
from rizalai.content.loader import UnitContent, load_content
from rizalai.contracts.lesson import LessonContent
from tests.fixtures.lesson_example import LESSON_EXAMPLE

CONTENT_DIR = Path(__file__).resolve().parents[1] / "fixtures" / "content"
REAL_CONTENT_DIR = Path(__file__).resolve().parents[3].parent / "content"

SHA = "0abd47482ef6646d17c5febfe8b2190b81356617477e5597a254f8a4884959cd"


def beat(ref: str, text: str, speaker: str | None = None, after: str | None = None, lesson: str = "aralin"):
    return Line(lesson=lesson, ref=ref, kind="beat", speaker=speaker, text=text, exercise_after=after)


def tap(ref: str, text: str, lesson: str = "aralin"):
    return Line(lesson=lesson, ref=ref, kind="listen_tap", speaker=None, text=text)


def casting(**changes) -> Casting:
    base = Casting(
        engine="fake",
        narrator="babae",
        voices={"lalaki": Voice(), "babae": Voice()},
        speakers={"Ibarra": "lalaki", "Maria Clara": "babae"},
        lines={},
    )
    return dataclasses.replace(base, **changes)


def problems(lines: list[Line], cast: Casting) -> list[str]:
    with pytest.raises(CastingError) as caught:
        cast_lines(lines, cast)
    return str(caught.value).splitlines()


# Beats


def test_a_beat_takes_its_speakers_voice_and_narration_takes_the_narrators():
    lines = [
        beat("b1", "Pumasok sa sala si Kapitan Tiago."),
        beat("b2", "Salamat po.", speaker="Ibarra"),
        beat("b3", "Lagi mo ba akong naaalala?", speaker="Maria Clara"),
    ]
    cast = cast_lines(lines, casting())
    assert cast == [
        CastLine(line=lines[0], voice="babae", take=1),
        CastLine(line=lines[1], voice="lalaki", take=1),
        CastLine(line=lines[2], voice="babae", take=1),
    ]
    male_narrator = cast_lines(lines, casting(narrator="lalaki"))
    assert [c.voice for c in male_narrator] == ["lalaki", "lalaki", "babae"]


def test_a_speaker_the_file_does_not_list_fails_and_names_the_speaker_and_the_line():
    lines = [beat("b1", "Pumasok si Elias."), beat("b2", "Sandali!", speaker="Elias")]
    found = problems(lines, casting())
    assert len(found) == 1
    assert found[0].startswith("aralin/b2")
    assert "Elias" in found[0]


# Listen taps


def test_a_listen_tap_takes_the_voice_of_the_beat_it_is_cut_from():
    lines = [
        beat("b1", "Pumasok sa sala si Kapitan Tiago."),
        beat("b2", "Opo. Salamat po sa inyong papuri sa aking ama.", speaker="Ibarra"),
        tap("ex5", "Salamat po sa inyong papuri sa aking ama."),
    ]
    cast = cast_lines(lines, casting())
    assert [(c.line.ref, c.voice, c.take) for c in cast] == [
        ("b1", "babae", 1),
        ("b2", "lalaki", 1),
        ("ex5", "lalaki", 1),
    ]


def test_matching_ignores_letter_case_and_punctuation():
    lines = [
        beat(
            "b1", 'Hinawakan ni Ibarra ang tagapaglibing. "Wala kang kwentang tao!" Pagkatapos, lumayo siya.'
        ),
        beat("b2", "Hindi mo ba alam? Sa kulungan siya namatay.", speaker="Ibarra"),
        tap("ex1", "Wala kang kwentang tao!"),
        tap("ex2", "sa KULUNGAN siya, namatay"),
    ]
    cast = cast_lines(lines, casting())
    assert [c.voice for c in cast] == ["babae", "lalaki", "babae", "lalaki"]


def test_matching_is_by_whole_words_in_a_row():
    inside_a_word = [beat("b1", "Nagsalamat siya.", speaker="Ibarra"), tap("ex1", "salamat")]
    assert problems(inside_a_word, casting())[0].startswith("aralin/ex1")
    not_in_a_row = [beat("b1", "Salamat po sa inyo.", speaker="Ibarra"), tap("ex1", "Salamat sa inyo.")]
    assert problems(not_in_a_row, casting())[0].startswith("aralin/ex1")


def test_an_apostrophe_is_part_of_a_word():
    lines = [beat("b1", "Sinong kura 'yan?", speaker="Ibarra"), tap("ex1", "kura 'yan")]
    assert cast_lines(lines, casting())[1].voice == "lalaki"
    without = [beat("b1", "Sinong kura 'yan?", speaker="Ibarra"), tap("ex1", "kura yan")]
    assert problems(without, casting())[0].startswith("aralin/ex1")


def test_a_listen_tap_looks_only_at_the_beats_of_its_own_lesson():
    lines = [
        beat("b1", "Salamat po.", speaker="Ibarra", lesson="una"),
        beat("b1", "Tahimik ang gabi.", lesson="ikalawa"),
        tap("ex1", "Salamat po.", lesson="ikalawa"),
    ]
    found = problems(lines, casting())
    assert len(found) == 1
    assert found[0].startswith("ikalawa/ex1")


def test_a_listen_tap_no_beat_contains_fails_and_names_the_exercise():
    lines = [beat("b1", "Pumasok sa sala si Kapitan Tiago."), tap("ex3", "Umalis na siya.")]
    found = problems(lines, casting())
    assert len(found) == 1
    assert found[0].startswith("aralin/ex3")
    no_words = [beat("b1", "Pumasok sa sala si Kapitan Tiago."), tap("ex3", "...!")]
    assert problems(no_words, casting())[0].startswith("aralin/ex3")


def test_with_several_matching_beats_the_one_that_leads_into_the_exercise_decides():
    lines = [
        beat("b1", "Salamat po.", speaker="Ibarra", after="ex1"),
        beat("b2", "Salamat po, Ibarra.", speaker="Maria Clara", after="ex2"),
        tap("ex2", "Salamat po."),
    ]
    assert cast_lines(lines, casting())[2].voice == "babae"


def test_several_matching_beats_and_none_that_leads_into_the_exercise_is_an_error():
    lines = [
        beat("b1", "Salamat po.", speaker="Ibarra", after="ex1"),
        beat("b2", "Salamat po, Ibarra.", speaker="Maria Clara"),
        tap("ex2", "Salamat po."),
    ]
    found = problems(lines, casting())
    assert len(found) == 1
    assert found[0].startswith("aralin/ex2")
    assert "b1" in found[0] and "b2" in found[0]


def test_two_matching_beats_that_both_lead_into_the_exercise_is_an_error():
    lines = [
        beat("b1", "Salamat po.", speaker="Ibarra", after="ex2"),
        beat("b2", "Salamat po, Ibarra.", speaker="Maria Clara", after="ex2"),
        tap("ex2", "Salamat po."),
    ]
    assert problems(lines, casting())[0].startswith("aralin/ex2")


def test_two_lines_may_share_one_voice_take_and_text():
    """A listen_tap that repeats a whole beat is the same clip, and that is fine."""
    lines = [
        beat("b4", "Siya si Crisostomo Ibarra.", speaker="Ibarra"),
        tap("ex3", "Siya si Crisostomo Ibarra."),
    ]
    cast = cast_lines(lines, casting())
    assert [(c.voice, c.take, c.line.text) for c in cast] == [("lalaki", 1, "Siya si Crisostomo Ibarra.")] * 2


# Overrides


def test_an_override_sets_the_take_of_a_line():
    lines = [beat("b1", "Malapit sa lawa ang bayan."), beat("b2", "Sandali!", speaker="Ibarra")]
    cast = cast_lines(lines, casting(lines={"aralin/b2": Override(take=2)}))
    assert [(c.voice, c.take) for c in cast] == [("babae", 1), ("lalaki", 2)]


def test_an_override_sets_the_voice_of_a_line():
    lines = [beat("b1", "Malapit sa lawa ang bayan."), beat("b2", "Sandali!", speaker="Ibarra")]
    cast = cast_lines(lines, casting(lines={"aralin/b1": Override(voice="lalaki", take=3)}))
    assert [(c.voice, c.take) for c in cast] == [("lalaki", 3), ("lalaki", 1)]


def test_a_voice_override_on_a_listen_tap_skips_the_matching_rule():
    lines = [beat("b1", "Malapit sa lawa ang bayan."), tap("ex1", "Wala ito sa kuwento.")]
    cast = cast_lines(lines, casting(lines={"aralin/ex1": Override(voice="lalaki")}))
    assert [(c.line.ref, c.voice, c.take) for c in cast] == [("b1", "babae", 1), ("ex1", "lalaki", 1)]


def test_a_take_override_on_a_listen_tap_keeps_the_matching_rule():
    lines = [beat("b1", "Sandali! Kunin mo ang kutsilyo ko!", speaker="Ibarra"), tap("ex1", "Sandali!")]
    cast = cast_lines(lines, casting(lines={"aralin/ex1": Override(take=2)}))
    assert (cast[1].voice, cast[1].take) == ("lalaki", 2)


def test_a_listen_tap_follows_a_beat_that_was_given_another_voice():
    """The learner hears the exercise in the voice that just spoke the line."""
    lines = [beat("b1", "Malapit sa lawa ang bayan."), tap("ex1", "Malapit sa lawa.")]
    cast = cast_lines(lines, casting(lines={"aralin/b1": Override(voice="lalaki", take=2)}))
    assert [(c.voice, c.take) for c in cast] == [("lalaki", 2), ("lalaki", 1)]


def test_a_voice_override_does_not_excuse_a_speaker_the_file_does_not_list():
    """The speakers table is the whole cast: a new speaker is added there, not worked around."""
    lines = [beat("b1", "Sandali!", speaker="Elias")]
    found = problems(lines, casting(lines={"aralin/b1": Override(voice="lalaki")}))
    assert found[0].startswith("aralin/b1") and "Elias" in found[0]


def test_an_override_that_names_no_line_fails_and_names_itself():
    lines = [beat("b1", "Malapit sa lawa ang bayan.", lesson="noli-the-town")]
    stale = casting(lines={"noli-the-town/b9": Override(take=2), "noli-the-twon/b1": Override(take=2)})
    found = problems(lines, stale)
    assert sorted(p.split(":")[0] for p in found) == ["noli-the-town/b9", "noli-the-twon/b1"]


def test_an_override_cannot_name_an_exercise_that_is_not_a_listen_tap():
    """Only beats and listen_taps are lines; content_lines never lists another exercise."""
    lines = [beat("b1", "Malapit sa lawa ang bayan.", after="ex1")]
    found = problems(lines, casting(lines={"aralin/ex1": Override(take=2)}))
    assert found[0].startswith("aralin/ex1")


def test_every_problem_is_reported_at_once_one_per_line():
    lines = [
        beat("b1", "Sandali!", speaker="Elias"),
        beat("b2", "Malapit sa lawa ang bayan."),
        tap("ex1", "Wala ito sa kuwento."),
    ]
    found = problems(lines, casting(lines={"aralin/b7": Override(take=2)}))
    assert sorted(p.split(":")[0] for p in found) == ["aralin/b1", "aralin/b7", "aralin/ex1"]


# The lines of the content


def _units(lesson: dict) -> list[UnitContent]:
    return [UnitContent(slug="u", title="U", order_index=1, lessons=[LessonContent.model_validate(lesson)])]


def test_content_lines_are_the_beats_then_the_listen_taps_of_each_lesson():
    lines = content_lines(load_content(CONTENT_DIR))
    assert lines == [
        Line("scaffold-placeholder", "b1", "beat", None, "May hapunan sa bahay ni Kapitan Tiago."),
        Line("scaffold-placeholder", "b2", "beat", "Tiya Isabel", "Marami ang bisita ngayong gabi.", "ex1"),
        Line("scaffold-placeholder", "b3", "beat", None, "Dumating ang isang binata."),
        Line("scaffold-placeholder", "b4", "beat", "Kapitan Tiago", "Siya si Crisostomo Ibarra."),
        Line("scaffold-placeholder", "ex3", "listen_tap", None, "Siya si Crisostomo Ibarra."),
    ]


def test_content_lines_follow_the_order_of_the_content():
    units = load_content(REAL_CONTENT_DIR)
    lines = content_lines(units)
    lessons = [lesson for unit in units for lesson in unit.lessons]
    expected = []
    for lesson in lessons:
        expected += [(lesson.slug, b.line_id, "beat") for b in lesson.vignette]
        expected += [(lesson.slug, e.key, "listen_tap") for e in lesson.exercises if e.type == "listen_tap"]
    assert [(line.lesson, line.ref, line.kind) for line in lines] == expected
    assert len(lines) > 0


def test_a_line_id_used_by_a_beat_and_an_exercise_in_one_lesson_is_refused():
    lesson = copy.deepcopy(LESSON_EXAMPLE)
    lesson["vignette"][2]["line_id"] = "ex4"  # ex4 is a comprehension_mc: any exercise key counts
    with pytest.raises(CastingError) as caught:
        content_lines(_units(lesson))
    assert str(caught.value).startswith("scaffold-placeholder/ex4")


def test_a_pipe_in_a_line_is_refused():
    """Keys and seeds are hashed from strings joined with "|"."""
    lesson = copy.deepcopy(LESSON_EXAMPLE)
    lesson["vignette"][0]["tl"] = "May hapunan | sa bahay."
    lesson["exercises"][2]["transcript_tl"] = "Siya si Crisostomo|Ibarra."
    with pytest.raises(CastingError) as caught:
        content_lines(_units(lesson))
    found = str(caught.value).splitlines()
    assert [p.split(":")[0] for p in found] == ["scaffold-placeholder/b1", "scaffold-placeholder/ex3"]


# The casting file


def _write(tmp_path: Path, text: str) -> Path:
    (tmp_path / "audio.yaml").write_text(text, encoding="utf-8")
    return tmp_path


VALID = """
engine: fake
narrator: babae
voices:
  lalaki: {}
  babae: {}
speakers:
  Ibarra: lalaki
lines:
  aralin/b2: {take: 2}
  aralin/ex1: {voice: lalaki, take: 3}
"""


def test_the_fixture_casting_file_loads():
    assert load_casting(CONTENT_DIR) == Casting(
        engine="fake",
        narrator="babae",
        voices={"lalaki": Voice(), "babae": Voice()},
        speakers={"Tiya Isabel": "babae", "Kapitan Tiago": "lalaki"},
        lines={},
    )


def test_overrides_load_with_their_take_and_voice(tmp_path: Path):
    loaded = load_casting(_write(tmp_path, VALID))
    assert loaded.speakers == {"Ibarra": "lalaki"}
    assert loaded.lines == {
        "aralin/b2": Override(take=2),
        "aralin/ex1": Override(take=3, voice="lalaki"),
    }


def test_a_voxcpm_voice_keeps_its_clip_path_and_checksum(tmp_path: Path):
    text = f"""
engine: voxcpm
narrator: babae
voices:
  babae: {{clip: voices/babae.wav, sha256: "{SHA}"}}
"""
    loaded = load_casting(_write(tmp_path, text))
    assert loaded.engine == "voxcpm"
    assert loaded.voices == {"babae": Voice(clip="voices/babae.wav", sha256=SHA)}


@pytest.mark.parametrize("tail", ["", "speakers:\nlines:\n", "speakers: {}\nlines: {}\n"])
def test_speakers_and_lines_may_be_absent_or_empty(tmp_path: Path, tail: str):
    loaded = load_casting(_write(tmp_path, "engine: fake\nnarrator: isa\nvoices:\n  isa:\n" + tail))
    assert loaded == Casting(engine="fake", narrator="isa", voices={"isa": Voice()}, speakers={}, lines={})


def test_a_missing_casting_file_is_an_error_that_names_it(tmp_path: Path):
    with pytest.raises(CastingError) as caught:
        load_casting(tmp_path)
    assert str(caught.value) == f"no casting file at {tmp_path / 'audio.yaml'}"


VOXCPM = f"""
engine: voxcpm
narrator: babae
voices:
  babae: {{clip: voices/babae.wav, sha256: "{SHA}"}}
"""

BAD_FILES = {
    "not a mapping": ("- engine: fake\n", ["audio.yaml"]),
    "not yaml": ("engine: [fake\n", ["audio.yaml"]),
    "unknown top-level key": (VALID + "speaker:\n  Ibarra: lalaki\n", ["'speaker'"]),
    "unknown override key": (VALID.replace("{take: 2}", "{takes: 2}"), ["aralin/b2", "'takes'"]),
    "unknown voice key": (VALID.replace("lalaki: {}", "lalaki: {clips: a.wav}"), ["lalaki", "'clips'"]),
    "no engine": (VALID.replace("engine: fake\n", ""), ["engine"]),
    "empty engine": (VALID.replace("engine: fake", 'engine: ""'), ["engine"]),
    "engine is not a word": (VALID.replace("engine: fake", "engine: [fake]"), ["engine"]),
    "no voices": ("engine: fake\nnarrator: babae\n", ["voices: define at least one"]),
    "voice name in capitals": (VALID.replace("lalaki: {}", "Lalaki: {}"), ["'Lalaki'"]),
    "voice name with a space": (VALID.replace("babae: {}", "ba bae: {}"), ["'ba bae'"]),
    "no narrator": (VALID.replace("narrator: babae\n", ""), ["narrator"]),
    "narrator is not a voice": (VALID.replace("narrator: babae", "narrator: bata"), ["narrator", "'bata'"]),
    "speaker voice is not a voice": (
        VALID.replace("Ibarra: lalaki", "Ibarra: lalake"),
        ["Ibarra", "'lalake'"],
    ),
    "override voice is not a voice": (
        VALID.replace("voice: lalaki", "voice: bata"),
        ["aralin/ex1", "'bata'"],
    ),
    "take of zero": (VALID.replace("take: 2", "take: 0"), ["aralin/b2", "take"]),
    "negative take": (VALID.replace("take: 2", "take: -1"), ["aralin/b2", "take"]),
    "take is a boolean": (VALID.replace("take: 2", "take: true"), ["aralin/b2", "take"]),
    "take is text": (VALID.replace("take: 2", 'take: "2"'), ["aralin/b2", "take"]),
    "take is a fraction": (VALID.replace("take: 2", "take: 2.0"), ["aralin/b2", "take"]),
    "override is not a mapping": (VALID.replace("{take: 2}", "2"), ["aralin/b2"]),
    "voxcpm voice without a clip": (VOXCPM.replace("clip: voices/babae.wav, ", ""), ["babae", "clip"]),
    "voxcpm voice without a checksum": (VOXCPM.replace(f', sha256: "{SHA}"', ""), ["babae", "sha256"]),
    "checksum in capitals": (VOXCPM.replace(SHA, SHA.upper()), ["babae", "sha256"]),
    "checksum too short": (VOXCPM.replace(SHA, SHA[:63]), ["babae", "sha256"]),
    "checksum on a fake voice is still checked": (
        VALID.replace("lalaki: {}", "lalaki: {sha256: abc}"),
        ["lalaki", "sha256"],
    ),
    "clip is not a path": (VALID.replace("lalaki: {}", "lalaki: {clip: 3}"), ["lalaki", "clip"]),
    "voice is not a mapping": (
        VALID.replace("lalaki: {}", "lalaki: voices/lalaki.wav"),
        ["'lalaki'", "mapping"],
    ),
    "speakers is a list": (VALID.replace("speakers:\n  Ibarra: lalaki", "speakers: [Ibarra]"), ["speakers"]),
    "voice name YAML reads as a boolean": (VALID.replace("babae: {}", "yes: {}"), ["voice True", "quotes"]),
    "speaker YAML reads as a number": (
        VALID.replace("Ibarra: lalaki", "12: lalaki"),
        ["speaker 12", "quotes"],
    ),
    "line key YAML reads as a boolean": (VALID.replace("aralin/b2:", "no:"), ["line False", "quotes"]),
}


@pytest.mark.parametrize("case", BAD_FILES)
def test_a_mistake_in_the_casting_file_is_an_error_that_names_it(tmp_path: Path, case: str):
    text, named = BAD_FILES[case]
    with pytest.raises(CastingError) as caught:
        load_casting(_write(tmp_path, text))
    message = str(caught.value)
    assert [part for part in named if part not in message] == [], message


def test_a_casting_file_that_is_not_text_is_an_error_that_names_it(tmp_path: Path):
    (tmp_path / "audio.yaml").write_bytes(b"engine: \xff\xfe\n")
    with pytest.raises(CastingError) as caught:
        load_casting(tmp_path)
    assert str(tmp_path / "audio.yaml") in str(caught.value)


def test_every_mistake_in_the_casting_file_is_reported_at_once(tmp_path: Path):
    text = VALID.replace("narrator: babae", "narrator: bata").replace("take: 2", "take: 0")
    with pytest.raises(CastingError) as caught:
        load_casting(_write(tmp_path, text))
    message = str(caught.value)
    assert "'bata'" in message and "aralin/b2" in message


# The fixture content and the real content


def test_the_fixture_content_casts_with_its_casting_file():
    cast = cast_lines(content_lines(load_content(CONTENT_DIR)), load_casting(CONTENT_DIR))
    assert [(c.line.ref, c.voice, c.take) for c in cast] == [
        ("b1", "babae", 1),
        ("b2", "babae", 1),
        ("b3", "babae", 1),
        ("b4", "lalaki", 1),
        ("ex3", "lalaki", 1),  # the whole of b4, so the same clip
    ]


def test_the_real_content_casts_with_the_real_casting_file():
    units = load_content(REAL_CONTENT_DIR)
    lessons = [lesson for unit in units for lesson in unit.lessons]
    beats = sum(len(lesson.vignette) for lesson in lessons)
    listen_taps = sum(1 for lesson in lessons for e in lesson.exercises if e.type == "listen_tap")
    casting_file = load_casting(REAL_CONTENT_DIR)

    cast = cast_lines(content_lines(units), casting_file)

    # Plan 015, behavior 5: the 70 lines that were rendered and heard.
    assert (beats, listen_taps) == (56, 14)
    assert len(cast) == beats + listen_taps
    assert casting_file.engine == "voxcpm"
    # The narrator has a voice of its own, so narration never sounds like a character.
    assert casting_file.narrator == "tagapagsalaysay"
    assert {c.voice for c in cast} == {"lalaki", "babae", "tagapagsalaysay"}
    assert all(
        (c.voice == casting_file.narrator) == (c.line.speaker is None) for c in cast if c.line.kind == "beat"
    )
    by_key = {f"{c.line.lesson}/{c.line.ref}": c for c in cast}
    assert len(by_key) == len(cast)
    # Two narration lines failed the cut-off check on their first take.
    assert {key: c.take for key, c in by_key.items() if c.take != 1} == {
        "noli-the-town/ex7": 7,
        "noli-fishing/b5": 2,
    }
    # Ibarra's shout is quoted inside narration, so the exercise keeps the narrator.
    assert by_key["noli-signs-of-storm/ex8"].voice == casting_file.narrator


def test_each_reference_clip_is_the_file_its_checksum_names():
    casting_file = load_casting(REAL_CONTENT_DIR)
    assert casting_file.voices
    for name, voice in casting_file.voices.items():
        assert voice.clip is not None and voice.sha256 is not None, name
        clip = REAL_CONTENT_DIR / voice.clip
        assert clip.is_file(), f"{name}: no reference clip at {clip}"
        assert hashlib.sha256(clip.read_bytes()).hexdigest() == voice.sha256, name
