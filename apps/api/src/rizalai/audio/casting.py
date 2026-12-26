"""Who speaks each line (plan 015, decision 2).

content/audio.yaml names the engine, the narrator's voice, the voices with
their reference clips, a voice for each speaker, and overrides for single
lines. It sits outside the lesson contract on purpose: a voice field on a
beat would be a contract change and a new version of every lesson that set
it.

Nothing here imports the engines or the seed, so the seed can use these
types without loading either.
"""

import re
from dataclasses import dataclass
from pathlib import Path
from typing import Any, Literal

import yaml

from rizalai.content.loader import UnitContent
from rizalai.contracts.lesson import ListenTap

CASTING_FILE = "audio.yaml"
VOICE_NAME = re.compile(r"[a-z0-9-]+")
SHA256 = re.compile(r"[0-9a-f]{64}")
TOP_KEYS = ("engine", "narrator", "voices", "speakers", "lines")
VOICE_KEYS = ("clip", "sha256")
OVERRIDE_KEYS = ("take", "voice")


class CastingError(ValueError):
    """The casting file, or the content it casts, has a mistake. The message
    names each one, one per line."""


@dataclass(frozen=True)
class Voice:
    clip: str | None = None  # path relative to the content dir, as written in the file
    sha256: str | None = None


@dataclass(frozen=True)
class Override:
    take: int = 1
    voice: str | None = None


@dataclass(frozen=True)
class Casting:
    engine: str
    narrator: str
    voices: dict[str, Voice]
    speakers: dict[str, str]
    lines: dict[str, Override]  # key "<lesson slug>/<line id or exercise key>"


@dataclass(frozen=True)
class Line:
    lesson: str  # lesson slug
    ref: str  # beat line_id, or listen_tap exercise key
    kind: Literal["beat", "listen_tap"]
    speaker: str | None
    text: str
    exercise_after: str | None = None  # beats only


@dataclass(frozen=True)
class CastLine:
    line: Line
    voice: str  # a key of Casting.voices
    take: int


NO_OVERRIDE = Override()


# The casting file


def _section(raw: dict[Any, Any], name: str, problems: list[str]) -> dict[Any, Any]:
    """A top-level mapping of the file. Absent or empty is fine."""
    value = raw.get(name)
    if value is None:
        return {}
    if not isinstance(value, dict):
        problems.append(f"{name}: must be a mapping")
        return {}
    return value


def _unknown_keys(where: str, found: dict[Any, Any], allowed: tuple[str, ...]) -> list[str]:
    """A misspelled key (takes for take) must not pass as a line left alone."""
    return [
        f"{where}: unknown key {key!r} (allowed: {', '.join(allowed)})" for key in found if key not in allowed
    ]


def _is_name(where: str, key: object, problems: list[str]) -> bool:
    """YAML reads an unquoted yes, no or 12 as something other than text."""
    if isinstance(key, str):
        return True
    problems.append(f"{where} {key!r}: put the name in quotes, YAML did not read it as text")
    return False


def _one_of(voices: dict[str, Voice]) -> str:
    return f"must be one of the voices ({', '.join(sorted(voices)) or 'none'})"


def _read_voices(section: dict[Any, Any], needs_clip: bool, problems: list[str]) -> dict[str, Voice]:
    voices: dict[str, Voice] = {}
    for name, entry in section.items():
        if not _is_name("voice", name, problems):
            continue
        where = f"voice {name!r}"
        if not VOICE_NAME.fullmatch(name):
            problems.append(f"{where}: a voice name is lowercase letters, digits and hyphens only")
            continue
        entry = {} if entry is None else entry
        if not isinstance(entry, dict):
            problems.append(f"{where}: must be a mapping with clip and sha256")
            continue
        problems += _unknown_keys(where, entry, VOICE_KEYS)
        clip, sha256 = entry.get("clip"), entry.get("sha256")
        # A reference clip is optional unless the engine needs one, but never malformed.
        if (clip is not None or needs_clip) and not (isinstance(clip, str) and clip.strip()):
            problems.append(
                f"{where}: clip must be the path of its reference clip, from the content directory"
            )
        if (sha256 is not None or needs_clip) and not (isinstance(sha256, str) and SHA256.fullmatch(sha256)):
            problems.append(f"{where}: sha256 must be the checksum of its clip, 64 lowercase hex characters")
        voices[name] = Voice(clip=clip, sha256=sha256)
    if not voices:
        problems.append("voices: define at least one voice")
    return voices


