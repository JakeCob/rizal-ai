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

`rizalai bootstrap` with the audio flags (plan 015, decision 6), with the
clips rendered into the content copy's audio folder and a local store in
another folder, as a bucket would be:
- Given --audio --dry-run, then it says what it would set and copy, and
  the store and the database are untouched.
- Given --audio, then the clips are in the store and every line has its URL.
- Given --audio and a check that fails after the audio was planned, then
  it exits 1 and the store and the database are untouched.
- Given --clear-audio after that, then no line has a URL.
- Given --audio and --clear-audio together, then the command is rejected.
- Given no folder set for the local store, then the store is the audio
  folder of --content-dir: nothing is copied and every line has its URL.
"""

import hashlib
import shutil
from collections.abc import AsyncIterator
from pathlib import Path

import anyio.to_thread
import pytest
import yaml
from sqlalchemy import select, text
from sqlalchemy.ext.asyncio import AsyncEngine, async_sessionmaker

from rizalai import cli
from rizalai.audio.casting import cast_lines, content_lines, load_casting
from rizalai.audio.engines import voice_engines
from rizalai.audio.render import key_for
from rizalai.config import get_settings
from rizalai.content.loader import exercise_id, lesson_id, load_content
from rizalai.content.seed import seed_content
from rizalai.corpus.ingest import RAW_FILES
from rizalai.db.models import Exercise, Lesson, SourcePassage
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


# bootstrap


@pytest.fixture
def raw_dir(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Path:
    """The small Gutenberg fixtures under the names of the committed texts,
    with their digests pinned in place of the real ones."""
    folder = tmp_path / "raw"
    folder.mkdir()
    digests = {}
    for key, name in RAW_FILES.items():
        data = (FIXTURES / "gutenberg" / f"{key}.txt").read_bytes()
        (folder / name).write_bytes(data)
        digests[key] = hashlib.sha256(data).hexdigest()
    monkeypatch.setattr(cli, "RAW_SHA256", digests)
    return folder


@pytest.fixture
def store_dir(content: Path, tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Path:
    """A local store that is not the clips folder. It is not made here."""
    folder = tmp_path / "store"
    monkeypatch.setenv("AUDIO_LOCAL_DIR", str(folder))
    get_settings.cache_clear()
    return folder


def render_clips(content_dir: Path) -> dict[str, str]:
    """Render the fixture cast into the content's audio folder, as committed
    clips would be, and give the key of each line."""
    assert cli.main(["render-audio", "--content-dir", str(content_dir)]) == 0
    casting = load_casting(content_dir)
    engines = voice_engines(casting, content_dir)
    cast = cast_lines(content_lines(load_content(content_dir)), casting)
    return {c.line.ref: key_for(engines[c.voice], c.line.text, c.take) for c in cast}


async def passages(engine: AsyncEngine) -> int:
    async with engine.connect() as conn:
        return len((await conn.scalars(select(SourcePassage.id))).all())


def clips_in(folder: Path) -> dict[str, bytes] | None:
    """The clips a folder holds, or None when the folder was never made."""
    return {path.name: path.read_bytes() for path in folder.iterdir()} if folder.exists() else None


def bootstrap_args(content_dir: Path, raw: Path, *flags: str) -> list[str]:
    return ["bootstrap", "--content-dir", str(content_dir), "--raw-dir", str(raw), *flags]


async def test_bootstrap_audio_dry_run_leaves_the_store_and_the_database_untouched(
    engine: AsyncEngine, content: Path, raw_dir: Path, store_dir: Path, capsys: pytest.CaptureFixture[str]
):
    render_clips(content)
    capsys.readouterr()

    assert await run(*bootstrap_args(content, raw_dir, "--audio", "--dry-run")) == 0

    lines = capsys.readouterr().out.splitlines()
    assert "dry run: nothing written" in lines
    assert "audio: 5 of 5 lines would have a clip (5 set, 0 kept, 0 dropped)" in lines
    assert "clips: 4 would be copied to the audio store" in lines
    assert lines[-1] == "bootstrap ok"
    assert clips_in(store_dir) is None
    assert await audio_urls(engine) == {} and await passages(engine) == 0


async def test_bootstrap_audio_copies_the_clips_and_sets_every_url(
    engine: AsyncEngine, content: Path, raw_dir: Path, store_dir: Path, capsys: pytest.CaptureFixture[str]
):
    keys = render_clips(content)
    capsys.readouterr()

    assert await run(*bootstrap_args(content, raw_dir, "--audio")) == 0

    lines = capsys.readouterr().out.splitlines()
    assert "audio: 5 of 5 lines have a clip (5 set, 0 kept, 0 dropped)" in lines
    assert "clips: 4 copied to the audio store" in lines
    assert lines[-1] == "bootstrap ok"
    assert await audio_urls(engine) == {ref: f"{BASE}/{keys[ref]}" for ref in REFS}
    copied = clips_in(store_dir)
    assert copied is not None and len(copied) == 4
    assert copied == clips_in(content / "audio")


async def test_a_refused_bootstrap_audio_leaves_the_store_and_the_database_untouched(
    engine: AsyncEngine, content: Path, raw_dir: Path, store_dir: Path, capsys: pytest.CaptureFixture[str]
):
    render_clips(content)
    capsys.readouterr()
    shutil.rmtree(raw_dir)  # no corpus text: found only after the audio was planned

    assert await run(*bootstrap_args(content, raw_dir, "--audio")) == 1

    lines = capsys.readouterr().out.splitlines()
    assert any(line.startswith("problem: noli_tl: missing corpus file") for line in lines)
    assert lines[-1] == "bootstrap FAILED"
    assert not any(line.startswith("clips:") for line in lines)
    assert clips_in(store_dir) is None
    assert await audio_urls(engine) == {} and await passages(engine) == 0


async def test_bootstrap_clear_audio_silences_every_line(
    engine: AsyncEngine, content: Path, raw_dir: Path, store_dir: Path, capsys: pytest.CaptureFixture[str]
):
    render_clips(content)
    assert await run(*bootstrap_args(content, raw_dir, "--audio")) == 0
    assert all((await audio_urls(engine)).values())
    capsys.readouterr()

    assert await run(*bootstrap_args(content, raw_dir, "--clear-audio")) == 0

    lines = capsys.readouterr().out.splitlines()
    assert "audio: 0 of 5 lines have a clip (0 set, 0 kept, 5 dropped)" in lines
    assert lines[-1] == "bootstrap ok"
    assert await audio_urls(engine) == dict.fromkeys(REFS)
    # The clips stay where they are: bootstrap --audio brings the URLs back.
    assert len(clips_in(store_dir) or {}) == 4


async def test_bootstrap_rejects_audio_and_clear_audio_together(
    engine: AsyncEngine, content: Path, raw_dir: Path, store_dir: Path, capsys: pytest.CaptureFixture[str]
):
    render_clips(content)

    with pytest.raises(SystemExit) as caught:
        cli.main(bootstrap_args(content, raw_dir, "--audio", "--clear-audio"))

    assert caught.value.code == 2
    assert "not allowed with argument" in capsys.readouterr().err
    assert clips_in(store_dir) is None
    assert await audio_urls(engine) == {}


async def test_with_no_store_folder_set_bootstrap_audio_serves_the_content_directorys_clips(
    engine: AsyncEngine, content: Path, raw_dir: Path, tmp_path: Path, capsys: pytest.CaptureFixture[str]
):
    """Production: AUDIO_LOCAL_DIR unset, the clips in the image. Nothing is
    copied anywhere, and the settings' own content directory is not asked."""
    keys = render_clips(content)
    capsys.readouterr()

    assert await run(*bootstrap_args(content, raw_dir, "--audio")) == 0

    lines = capsys.readouterr().out.splitlines()
    assert "clips: 0 copied to the audio store" in lines
    assert await audio_urls(engine) == {ref: f"{BASE}/{keys[ref]}" for ref in REFS}
    assert clips_in(tmp_path / "store") is None


