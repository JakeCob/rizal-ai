"""Behaviors for rendering the cast into a folder (plan 015, decisions 5 and 6):

- every cast line of the real content has a key the audio route can serve,
  and two lines share a key only when they share a voice, a take and a text
- each missing clip is written under its key, in the voice and the take it
  was cast with; a clip that is already in the folder is skipped, and
  neither rendered again nor touched
- a line its engine refuses is reported with the reason and the rest are
  rendered; any other error stops the run
- the local store writes a clip whole or not at all: when the write or the
  rename fails, nothing new is under the final name and no temporary file
  is left behind
- the local store makes its folder when a clip is put, never before: a
  store that was only made or only asked leaves no folder behind
"""

import errno
import os
import re
from dataclasses import dataclass, field
from pathlib import Path

import pytest

from rizalai.audio.casting import CastLine, Line, cast_lines, content_lines, load_casting
from rizalai.audio.encode import EncodeError
from rizalai.audio.engines import (
    CutOffError,
    FakeTTS,
    ReferenceClipError,
    TextRefusedError,
    TTSError,
    voice_engines,
)
from rizalai.audio.render import RenderReport, key_for, render_cast
from rizalai.audio.store import LocalAudioStore
from rizalai.content.loader import load_content

CONTENT_DIR = Path(__file__).resolve().parents[1] / "fixtures" / "content"
REAL_CONTENT_DIR = Path(__file__).resolve().parents[3].parent / "content"

BABAE, LALAKI = FakeTTS(voice="babae"), FakeTTS(voice="lalaki")
ENGINES = {"babae": BABAE, "lalaki": LALAKI}


def cast(ref: str, text: str, voice: str = "babae", take: int = 1) -> CastLine:
    line = Line(lesson="aralin", ref=ref, kind="beat", speaker=None, text=text)
    return CastLine(line=line, voice=voice, take=take)


@dataclass
class Recording(FakeTTS):
    """A fake voice that notes what it is asked to say, and refuses the texts it is told to."""

    refuse: dict[str, BaseException] = field(default_factory=dict)
    spoken: list[tuple[str, int]] = field(default_factory=list)

    def synthesize(self, text: str, take: int = 1) -> bytes:
        self.spoken.append((text, take))
        if text in self.refuse:
            raise self.refuse[text]
        return super().synthesize(text, take)


def clips(folder: Path) -> dict[str, bytes]:
    return {path.name: path.read_bytes() for path in folder.iterdir()}


# Keys of the cast


def test_two_lines_of_the_real_content_share_a_key_only_when_they_share_voice_take_and_text():
    casting = load_casting(REAL_CONTENT_DIR)
    lines = cast_lines(content_lines(load_content(REAL_CONTENT_DIR)), casting)
    engines = voice_engines(casting, REAL_CONTENT_DIR)

    keys = [key_for(engines[line.voice], line.line.text, line.take) for line in lines]

    assert len(set(keys)) == len({(line.voice, line.take, line.line.text) for line in lines})
    # Plan 015, behavior 5: all 70 keys differ, so no two lines share a clip today.
    assert len(keys) == 70 and len(set(keys)) == 70
    # The shape the audio route serves: 16 hex characters and the extension.
    assert all(re.fullmatch(r"[a-f0-9]{16}\.mp3", key) for key in keys)


# Rendering


def test_each_missing_clip_is_written_under_its_key_in_its_voice_and_take(tmp_path: Path):
    lines = [cast("b1", "Isa."), cast("b2", "Dalawa.", voice="lalaki"), cast("b3", "Tatlo.", take=2)]
    folder = tmp_path / "audio"  # not there yet

    report = render_cast(lines, ENGINES, folder)

    assert (report.rendered, report.skipped, report.failed) == (3, 0, [])
    assert clips(folder) == {
        key_for(BABAE, "Isa."): BABAE.synthesize("Isa."),
        key_for(LALAKI, "Dalawa."): LALAKI.synthesize("Dalawa."),
        key_for(BABAE, "Tatlo.", 2): BABAE.synthesize("Tatlo.", take=2),
    }


