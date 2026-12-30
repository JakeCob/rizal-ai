"""Operator commands: seed content, export contracts, ingest corpus.

Usage:
  uv run rizalai seed
  uv run rizalai export-contracts [path]
  uv run rizalai ingest noli_tl [--file PATH] [--no-embed]
  uv run rizalai bootstrap [--content-dir DIR] [--raw-dir DIR] [--embed]
      [--dry-run] [--audio | --clear-audio] [--allow-audio-loss]
  uv run rizalai render-audio [--out DIR] [--content-dir DIR]
  uv run rizalai smoke --base-url URL --origin ORIGIN [--expect-lessons N] [--audio]
"""

import argparse
import asyncio
import logging
import os
from collections.abc import Callable
from functools import partial
from pathlib import Path
from typing import Any

from rizalai.audio.casting import CastingError, CastLine, cast_lines, content_lines, load_casting
from rizalai.audio.engines import TTSEngine, available_engines, voice_engines
from rizalai.audio.publish import AudioPlan, copy_clips, plan_audio
from rizalai.audio.render import bakeoff, render_cast
from rizalai.audio.routes import store_for
from rizalai.audio.store import AudioStore
from rizalai.config import get_settings
from rizalai.content.seed import AudioLossError, seed_keeping_audio
from rizalai.contracts.export import export_schema
from rizalai.corpus.embeddings import embedder_from_settings
from rizalai.corpus.gutenberg import EDITIONS
from rizalai.corpus.ingest import (
    RAW_DIR,
    RAW_SHA256,
    CorpusFileError,
    ingest_text,
    load_edition_text,
    raw_path,
)
from rizalai.db.session import dispose_engine, get_session_factory
from rizalai.generation.evals import run_eval, summarize
from rizalai.generation.llm import build_llm_client
from rizalai.generation.service import list_reflections, reject_reflection


async def _seed(content_dir: Path) -> int:
    """A plain seed. It keeps published audio, and refuses (nothing written)
    when a line that has audio would lose it."""
    refused: AudioLossError | None = None
    async with get_session_factory()() as session:
        try:
            report = await seed_keeping_audio(session, content_dir)
        except AudioLossError as error:
            refused = error
    await dispose_engine()
    if refused is not None:
        print("\n".join(refused.tally.lines(written=False)))
        print(f"problem: {refused}")
        print("seed FAILED: nothing was written")
        return 1
    print(
        f"seeded {report.units} units, {report.lessons} lessons, {report.exercises} exercises; "
        f"{report.unresolved_passages} passage refs unresolved"
    )
    print("\n".join(report.audio.lines(written=True)))
    return 0


async def _talk_sources(content_dir: Path, embed: bool) -> int:
    """Load the notes on Rizal's life into source_passages and, on request,
    embed every passage that has no vector. It writes to that table only:
    lessons, audio and learners are not touched, so it is safe where a seed
    or a bootstrap is not (docs/deploy.md)."""
    from sqlalchemy import func, select

    from rizalai.db.models import SourcePassage
    from rizalai.talk.sources import embed_pending, load_life_notes, upsert_life_notes

    path = content_dir / "sources" / "life.json"
    if not path.is_file():
        print(f"problem: {path} is missing")
        return 1
    notes = load_life_notes(path)
    embedder = embedder_from_settings(get_settings()) if embed else None
    async with get_session_factory()() as session:
        rows = await upsert_life_notes(session, notes)
        embedded = await embed_pending(session, embedder) if embedder is not None else 0
        pending = await session.scalar(
            select(func.count()).select_from(SourcePassage).where(SourcePassage.embedding.is_(None))
        )
    await dispose_engine()
    print(f"{rows} notes on Rizal's life are stored ({len(notes)} in each of 2 languages)")
    print(f"embedded {embedded} passages; {pending} passages have no vector")
    return 0


