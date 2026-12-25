"""Behavior (plan 015, behavior 7): every line of the real content has its
clip committed under content/audio, so a line that is reworded or recast
cannot ship silent. Nothing else lives in that folder, and every clip is an
MP3 that says it is AI-generated speech."""

from pathlib import Path

from rizalai.audio.casting import cast_lines, content_lines, load_casting
from rizalai.audio.encode import LABEL
from rizalai.audio.engines import voice_engines
from rizalai.audio.render import key_for
from rizalai.content.loader import load_content

CONTENT_DIR = Path(__file__).resolve().parents[3].parent / "content"
CLIPS_DIR = CONTENT_DIR / "audio"


def cast_keys() -> dict[str, str]:
    """The clip each line needs, by key, with the line that needs it."""
    casting = load_casting(CONTENT_DIR)
    engines = voice_engines(casting, CONTENT_DIR)
    cast = cast_lines(content_lines(load_content(CONTENT_DIR)), casting)
    return {key_for(engines[c.voice], c.line.text, c.take): f"{c.line.lesson}/{c.line.ref}" for c in cast}


def test_every_cast_line_has_a_committed_clip():
    missing = [f"{line} ({key})" for key, line in cast_keys().items() if not (CLIPS_DIR / key).is_file()]
    assert not missing, (
        "render these with `rizalai render-audio`, listen to them and commit them: " + ", ".join(missing)
    )


def test_no_clip_is_left_that_no_line_uses():
    stray = sorted(path.name for path in CLIPS_DIR.glob("*") if path.name not in cast_keys())
    assert not stray, f"remove from content/audio: {', '.join(stray)}"


def test_every_committed_clip_is_a_labeled_mp3():
    clips = sorted(CLIPS_DIR.glob("*.mp3"))
    assert clips, "content/audio holds no clip"
    for clip in clips:
        head = clip.read_bytes()[:400]
        assert head.startswith(b"ID3"), clip.name
        assert LABEL.encode() in head, clip.name