def test_a_clip_that_is_already_there_is_skipped_and_not_touched(tmp_path: Path):
    engine = Recording(voice="babae")
    lines = [cast("b1", "Isa."), cast("b2", "Dalawa.")]
    heard = tmp_path / key_for(engine, "Isa.")
    heard.write_bytes(b"the clip the owner heard")

    report = render_cast(lines, {"babae": engine}, tmp_path)

    assert (report.rendered, report.skipped, report.failed) == (1, 1, [])
    assert heard.read_bytes() == b"the clip the owner heard"
    assert engine.spoken == [("Dalawa.", 1)]

    again = render_cast(lines, {"babae": engine}, tmp_path)

    assert (again.rendered, again.skipped, again.failed) == (0, 2, [])
    assert engine.spoken == [("Dalawa.", 1)]


def test_another_take_of_a_clip_that_is_there_is_still_rendered(tmp_path: Path):
    engine = Recording(voice="babae")
    render_cast([cast("b1", "Isa.")], {"babae": engine}, tmp_path)

    report = render_cast([cast("b1", "Isa.", take=2)], {"babae": engine}, tmp_path)

    assert (report.rendered, report.skipped) == (1, 0)
    assert engine.spoken == [("Isa.", 1), ("Isa.", 2)]
    assert len(clips(tmp_path)) == 2


def test_two_lines_with_one_key_are_rendered_once(tmp_path: Path):
    # A listen_tap that is a whole beat shares the beat's voice, take and text, and so its clip.
    engine = Recording(voice="lalaki")
    lines = [
        cast("b4", "Siya si Crisostomo Ibarra.", voice="lalaki"),
        cast("ex3", "Siya si Crisostomo Ibarra.", voice="lalaki"),
    ]

    report = render_cast(lines, {"lalaki": engine}, tmp_path)

    assert (report.rendered, report.skipped, report.failed) == (1, 1, [])
    assert engine.spoken == [("Siya si Crisostomo Ibarra.", 1)]


@pytest.mark.parametrize("error", [CutOffError, TextRefusedError, ReferenceClipError, EncodeError, TTSError])
def test_a_line_its_engine_refuses_is_reported_and_the_rest_are_rendered(
    tmp_path: Path, error: type[TTSError]
):
    engine = Recording(voice="babae", refuse={"Dalawa.": error("add `take: 2` for this line")})
    lines = [cast("b1", "Isa."), cast("b2", "Dalawa."), cast("b3", "Tatlo.")]

    report = render_cast(lines, {"babae": engine}, tmp_path)

    assert (report.rendered, report.skipped) == (2, 0)
    assert report.failed == [(lines[1], "add `take: 2` for this line")]
    assert sorted(clips(tmp_path)) == sorted([key_for(engine, "Isa."), key_for(engine, "Tatlo.")])
    assert [text for text, _ in engine.spoken] == ["Isa.", "Dalawa.", "Tatlo."]


def test_any_other_error_stops_the_run(tmp_path: Path):
    engine = Recording(voice="babae", refuse={"Dalawa.": FileNotFoundError("ffmpeg")})
    lines = [cast("b1", "Isa."), cast("b2", "Dalawa."), cast("b3", "Tatlo.")]

    with pytest.raises(FileNotFoundError, match="ffmpeg"):
        render_cast(lines, {"babae": engine}, tmp_path)

    assert list(clips(tmp_path)) == [key_for(engine, "Isa.")]
    assert [text for text, _ in engine.spoken] == ["Isa.", "Dalawa."]


def test_the_fixture_content_renders_with_its_casting_file(tmp_path: Path):
    casting = load_casting(CONTENT_DIR)
    lines = cast_lines(content_lines(load_content(CONTENT_DIR)), casting)
    engines = voice_engines(casting, CONTENT_DIR)
    keys = {key_for(engines[line.voice], line.line.text, line.take) for line in lines}

    report = render_cast(lines, engines, tmp_path)

    assert report.failed == []
    assert report.rendered == len(keys)
    assert report.rendered + report.skipped == len(lines)
    assert set(clips(tmp_path)) == keys


def test_a_report_starts_with_no_failures():
    assert RenderReport(rendered=2, skipped=1).failed == []