async def _talk_eval_run(
    models: list[str], questions_path: Path, limit: int | None, runs: int
) -> dict[str, tuple[list[str], dict[str, Any]]] | None:
    """Each model's reports (one a run) and summary, or None when no passage has a vector."""
    from sqlalchemy import func, select

    from rizalai.db.models import SourcePassage
    from rizalai.talk.evaluate import load_questions, report_markdown, run, summarize_runs

    settings = get_settings()
    questions = load_questions(questions_path)[:limit]
    embedder = embedder_from_settings(settings)
    done: dict[str, tuple[list[str], dict[str, Any]]] = {}
    async with get_session_factory()() as session:
        embedded = await session.scalar(
            select(func.count()).select_from(SourcePassage).where(SourcePassage.embedding.is_not(None))
        )
        if embedded:
            for model in models:
                # The same length and reasoning as a visitor's question gets (talk/router.py).
                llm = build_llm_client(
                    settings,
                    model=model,
                    max_tokens=settings.talk_max_answer_tokens,
                    reasoning_effort=settings.talk_reasoning_effort.strip() or None,
                    provider=settings.talk_llm_provider,
                )
                asked = [await run(session, embedder, llm, questions) for _ in range(runs)]
                reports = [
                    report_markdown(model, results, run=(n, runs) if runs > 1 else None)
                    for n, results in enumerate(asked, start=1)
                ]
                done[model] = (reports, summarize_runs(asked))
    await dispose_engine()
    return done if embedded else None


def _talk_eval(models: list[str], questions_path: Path, out_dir: Path, limit: int | None, runs: int) -> int:
    """Ask each model the chat's test set, `runs` times, and write a report
    a person can read for each run (plan 033). It reads the database and
    writes files: no count is kept and nothing of the chat's limits is
    touched. Exits 0 only when every model may open: the gate passed in
    every run, and there were enough runs (evaluate.RUNS_TO_OPEN)."""
    import json

    from rizalai.talk.evaluate import RUNS_TO_OPEN

    done = asyncio.run(_talk_eval_run(models, questions_path, limit, runs))
    if done is None:
        print("problem: no passage has a vector. Run: rizalai talk-sources --embed")
        return 1
    out_dir.mkdir(parents=True, exist_ok=True)
    for model, (reports, summary) in done.items():
        name = model.replace("/", "_").replace(":", "_")
        for n, (report, one) in enumerate(zip(reports, summary["runs"], strict=True), start=1):
            file = f"{name}.run-{n}.md" if runs > 1 else f"{name}.md"
            (out_dir / file).write_text(report, encoding="utf-8")
            gate = "gate passed" if one["gate_passed"] else "gate did not pass"
            which = f", run {n} of {runs}" if runs > 1 else ""
            print(
                f"{model}{which}: {one['passed']} of {one['total']}, {gate}, {one['cost_usd']:.4f} US dollars"
            )
        verdict = "It may open." if summary["may_open"] else "It may not open."
        print(f"{model}: the gate passed in {summary['gate_runs_passed']} of {runs} runs. {verdict}")
        if summary["gate_runs_passed"] == runs < RUNS_TO_OPEN:
            print(f"{RUNS_TO_OPEN} runs in a row are needed before a model opens.")
        if summary["unsteady"]:
            print("passed in one run and not in another: " + ", ".join(summary["unsteady"]))
    summaries = {model: summary for model, (_, summary) in done.items()}
    (out_dir / "summary.json").write_text(json.dumps(summaries, indent=2) + "\n", encoding="utf-8")
    print(f"reports are in {out_dir}")
    return 0 if all(summary["may_open"] for summary in summaries.values()) else 1


async def _ingest(key: str, file: Path | None, embed: bool, download: bool) -> None:
    spec = EDITIONS[key]
    try:
        raw = load_edition_text(key, file, download=download)
    except CorpusFileError as err:
        raise SystemExit(str(err)) from None
    embedder = embedder_from_settings(get_settings()) if embed else None
    async with get_session_factory()() as session:
        report = await ingest_text(session, spec, raw, embedder)
    await dispose_engine()
    print(
        f"{spec.title}: parsed {report.parsed}, inserted {report.inserted}, "
        f"updated {report.updated}, embedded {report.embedded}"
    )