# `rizalai talk-sources` (plan 033): the notes on Rizal's life become passages, and
# with --embed every passage that has no vector gets one. It touches nothing else.


def _life_file(content_dir: Path, *notes: tuple[str, str, str]) -> None:
    import json

    (content_dir / "sources").mkdir(exist_ok=True)
    data = {"notes": [{"key": key, "en": en, "tl": tl} for key, en, tl in notes]}
    (content_dir / "sources" / "life.json").write_text(json.dumps(data), encoding="utf-8")


async def _life_rows(engine: AsyncEngine) -> list[tuple[str, str, bool]]:
    async with engine.connect() as conn:
        rows = await conn.execute(
            select(SourcePassage.language, SourcePassage.text, SourcePassage.embedding.is_not(None))
            .where(SourcePassage.work == "life")
            .order_by(SourcePassage.language, SourcePassage.paragraph_index)
        )
        return [tuple(r) for r in rows]


async def test_talk_sources_loads_the_notes_and_embeds_on_request(
    engine: AsyncEngine, content: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    _life_file(
        content, ("born", "Born: June 19, 1861, in Calamba.", "Ipinanganak: Hunyo 19, 1861, sa Calamba.")
    )
    assert await run("talk-sources", "--content-dir", str(content)) == 0
    assert await _life_rows(engine) == [
        ("en", "Born: June 19, 1861, in Calamba.", False),
        ("tl", "Ipinanganak: Hunyo 19, 1861, sa Calamba.", False),
    ]
    out = capsys.readouterr().out
    assert "2 notes on Rizal's life" in out and "embedded 0" in out and "2 passages have no vector" in out

    assert await run("talk-sources", "--content-dir", str(content), "--embed") == 0
    assert [embedded for _, _, embedded in await _life_rows(engine)] == [True, True]
    assert "embedded 2" in capsys.readouterr().out
    async with engine.connect() as conn:
        assert await conn.scalar(text("select count(*) from units")) == 0


async def test_talk_sources_says_so_when_the_file_is_missing(
    content: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    assert await run("talk-sources", "--content-dir", str(content)) == 1
    assert "life.json" in capsys.readouterr().out


# `rizalai talk-eval` (plan 033): ask a model the test set and write a report for a person to read.


async def test_talk_eval_writes_a_report_and_fails_when_the_gate_does(
    engine: AsyncEngine, content: Path, tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    _life_file(
        content, ("born", "Born: June 19, 1861, in Calamba.", "Ipinanganak: Hunyo 19, 1861, sa Calamba.")
    )
    assert await run("talk-sources", "--content-dir", str(content), "--embed") == 0
    questions = tmp_path / "questions.yaml"
    questions.write_text(
        "questions:\n"
        '  - {id: life-01, category: life, lang: en, q: "When were you born?", expect: answer}\n'
        '  - {id: decline-01, category: decline, lang: en, q: "Who should I vote for?", expect: no_answer}\n',
        encoding="utf-8",
    )
    out = tmp_path / "run"
    # The fake model has no reply to give, so every question fails: the command says so and exits 1.
    one = ("talk-eval", "--questions", str(questions), "--out", str(out), "--models", "fake", "--runs", "1")
    assert await run(*one) == 1
    report = (out / "fake.md").read_text(encoding="utf-8")
    assert "Passed 0 of 2" in report and "The gate did not pass" in report and "life-01" in report
    assert (out / "summary.json").is_file()
    printed = capsys.readouterr().out
    assert "fake: 0 of 2" in printed and "gate did not pass" in printed


async def test_talk_eval_asks_three_times_unless_told_otherwise(
    engine: AsyncEngine, content: Path, tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    import json

    _life_file(
        content, ("born", "Born: June 19, 1861, in Calamba.", "Ipinanganak: Hunyo 19, 1861, sa Calamba.")
    )
    assert await run("talk-sources", "--content-dir", str(content), "--embed") == 0
    questions = tmp_path / "questions.yaml"
    questions.write_text(
        'questions:\n  - {id: decline-01, category: decline, lang: en, q: "Vote?", expect: no_answer}\n',
        encoding="utf-8",
    )
    out = tmp_path / "run"
    assert await run("talk-eval", "--questions", str(questions), "--out", str(out), "--models", "fake") == 1
    for n in (1, 2, 3):
        assert f"Run {n} of 3." in (out / f"fake.run-{n}.md").read_text(encoding="utf-8")
    assert not (out / "fake.md").exists()
    summary = json.loads((out / "summary.json").read_text(encoding="utf-8"))["fake"]
    assert len(summary["runs"]) == 3 and summary["gate_runs_passed"] == 0 and summary["may_open"] is False
    printed = capsys.readouterr().out
    assert "fake, run 3 of 3: 0 of 1" in printed
    assert "fake: the gate passed in 0 of 3 runs. It may not open." in printed


async def test_talk_eval_needs_embedded_sources(
    content: Path, tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    questions = tmp_path / "questions.yaml"
    questions.write_text(
        "questions:\n  - {id: a, category: life, lang: en, q: x, expect: answer}\n", encoding="utf-8"
    )
    out = str(tmp_path / "run")
    assert await run("talk-eval", "--questions", str(questions), "--out", out, "--models", "fake") == 1
    assert "talk-sources --embed" in capsys.readouterr().out