def _read_overrides(
    section: dict[Any, Any], voices: dict[str, Voice], problems: list[str]
) -> dict[str, Override]:
    overrides: dict[str, Override] = {}
    for key, entry in section.items():
        if not _is_name("line", key, problems):
            continue
        if not isinstance(entry, dict):
            problems.append(f"{key}: an override is a mapping, for example {{take: 2}}")
            continue
        problems += _unknown_keys(key, entry, OVERRIDE_KEYS)
        take = entry.get("take", 1)
        # A boolean is an int to Python, and YAML reads yes and on as booleans.
        if isinstance(take, bool) or not isinstance(take, int) or take < 1:
            problems.append(f"{key}: take must be a whole number, 1 or more, not {take!r}")
            take = 1
        voice = entry.get("voice")
        if voice is not None and (not isinstance(voice, str) or voice not in voices):
            problems.append(f"{key}: voice {_one_of(voices)}, not {voice!r}")
            voice = None
        overrides[key] = Override(take=take, voice=voice)
    return overrides


def load_casting(content_dir: Path) -> Casting:
    """Read and check <content_dir>/audio.yaml. Every mistake is reported at
    once and named, so a typo cannot quietly change who speaks a line."""
    path = content_dir / CASTING_FILE
    if not path.is_file():
        raise CastingError(f"no casting file at {path}")
    try:
        with path.open("r", encoding="utf-8") as fh:
            raw = yaml.safe_load(fh)
    except (OSError, UnicodeDecodeError, yaml.YAMLError) as err:
        raise CastingError(f"cannot read {path}: {' '.join(str(err).split())}") from None
    if not isinstance(raw, dict):
        raise CastingError(f"{path} must be a mapping with engine, narrator and voices")

    problems = _unknown_keys("top level", raw, TOP_KEYS)
    engine = raw.get("engine")
    if not isinstance(engine, str) or not engine.strip():
        problems.append("engine: name the engine that renders the lines, for example voxcpm")
        engine = ""
    voices = _read_voices(_section(raw, "voices", problems), engine == "voxcpm", problems)
    narrator = raw.get("narrator")
    if not isinstance(narrator, str) or narrator not in voices:
        problems.append(f"narrator: {_one_of(voices)}, not {narrator!r}")
        narrator = ""
    speakers: dict[str, str] = {}
    for speaker, voice in _section(raw, "speakers", problems).items():
        if not _is_name("speaker", speaker, problems):
            continue
        if not isinstance(voice, str) or voice not in voices:
            problems.append(f"speaker {speaker!r}: {_one_of(voices)}, not {voice!r}")
            continue
        speakers[speaker] = voice
    lines = _read_overrides(_section(raw, "lines", problems), voices, problems)

    if problems:
        raise CastingError("\n".join([f"{path} is not a valid casting file:", *problems]))
    return Casting(engine=engine, narrator=narrator, voices=voices, speakers=speakers, lines=lines)


# The lines of the content


def _key(line: Line) -> str:
    return f"{line.lesson}/{line.ref}"