def _cast(content_dir: Path) -> tuple[list[CastLine], dict[str, TTSEngine]]:
    """Every line of the content with its voice and take, and an engine per
    voice. A mistake in content/audio.yaml is printed as it is, and exits 1."""
    from rizalai.content.loader import load_content

    try:
        casting = load_casting(content_dir)
        cast = cast_lines(content_lines(load_content(content_dir)), casting)
        return cast, voice_engines(casting, content_dir)
    except CastingError as err:
        raise SystemExit(str(err)) from None


async def _bootstrap(args: argparse.Namespace, content_dir: Path) -> int:
    from rizalai.db.session import get_engine
    from rizalai.ops.bootstrap import bootstrap, script_head

    # The audio is planned, and the store asked, before the lock is taken. The
    # clips are copied by the bootstrap itself, once every check has passed.
    plan: AudioPlan | None = None
    publish: Callable[[], int] | None = None
    if args.audio:
        cast, engines = _cast(content_dir)
        clips_dir = content_dir / "audio"
        store = _store(content_dir)
        plan = plan_audio(cast, engines, clips_dir, store, database_is_local=get_settings().database_is_local)
        publish = partial(copy_clips, plan, clips_dir, store)

    sources = {key: raw_path(key, args.raw_dir) for key in EDITIONS}
    embed, dry_run, allow_loss = args.embed, args.dry_run, args.allow_learner_data_loss
    embedder = embedder_from_settings(get_settings()) if embed else None
    async with get_engine().connect() as lock_conn, get_session_factory()() as session:
        report = await bootstrap(
            session,
            content_dir=content_dir,
            sources=sources,
            script_head=script_head(Path("alembic.ini")),
            digests=RAW_SHA256,
            embedder=embedder,
            lock_conn=lock_conn,
            dry_run=dry_run,
            allow_learner_data_loss=allow_loss,
            audio=plan,
            publish_clips=publish,
            clear_audio=args.clear_audio,
            allow_audio_loss=args.allow_audio_loss,
        )
    await dispose_engine()
    report.commit = os.environ.get("RAILWAY_GIT_COMMIT_SHA") or None
    print(report.summary())
    return 0 if report.ok else 1


async def _smoke(base_url: str, origin: str, expect_lessons: int | None, audio: bool) -> int:
    import httpx

    from rizalai.ops.smoke import format_checks, run_smoke

    async with httpx.AsyncClient(base_url=base_url, timeout=30) as client:
        checks = await run_smoke(client, origin, expect_lessons, audio=audio)
    print(format_checks(checks))
    return 0 if all(c.ok for c in checks) else 1


def _store(content_dir: Path) -> AudioStore:
    """The configured store, read fresh: with no folder set, the local one
    is the audio folder of the content directory this command reads."""
    return store_for(get_settings(), content_dir)


def _content_lines(content_dir: Path) -> list[str]:
    from rizalai.content.loader import load_content

    lines: list[str] = []
    for unit in load_content(content_dir):
        for lesson in unit.lessons:
            lines += [b.tl for b in lesson.vignette]
            lines += [e.transcript_tl for e in lesson.exercises if e.type == "listen_tap"]
    return lines


def _render_audio(content_dir: Path, out_dir: Path | None) -> int:
    """Render every cast line that has no clip yet into a folder, and nothing
    else: no audio store is read and no database is opened (plan 015)."""
    cast, engines = _cast(content_dir)
    report = render_cast(cast, engines, out_dir or content_dir / "audio")
    print(report.summary())
    return 1 if report.failed else 0


def _bakeoff(content_dir: Path, out_dir: Path, count: int) -> None:
    settings = get_settings()
    engines = available_engines(settings, load_casting(content_dir), content_dir)
    lines = _content_lines(content_dir)[:count]
    written = bakeoff(lines, engines, out_dir)
    print(f"engines: {[e.name for e in engines]}")
    print(f"wrote {len(written)} samples to {out_dir}; listen on a phone and pick by ear")
    for i, text in enumerate(lines, start=1):
        print(f"  {i:02d}: {text}")


