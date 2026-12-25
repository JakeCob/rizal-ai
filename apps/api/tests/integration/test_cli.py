"""Behaviors of the commands themselves, run through `cli.main` as an
operator runs them, against the test database and a copy of the fixture
content. The commands open their own connection and commit, so these tests
read the database through a connection of their own and delete what was
seeded when they are done.

`rizalai seed` (plan 015):
- Given published audio and unchanged content, when seed runs, then it
  keeps every URL, prints the audio tally and exits 0.
- Given published audio and a reworded line, when seed runs, then it exits
  1, names the line, points at `rizalai bootstrap` and commits nothing.
"""

import shutil
from collections.abc import AsyncIterator
from pathlib import Path

import anyio.to_thread
import pytest
import yaml
from sqlalchemy import select, text
from sqlalchemy.ext.asyncio import AsyncEngine, async_sessionmaker

from rizalai import cli
from rizalai.config import get_settings
from rizalai.content.loader import exercise_id, lesson_id
from rizalai.content.seed import seed_content
from rizalai.db.models import Exercise, Lesson
from rizalai.db.session import dispose_engine

pytestmark = pytest.mark.anyio

FIXTURES = Path(__file__).resolve().parents[1] / "fixtures"
SLUG = "scaffold-placeholder"
REFS = ["b1", "b2", "b3", "b4", "ex3"]
BASE = "http://localhost:8000/audio"


async def _wipe(engine: AsyncEngine) -> None:
    async with engine.begin() as conn:
        await conn.execute(text("delete from units"))  # lessons and exercises cascade
        await conn.execute(text("delete from source_passages"))


@pytest.fixture
async def content(
    engine: AsyncEngine, tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> AsyncIterator[Path]:
    """A copy of the fixture content for a command to read. The settings a
    command reads are set here: no folder for the local store, so it is the
    copy's own audio folder. Whatever the command commits is deleted after."""
    work = tmp_path / "content"
    shutil.copytree(FIXTURES / "content", work)
    monkeypatch.setenv("AUDIO_STORE", "local")
    monkeypatch.setenv("AUDIO_BASE_URL", BASE)
    monkeypatch.delenv("AUDIO_LOCAL_DIR", raising=False)
    monkeypatch.delenv("RAILWAY_GIT_COMMIT_SHA", raising=False)
    get_settings.cache_clear()
    await dispose_engine()  # a command makes its own, in its own event loop
    await _wipe(engine)
    yield work
    await _wipe(engine)
    get_settings.cache_clear()


async def run(*argv: str) -> int:
    """Run a command as the shell does. `cli.main` starts an event loop of
    its own, so it gets a thread of its own."""
    return await anyio.to_thread.run_sync(cli.main, list(argv))


def clip_url(lesson: str, ref: str, text: str) -> str | None:
    return f"{BASE}/{ref}.wav"


async def publish(engine: AsyncEngine, content_dir: Path) -> None:
    """Seed with a URL for every line, committed, as an earlier `bootstrap --audio` left it."""
    async with async_sessionmaker(engine, expire_on_commit=False)() as session:
        await seed_content(session, content_dir, audio=clip_url)


async def audio_urls(engine: AsyncEngine) -> dict[str, str | None]:
    """The URL of each line of the fixture lesson, as committed."""
    async with engine.connect() as conn:
        vignette = await conn.scalar(select(Lesson.vignette).where(Lesson.id == lesson_id(SLUG)))
        payload = await conn.scalar(select(Exercise.payload).where(Exercise.id == exercise_id(SLUG, "ex3")))
    if vignette is None or payload is None:
        return {}
    return {**{beat["line_id"]: beat["audio_url"] for beat in vignette}, "ex3": payload["audio_url"]}


def reword_b1(content_dir: Path) -> None:
    lesson_file = content_dir / "units" / "01-test-unit" / "01-scaffold-placeholder.yaml"
    data = yaml.safe_load(lesson_file.read_text(encoding="utf-8"))
    data["vignette"][0]["tl"] = "Nagkaroon ng hapunan sa bahay ni Kapitan Tiago."
    lesson_file.write_text(yaml.safe_dump(data, allow_unicode=True), encoding="utf-8")


# seed


async def test_seed_keeps_published_audio_and_prints_the_tally(
    engine: AsyncEngine, content: Path, capsys: pytest.CaptureFixture[str]
):
    await publish(engine, content)

    assert await run("seed", "--content-dir", str(content)) == 0

    lines = capsys.readouterr().out.splitlines()
    assert lines[0].startswith("seeded 1 units, 4 lessons, 6 exercises")
    assert "audio: 5 of 5 lines have a clip (0 set, 5 kept, 0 dropped)" in lines
    assert await audio_urls(engine) == {ref: f"{BASE}/{ref}.wav" for ref in REFS}


async def test_seed_refuses_to_silence_a_reworded_line_and_commits_nothing(
    engine: AsyncEngine, content: Path, capsys: pytest.CaptureFixture[str]
):
    await publish(engine, content)
    reword_b1(content)

    assert await run("seed", "--content-dir", str(content)) == 1

    out = capsys.readouterr().out
    assert "audio: 4 of 5 lines would have a clip (0 set, 4 kept, 1 dropped)" in out.splitlines()
    assert f"would be dropped: {SLUG}/b1" in out.splitlines()
    assert "rizalai bootstrap" in out and "nothing was written" in out
    assert not any(line.startswith("seeded") for line in out.splitlines())
    # The line still says what its clip says, and still has the clip.
    assert await audio_urls(engine) == {ref: f"{BASE}/{ref}.wav" for ref in REFS}
    async with engine.connect() as conn:
        vignette = await conn.scalar(select(Lesson.vignette).where(Lesson.id == lesson_id(SLUG)))
    assert vignette[0]["tl"] == "May hapunan sa bahay ni Kapitan Tiago."