def content_lines(units: list[UnitContent]) -> list[Line]:
    """Every line that gets a clip: each lesson's beats, then its listen_tap
    transcripts, in content order."""
    lines: list[Line] = []
    problems: list[str] = []
    for unit in units:
        for lesson in unit.lessons:
            keys = {exercise.key for exercise in lesson.exercises}
            for beat in lesson.vignette:
                if beat.line_id in keys:
                    problems.append(
                        f"{lesson.slug}/{beat.line_id}: a beat and an exercise share this id, "
                        "so an override in audio.yaml could not tell them apart"
                    )
                lines.append(
                    Line(
                        lesson=lesson.slug,
                        ref=beat.line_id,
                        kind="beat",
                        speaker=beat.speaker,
                        text=beat.tl,
                        exercise_after=beat.exercise_after,
                    )
                )
            for exercise in lesson.exercises:
                if isinstance(exercise, ListenTap):
                    lines.append(
                        Line(
                            lesson=lesson.slug,
                            ref=exercise.key,
                            kind="listen_tap",
                            speaker=None,
                            text=exercise.transcript_tl,
                        )
                    )
    # Audio keys and seeds are hashed from fields joined with "|".
    problems += [f'{_key(line)}: a line cannot contain "|"' for line in lines if "|" in line.text]
    if problems:
        raise CastingError("\n".join(problems))
    return lines


# Casting


def _words(text: str) -> list[str]:
    """Whole words for matching: case folded, and anything that is not a
    letter, a digit or an apostrophe is a gap."""
    return re.sub(r"[^\w']+", " ", text.casefold()).split()


def _has_run(words: list[str], run: list[str]) -> bool:
    size = len(run)
    return size > 0 and any(words[i : i + size] == run for i in range(len(words) - size + 1))


def _source_beat(tap: Line, lines: list[Line], problems: list[str]) -> Line | None:
    """The beat a listen_tap is cut from: the one beat of its lesson that
    contains its words, or among several the one that leads into it."""
    run = _words(tap.text)
    found = [
        line
        for line in lines
        if line.kind == "beat" and line.lesson == tap.lesson and _has_run(_words(line.text), run)
    ]
    if len(found) > 1:
        leading = [beat for beat in found if beat.exercise_after == tap.ref]
        if len(leading) != 1:
            problems.append(
                f"{_key(tap)}: beats {', '.join(beat.ref for beat in found)} all contain its words, and "
                "exactly one has to lead into it (exercise_after); or set its voice under lines in audio.yaml"
            )
            return None
        found = leading
    if not found:
        problems.append(
            f"{_key(tap)}: no beat of the lesson contains its words; set its voice under lines in audio.yaml"
        )
        return None
    return found[0]


def cast_lines(lines: list[Line], casting: Casting) -> list[CastLine]:
    """Give every line a voice and a take, or name everything that stops it.

    A beat takes its speaker's voice, and the narrator's when it has no
    speaker. A listen_tap takes the voice of the beat it is cut from. An
    override under lines sets the take, and the voice when it names one."""
    known = {_key(line) for line in lines}
    problems = [
        f"{key}: this override names no beat and no listen_tap; correct the key or remove it from audio.yaml"
        for key in casting.lines
        if key not in known
    ]

    # Beats first: a listen_tap takes the voice its beat ends up with.
    beat_voice: dict[str, str] = {}
    for line in lines:
        if line.kind != "beat":
            continue
        voice = casting.narrator
        if line.speaker is not None:
            listed = casting.speakers.get(line.speaker)
            if listed is None:
                problems.append(
                    f"{_key(line)}: speaker {line.speaker!r} has no voice; "
                    "add the speaker under speakers in audio.yaml"
                )
                continue
            voice = listed
        beat_voice[_key(line)] = casting.lines.get(_key(line), NO_OVERRIDE).voice or voice

    cast: list[CastLine] = []
    for line in lines:
        override = casting.lines.get(_key(line), NO_OVERRIDE)
        cast_voice: str | None
        if line.kind == "beat":
            cast_voice = beat_voice.get(_key(line))  # None: its speaker is a problem already
        elif override.voice is not None:
            cast_voice = override.voice
        else:
            source = _source_beat(line, lines, problems)
            cast_voice = beat_voice.get(_key(source)) if source else None
        if cast_voice is not None:
            cast.append(CastLine(line=line, voice=cast_voice, take=override.take))
    if problems:
        raise CastingError("\n".join(problems))
    return cast