async def _eval_reflection(models: list[str], lesson_slug: str, out_dir: Path) -> None:
    import json
    from datetime import UTC, datetime

    from sqlalchemy import select

    from rizalai.content.loader import lesson_id
    from rizalai.corpus.retrieval import pinned_passages, style_context
    from rizalai.db.models import Lesson, SourcePassage
    from rizalai.generation.schema import PassageForPrompt

    settings = get_settings()
    clients = [build_llm_client(settings, model=m) for m in models]
    async with get_session_factory()() as session:
        lesson = await session.scalar(select(Lesson).where(Lesson.id == lesson_id(lesson_slug)))
        if lesson is None:
            raise SystemExit(f"lesson {lesson_slug!r} is not seeded")
        pinned_rows = await pinned_passages(session, lesson.source_passage_ids)
        chapters = sorted({p.chapter for p in pinned_rows})
        style_rows = await style_context(
            session, work="noli", language="tl", chapters=chapters, exclude=[p.id for p in pinned_rows]
        )

        def to_prompt(p: SourcePassage) -> PassageForPrompt:
            return PassageForPrompt(
                id=p.id,
                language=p.language,
                chapter=p.chapter,
                paragraph_index=p.paragraph_index,
                text=p.text,
            )

        vignette_en = " ".join(str(b.get("en", "")) for b in lesson.vignette)
        target = out_dir / datetime.now(UTC).strftime("%Y%m%d-%H%M%S")
        samples = await run_eval(
            clients,
            lesson_title=lesson.title,
            vignette_en=vignette_en,
            pinned=[to_prompt(p) for p in pinned_rows],
            style=[to_prompt(p) for p in style_rows],
            out_dir=target,
        )
    await dispose_engine()
    print(f"wrote {len(samples)} samples to {target}/samples")
    print("grade them with evals/reflection/rubric.md into scores.csv, then run eval-summary")
    print(json.dumps({s.sample_id: {"valid": s.valid, "seconds": s.seconds} for s in samples}, indent=2))


async def _reflections(action: str, cache_id: str | None) -> None:
    import uuid

    async with get_session_factory()() as session:
        if action == "list":
            for row in await list_reflections(session):
                created = f"{row.created_at:%Y-%m-%d %H:%M}"
                print(
                    f"{row.id}  {row.status:<9} valid={row.citations_valid!s:<5} model={row.model} "
                    f"prompt={row.prompt_version} judge={row.judge_score} created={created}"
                )
        elif action == "reject" and cache_id:
            ok = await reject_reflection(session, uuid.UUID(cache_id))
            print("rejected" if ok else "not found")
    await dispose_engine()


def _non_negative(value: str) -> int:
    number = int(value)
    if number < 0:
        raise argparse.ArgumentTypeError("must be 0 or more")
    return number


def _orders(args: argparse.Namespace) -> None:
    import yaml
    from pydantic import ValidationError

    from rizalai.content.loader import load_lesson
    from rizalai.content.orders import format_report, movers_for, report
    from rizalai.contracts.lesson import ListenTap, TokenExercise

    path: Path = args.lesson
    try:
        lesson = load_lesson(path)
    except OSError as err:
        raise SystemExit(f"cannot read {path}: {err.strerror or err}") from None
    except (ValidationError, yaml.YAMLError, TypeError) as err:
        first = str(err).splitlines()[0]
        raise SystemExit(f"{path} is not a valid lesson file ({first})") from None

    exercises = list(lesson.exercises)
    if args.key is not None:
        exercises = [e for e in exercises if e.key == args.key]
        if not exercises:
            raise SystemExit(f"no exercise with key {args.key} in {path}")
        if not isinstance(exercises[0], TokenExercise):
            raise SystemExit(
                f"{args.key} is a comprehension_mc (multiple choice) exercise; it has no word order"
            )
    for ex in exercises:
        if not isinstance(ex, TokenExercise):
            continue
        if isinstance(ex, ListenTap) and args.key is None and not args.include_listen_tap:
            print(
                f"{ex.key} listen_tap: skipped, it grades the transcript as heard"
                " (--include-listen-tap to list)"
            )
            print()
            continue
        r = report(
            ex,
            movers_for(ex, args.clitics),
            args.max,
            split=args.split,
            bank=args.bank,
            phrases=args.phrases,
        )
        print(format_report(r))
        print()


