"""Render lines to a store, keyed by content hash, and the bake-off."""

import hashlib
from dataclasses import dataclass, field
from pathlib import Path

from rizalai.audio.casting import CastLine
from rizalai.audio.engines import TTSEngine, TTSError
from rizalai.audio.store import AudioStore, LocalAudioStore


def audio_key(engine: str, voice: str, text: str, ext: str = "wav", take: int = 1) -> str:
    """The first take hashes what a key always hashed, so its key never moves.
    Another take adds itself: a clip that is replaced gets a new URL, which it
    needs because the old one may sit in a cache for a year."""
    hashed = f"{engine}|{voice}|{text}"
    if take != 1:
        hashed += f"|take={take}"
    digest = hashlib.sha256(hashed.encode()).hexdigest()[:16]
    return f"{digest}.{ext}"


def key_for(engine: TTSEngine, text: str, take: int = 1) -> str:
    return audio_key(engine.name, engine.voice, text, engine.extension, take)


@dataclass
class RenderReport:
    rendered: int = 0
    skipped: int = 0
    # Each line its engine refused, with the reason.
    failed: list[tuple[CastLine, str]] = field(default_factory=list)


def render_lines(lines: list[str], engine: TTSEngine, store: AudioStore) -> RenderReport:
    report = RenderReport()
    seen: set[str] = set()
    for text in lines:
        key = key_for(engine, text)
        if key in seen or store.exists(key):
            report.skipped += 1
            seen.add(key)
            continue
        store.put(key, engine.synthesize(text), engine.content_type)
        seen.add(key)
        report.rendered += 1
    return report


def render_cast(cast: list[CastLine], engines: dict[str, TTSEngine], out_dir: Path) -> RenderReport:
    """Render every cast line that has no clip in `out_dir` yet, each in its
    voice and take. A line its engine refuses (a cut-off ending, say) is
    reported and the run goes on. Anything else, such as a missing ffmpeg,
    stops the run: it would fail every line the same way."""
    store = LocalAudioStore(out_dir, "")
    report = RenderReport()
    for cast_line in cast:
        engine = engines[cast_line.voice]
        text = cast_line.line.text
        key = key_for(engine, text, cast_line.take)
        if store.exists(key):
            report.skipped += 1
            continue
        try:
            clip = engine.synthesize(text, cast_line.take)
        except TTSError as error:
            report.failed.append((cast_line, str(error)))
            continue
        store.put(key, clip, engine.content_type)
        report.rendered += 1
    return report


def bakeoff(lines: list[str], engines: list[TTSEngine], out_dir: Path) -> list[Path]:
    """One file per voice per line, named for listening side by side."""
    out_dir.mkdir(parents=True, exist_ok=True)
    written: list[Path] = []
    for engine in engines:
        for i, text in enumerate(lines, start=1):
            path = out_dir / f"{engine.name}-{engine.voice}-{i:02d}.{engine.extension}"
            path.write_bytes(engine.synthesize(text))
            written.append(path)
    return written