def test_a_render_that_is_interrupted_leaves_no_half_clip(tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
    def interrupted(src: object, dst: object) -> None:
        raise KeyboardInterrupt

    monkeypatch.setattr(os, "replace", interrupted)

    with pytest.raises(KeyboardInterrupt):
        render_cast([cast("b1", "Isa.")], ENGINES, tmp_path)

    assert clips(tmp_path) == {}


# The local store's write


def half_then_fail(path: Path, data: bytes) -> int:
    """Stands in for Path.write_bytes on a full disk: half the bytes arrive, then the write fails."""
    with open(path, "wb") as handle:
        handle.write(data[: len(data) // 2])
    raise OSError(errno.ENOSPC, "No space left on device")


def test_a_clip_is_written_whole_beside_its_final_name_and_then_renamed(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
):
    store = LocalAudioStore(tmp_path, "")
    final = tmp_path / "abc.mp3"
    renames: list[tuple[Path, Path, bytes, bool]] = []
    rename = os.replace

    def watching(src: str, dst: str) -> None:
        renames.append((Path(src), Path(dst), Path(src).read_bytes(), final.exists()))
        rename(src, dst)

    monkeypatch.setattr(os, "replace", watching)

    store.put("abc.mp3", b"ID3 a whole clip", "audio/mpeg")

    [(partial, target, written, final_was_there)] = renames
    assert partial.parent == tmp_path and partial != final and target == final
    # The clip is complete before anything carries its final name.
    assert written == b"ID3 a whole clip" and final_was_there is False
    assert clips(tmp_path) == {"abc.mp3": b"ID3 a whole clip"}
    # Should a crash ever leave the temporary file behind, its name cannot pass for a clip's.
    assert not partial.name.endswith((".mp3", ".wav"))


@pytest.mark.parametrize("error", [OSError("the rename failed"), KeyboardInterrupt()])
def test_a_rename_that_fails_leaves_no_clip_and_no_temporary_file(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch, error: BaseException
):
    store = LocalAudioStore(tmp_path, "")

    def failing(src: object, dst: object) -> None:
        raise error

    monkeypatch.setattr(os, "replace", failing)

    with pytest.raises(type(error)):
        store.put("abc.mp3", b"ID3 a whole clip", "audio/mpeg")

    assert clips(tmp_path) == {}
    assert store.exists("abc.mp3") is False


def test_a_write_that_fails_leaves_no_clip_and_no_temporary_file(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
):
    store = LocalAudioStore(tmp_path, "")

    with monkeypatch.context() as patched:
        patched.setattr(Path, "write_bytes", half_then_fail)
        with pytest.raises(OSError, match="No space left"):
            store.put("abc.mp3", b"ID3 a whole clip", "audio/mpeg")

    assert clips(tmp_path) == {}


def test_a_failed_write_over_a_clip_leaves_the_old_clip_whole(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
):
    store = LocalAudioStore(tmp_path, "")
    store.put("abc.mp3", b"ID3 the clip that was there", "audio/mpeg")

    with monkeypatch.context() as patched:
        patched.setattr(Path, "write_bytes", half_then_fail)
        with pytest.raises(OSError, match="No space left"):
            store.put("abc.mp3", b"ID3 another clip", "audio/mpeg")

    assert clips(tmp_path) == {"abc.mp3": b"ID3 the clip that was there"}


def test_a_clip_written_again_replaces_the_one_that_was_there(tmp_path: Path):
    store = LocalAudioStore(tmp_path, "")
    store.put("abc.mp3", b"ID3 the clip that was there", "audio/mpeg")
    store.put("abc.mp3", b"ID3 another clip", "audio/mpeg")
    assert clips(tmp_path) == {"abc.mp3": b"ID3 another clip"}
    assert store.get("abc.mp3") == (b"ID3 another clip", "audio/mpeg")


def test_a_local_store_makes_its_folder_only_when_a_clip_is_put(tmp_path: Path):
    folder = tmp_path / "not" / "there"

    store = LocalAudioStore(folder, "/audio")

    # Made, asked and read: still no folder. A dry run and a refused run go no further than this.
    assert store.directory == folder
    assert store.exists("abc.mp3") is False
    assert store.get("abc.mp3") is None
    assert store.url("abc.mp3") == "/audio/abc.mp3"
    assert not folder.exists() and not folder.parent.exists()

    store.put("abc.mp3", b"ID3 a clip", "audio/mpeg")

    assert clips(folder) == {"abc.mp3": b"ID3 a clip"}