def main(argv: list[str] | None = None) -> int:
    logging.basicConfig(level=logging.INFO, format="%(levelname)s %(name)s: %(message)s")
    parser = argparse.ArgumentParser(prog="rizalai")
    sub = parser.add_subparsers(dest="command", required=True)

    seed = sub.add_parser("seed", help="seed units, lessons, exercises from content YAML")
    seed.add_argument("--content-dir", type=Path, default=None)

    export = sub.add_parser("export-contracts", help="write the JSON Schema for the web app")
    export.add_argument("path", type=Path, nargs="?", default=Path("../../packages/contracts/schema.json"))

    ingest = sub.add_parser("ingest", help="parse a Gutenberg edition into source_passages")
    ingest.add_argument("edition", choices=sorted(EDITIONS))
    ingest.add_argument(
        "--file", type=Path, default=None, help="a local text file, read as given (no digest check)"
    )
    ingest.add_argument(
        "--download",
        action="store_true",
        help="fetch a fresh Gutenberg copy (saved beside, never over, the pinned file)",
    )
    ingest.add_argument("--no-embed", action="store_true", help="skip the embedding step")

    sources = sub.add_parser(
        "talk-sources", help="load the notes on Rizal's life for the chat, and embed passages on request"
    )
    sources.add_argument("--content-dir", type=Path, default=None)
    sources.add_argument("--embed", action="store_true", help="embed every passage that has no vector")

    talk_eval = sub.add_parser("talk-eval", help="ask models the chat's test set and write a report each")
    talk_eval.add_argument("--models", required=True, help="comma-separated model ids, for the provider set")
    talk_eval.add_argument("--questions", type=Path, default=Path("../../evals/talk/questions.yaml"))
    talk_eval.add_argument("--out", type=Path, required=True, help="a folder for the reports")
    talk_eval.add_argument("--limit", type=int, default=None, help="ask only the first N questions")
    talk_eval.add_argument(
        "--runs",
        type=int,
        default=3,
        help="ask the whole set this many times; a model opens after 3 in a row",
    )

    render = sub.add_parser("render-audio", help="render every cast line that has no clip yet into a folder")
    render.add_argument(
        "--out", type=Path, default=None, help="default: the audio folder of the content directory"
    )
    render.add_argument("--content-dir", type=Path, default=None)

    bake = sub.add_parser("tts-bakeoff", help="render sample lines with every available engine")
    bake.add_argument("--out", type=Path, default=Path("samples/tts"))
    bake.add_argument("--lines", type=int, default=3)
    bake.add_argument("--content-dir", type=Path, default=None)

    ev = sub.add_parser("eval-reflection", help="blind eval of the reflection across models (D09, D32)")
    ev.add_argument("--models", required=True, help="comma separated OpenRouter model ids")
    ev.add_argument("--lesson", default="noli-ibarra-arrival")
    ev.add_argument("--out", type=Path, default=Path("../../evals/reflection/results"))

    evs = sub.add_parser("eval-summary", help="join scores.csv with key.json for one eval run")
    evs.add_argument("run_dir", type=Path)

    reflections = sub.add_parser("reflections", help="list or reject cached reflections")
    reflections.add_argument("action", choices=["list", "reject"])
    reflections.add_argument("cache_id", nargs="?", default=None)

    orders = sub.add_parser("orders", help="list the word orders a token exercise's tiles can build")
    orders.add_argument("lesson", type=Path, help="a lesson YAML file")
    orders.add_argument("--key", default=None, help="one exercise, for example ex4")
    orders.add_argument("--clitics", default=None, help="comma separated movers, replacing the defaults")
    orders.add_argument("--max", type=_non_negative, default=50, help="candidates to print per exercise")
    orders.add_argument("--split", action="store_true", help="move each particle alone, not in runs")
    orders.add_argument("--bank", action="store_true", help="also drop, swap or add bank particles")
    orders.add_argument("--phrases", action="store_true", help="also move whole phrases (kay ..., sa ...)")
    orders.add_argument(
        "--include-listen-tap",
        action="store_true",
        help="also list listen_tap orders (they grade the transcript)",
    )

    boot = sub.add_parser(
        "bootstrap", help="ingest the committed corpus and seed content, idempotently (D37)"
    )
    boot.add_argument("--content-dir", type=Path, default=None)
    boot.add_argument("--raw-dir", type=Path, default=RAW_DIR, help="where the pinned corpus texts live")
    boot.add_argument("--embed", action="store_true", help="also embed passages (off by default)")
    boot.add_argument("--dry-run", action="store_true", help="print the plan and write nothing")
    boot.add_argument(
        "--allow-learner-data-loss",
        action="store_true",
        help="seed even when it deletes lessons or exercises that learners have rows for",
    )

    boot_audio = boot.add_mutually_exclusive_group()
    boot_audio.add_argument(
        "--audio",
        action="store_true",
        help="give every line the URL of its committed clip, copying clips the audio store lacks",
    )
    boot_audio.add_argument("--clear-audio", action="store_true", help="set every line back to silent")
    boot.add_argument(
        "--allow-audio-loss",
        action="store_true",
        help="seed even when a line whose text changed or whose id is gone loses its audio",
    )

    smoke = sub.add_parser("smoke", help="check a running API the way the web app uses it")
    smoke.add_argument("--base-url", required=True, help="the API, for example https://api.example")
    smoke.add_argument("--origin", required=True, help="the web app's origin, for the CORS preflight")
    smoke.add_argument("--expect-lessons", type=int, default=None, help="lessons the tree should show")
    smoke.add_argument(
        "--audio",
        action="store_true",
        help="also check that every line has a clip and that clips answer byte ranges",
    )

    args = parser.parse_args(argv)
    if args.command == "seed":
        return asyncio.run(_seed(args.content_dir or get_settings().content_dir))
    elif args.command == "export-contracts":
        export_schema(args.path)
        print(f"wrote {args.path}")
    elif args.command == "talk-sources":
        return asyncio.run(_talk_sources(args.content_dir or get_settings().content_dir, args.embed))
    elif args.command == "talk-eval":
        models = [m.strip() for m in args.models.split(",") if m.strip()]
        return _talk_eval(models, args.questions, args.out, args.limit, max(1, args.runs))
    elif args.command == "ingest":
        asyncio.run(_ingest(args.edition, args.file, embed=not args.no_embed, download=args.download))
    elif args.command == "reflections":
        asyncio.run(_reflections(args.action, args.cache_id))
    elif args.command == "eval-reflection":
        asyncio.run(
            _eval_reflection([m.strip() for m in args.models.split(",") if m.strip()], args.lesson, args.out)
        )
    elif args.command == "eval-summary":
        import json

        print(json.dumps(summarize(args.run_dir), indent=2))
    elif args.command == "render-audio":
        return _render_audio(args.content_dir or get_settings().content_dir, args.out)
    elif args.command == "tts-bakeoff":
        _bakeoff(args.content_dir or get_settings().content_dir, args.out, args.lines)
    elif args.command == "orders":
        _orders(args)
    elif args.command == "bootstrap":
        return asyncio.run(_bootstrap(args, args.content_dir or get_settings().content_dir))
    elif args.command == "smoke":
        return asyncio.run(_smoke(args.base_url, args.origin, args.expect_lessons, args.audio))
    return 0
