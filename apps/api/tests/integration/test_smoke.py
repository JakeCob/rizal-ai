"""Behaviors for `rizalai smoke` (plan 007): against a running API and the
web origin, it checks /health, a CORS preflight from the origin, POST
/session/anonymous, GET /me, GET /tree and GET /lessons/{first published},
reports each as pass or fail with the detail, and fails the run when any
check fails. Here it runs against the ASGI app through httpx.
- Given a body that is not JSON or has an unexpected shape, then that check
  fails with the detail and the run still reports every check.
- Given the preflight, then it asks for the three headers the web app sends.

With the audio check (plan 015, behavior 30) two more checks follow the six:
- Given every beat and listen_tap of every published lesson has a URL under
  the API's own /audio/, the first clip answers 200 with audio, and every
  clip answers a range request with 206, a Content-Range, two bytes and an
  audio content type, then both pass and say how many lines and clips they
  saw.
- Given a line with no URL, or with a URL on another host, then the first
  check fails and names the line.
- Given a clip that answers 200 to a range request, then the first check
  passes and the second fails and says so: that is the state in which
  Safari on iPhone stays silent.
- Given a 206 without a Content-Range, with other than two bytes or with a
  content type that is not audio, then the second check fails and says which.
- Given clips that answer 404, then both fail.
- Given no session or no tree, then both are skipped with that reason; given
  no line has a URL, then the second is skipped with that reason.
- Given a lesson body of an unexpected shape, then the check fails and
  nothing raises.
- Without the audio check the list is the six checks, whatever is seeded.

The real /audio/{key} route is not asked here: a transport stands in for it.
"""

import hashlib
from pathlib import Path

import httpx
import pytest

from rizalai.content.seed import seed_content
from rizalai.corpus.gutenberg import EDITIONS
from rizalai.corpus.ingest import ingest_text
from rizalai.ops.smoke import format_checks, name_failures, run_smoke

pytestmark = pytest.mark.anyio

FIXTURES = Path(__file__).resolve().parents[1] / "fixtures"
CONTENT_DIR = FIXTURES / "content"
ORIGIN = "http://localhost:3000"


async def _seed_with_passages(db) -> None:
    for key in ("noli_es", "noli_tl"):
        raw = (FIXTURES / "gutenberg" / f"{key}.txt").read_text(encoding="utf-8")
        await ingest_text(db, EDITIONS[key], raw, embedder=None)
    await seed_content(db, CONTENT_DIR)


async def test_every_check_passes_against_a_seeded_api(client, db):
    await _seed_with_passages(db)
    checks = await run_smoke(client, ORIGIN, expect_lessons=4)
    assert [c.name for c in checks] == [
        "GET /health",
        "OPTIONS /tree (preflight)",
        "POST /session/anonymous",
        "GET /me",
        "GET /tree",
        "GET /lessons/{first published}",
    ]
    assert all(c.ok for c in checks), format_checks(checks)
    assert "PASS" in format_checks(checks)


class FailTree(httpx.AsyncBaseTransport):
    """Delegates to the app, except that GET /tree returns a 500."""

    def __init__(self, inner: httpx.AsyncBaseTransport) -> None:
        self.inner = inner

    async def handle_async_request(self, request: httpx.Request) -> httpx.Response:
        if request.method == "GET" and request.url.path == "/tree":
            return httpx.Response(500, text="Internal Server Error")
        return await self.inner.handle_async_request(request)


async def test_a_failing_endpoint_is_reported_with_its_detail(client, db):
    await seed_content(db, CONTENT_DIR)
    broken = httpx.AsyncClient(transport=FailTree(client._transport), base_url="http://test")
    checks = await run_smoke(broken, ORIGIN)
    by_name = {c.name: c for c in checks}
    assert not by_name["GET /tree"].ok
    assert "500" in by_name["GET /tree"].detail
    assert by_name["GET /health"].ok
    assert "FAIL" in format_checks(checks)


async def test_a_wrong_lesson_count_fails(client, db):
    await seed_content(db, CONTENT_DIR)
    checks = await run_smoke(client, ORIGIN, expect_lessons=8)
    tree = next(c for c in checks if c.name == "GET /tree")
    assert not tree.ok and "4 lessons" in tree.detail


async def test_an_unlisted_origin_fails_the_preflight(client, db):
    checks = await run_smoke(client, "https://evil.example")
    preflight = next(c for c in checks if c.name.startswith("OPTIONS"))
    assert not preflight.ok


class Rewrite(httpx.AsyncBaseTransport):
    """Delegates to the app, except for one path whose response is replaced."""

    def __init__(self, inner: httpx.AsyncBaseTransport, path: str, response: httpx.Response) -> None:
        self.inner, self.path, self.response = inner, path, response
        self.seen: list[httpx.Request] = []

    async def handle_async_request(self, request: httpx.Request) -> httpx.Response:
        self.seen.append(request)
        if request.method != "OPTIONS" and request.url.path == self.path:
            return self.response
        return await self.inner.handle_async_request(request)


@pytest.mark.parametrize(
    ("path", "response", "failed"),
    [
        ("/tree", httpx.Response(200, text="<html>not the API</html>"), "GET /tree"),
        ("/tree", httpx.Response(200, json={"not_units": []}), "GET /tree"),
        (
            "/session/anonymous",
            httpx.Response(201, text="<html>proxy page</html>"),
            "POST /session/anonymous",
        ),
        ("/health", httpx.Response(200, text="ok"), None),
    ],
    ids=["tree-html", "tree-shape", "session-html", "health-text"],
)
async def test_bad_bodies_become_failed_checks(client, db, path, response, failed):
    await _seed_with_passages(db)
    transport = Rewrite(client._transport, path, response)
    broken = httpx.AsyncClient(transport=transport, base_url="http://test")
    checks = await run_smoke(broken, ORIGIN)  # must not raise
    assert len(checks) == 6
    if failed is not None:
        check = next(c for c in checks if c.name == failed)
        assert not check.ok and check.detail


async def test_the_preflight_asks_for_the_web_apps_headers(client, db):
    transport = Rewrite(client._transport, "/never", httpx.Response(200))
    await run_smoke(httpx.AsyncClient(transport=transport, base_url="http://test"), ORIGIN)
    preflight = next(r for r in transport.seen if r.method == "OPTIONS")
    asked = {h.strip() for h in preflight.headers["access-control-request-headers"].split(",")}
    assert asked == {"authorization", "content-type", "x-timezone"}


# The audio check (plan 015)

SIX = [
    "GET /health",
    "OPTIONS /tree (preflight)",
    "POST /session/anonymous",
    "GET /me",
    "GET /tree",
    "GET /lessons/{first published}",
]
LINES_HAVE_CLIPS = "audio: every line has a clip"
BYTE_RANGES = "audio: byte ranges (iPhone)"
CLIP = b"RIFF" + bytes(range(40))


def clip_url(lesson: str, ref: str, text: str) -> str | None:
    """An audio source like the real one: a URL under the API's own /audio/,
    named by what is spoken, so the listen_tap shares the clip of its beat."""
    return f"http://test/audio/{hashlib.sha256(text.encode()).hexdigest()[:16]}.wav"


class AudioStandIn(httpx.AsyncBaseTransport):
    """Delegates to the app, except /audio/..., which it answers itself: the
    route of this branch cannot answer a byte range yet."""

    def __init__(
        self, inner: httpx.AsyncBaseTransport, *, ranges: bool = True, missing: bool = False
    ) -> None:
        self.inner, self.ranges, self.missing = inner, ranges, missing
        self.whole: list[str] = []
        self.ranged: list[str] = []

    async def handle_async_request(self, request: httpx.Request) -> httpx.Response:
        if not request.url.path.startswith("/audio/"):
            return await self.inner.handle_async_request(request)
        if self.missing:
            return httpx.Response(404, json={"detail": "audio not found"})
        wanted = request.headers.get("range")
        (self.ranged if wanted else self.whole).append(request.url.path)
        if wanted == "bytes=0-1" and self.ranges:
            headers = {"Content-Type": "audio/wav", "Content-Range": f"bytes 0-1/{len(CLIP)}"}
            return httpx.Response(206, content=CLIP[:2], headers=headers)
        return httpx.Response(200, content=CLIP, headers={"Content-Type": "audio/wav"})


async def _audio_smoke(client, db, source=clip_url, **stand_in):
    """Seed the fixture content with an audio source and run the smoke with
    the audio check against the app and a stand-in for its clips."""
    await _seed_with_passages(db)
    await seed_content(db, CONTENT_DIR, audio=source)
    transport = AudioStandIn(client._transport, **stand_in)
    checks = await run_smoke(
        httpx.AsyncClient(transport=transport, base_url="http://test"), ORIGIN, expect_lessons=4, audio=True
    )
    return {c.name: c for c in checks}, transport


async def test_the_audio_checks_pass_when_every_line_has_a_clip_that_answers_a_range(client, db):
    checks, transport = await _audio_smoke(client, db)

    assert list(checks) == [*SIX, LINES_HAVE_CLIPS, BYTE_RANGES]
    assert all(c.ok for c in checks.values()), format_checks(list(checks.values()))
    # Five lines and four clips: the listen_tap is the whole of the fourth beat.
    assert checks[LINES_HAVE_CLIPS].detail.startswith("5 lines, 4 clips")
    assert checks[BYTE_RANGES].detail.startswith("4 clips")
    assert len(transport.whole) == 1  # the first clip, fetched whole
    assert len(transport.ranged) == 4 and len(set(transport.ranged)) == 4


async def test_the_audio_checks_pass_against_the_real_route_and_a_local_store(client, db, tmp_path):
    # No stand-in: the app's own /audio/ answers, from clips in a folder.
    from rizalai.audio.routes import get_audio_store
    from rizalai.audio.store import LocalAudioStore
    from rizalai.main import app

    store = LocalAudioStore(tmp_path, base_url="http://test/audio")

    def stored(lesson: str, ref: str, text: str) -> str | None:
        key = f"{hashlib.sha256(text.encode()).hexdigest()[:16]}.mp3"
        store.put(key, b"ID3" + text.encode(), "audio/mpeg")
        return store.url(key)

    await _seed_with_passages(db)
    await seed_content(db, CONTENT_DIR, audio=stored)
    app.dependency_overrides[get_audio_store] = lambda: store
    try:
        checks = {c.name: c for c in await run_smoke(client, ORIGIN, expect_lessons=4, audio=True)}
    finally:
        app.dependency_overrides.pop(get_audio_store, None)

    assert all(c.ok for c in checks.values()), format_checks(list(checks.values()))
    assert checks[BYTE_RANGES].detail.startswith("4 clips")


async def test_without_the_audio_check_the_checks_are_the_six_of_before(client, db):
    await _seed_with_passages(db)
    await seed_content(db, CONTENT_DIR, audio=clip_url)

    checks = await run_smoke(client, ORIGIN, expect_lessons=4)

    assert [c.name for c in checks] == SIX


async def test_a_line_with_no_clip_fails_the_audio_check_and_is_named(client, db):
    def all_but_b2(lesson: str, ref: str, text: str) -> str | None:
        return None if ref == "b2" else clip_url(lesson, ref, text)

    checks, _ = await _audio_smoke(client, db, source=all_but_b2)

    assert not checks[LINES_HAVE_CLIPS].ok
    assert "scaffold-placeholder/b2: no audio_url" in checks[LINES_HAVE_CLIPS].detail
    assert "1 of 5 lines" in checks[LINES_HAVE_CLIPS].detail
    # The clips that are there still answer ranges.
    assert checks[BYTE_RANGES].ok and checks[BYTE_RANGES].detail.startswith("3 clips")


async def test_a_listen_tap_with_no_clip_fails_the_audio_check(client, db):
    def beats_only(lesson: str, ref: str, text: str) -> str | None:
        return None if ref == "ex3" else clip_url(lesson, ref, text)

    checks, _ = await _audio_smoke(client, db, source=beats_only)

    assert not checks[LINES_HAVE_CLIPS].ok
    assert "scaffold-placeholder/ex3: no audio_url" in checks[LINES_HAVE_CLIPS].detail


async def test_a_clip_on_another_host_fails_the_audio_check_and_is_never_fetched(client, db):
    def b3_elsewhere(lesson: str, ref: str, text: str) -> str | None:
        return "https://cdn.other/audio/0123456789abcdef.wav" if ref == "b3" else clip_url(lesson, ref, text)

    checks, transport = await _audio_smoke(client, db, source=b3_elsewhere)

    detail = checks[LINES_HAVE_CLIPS].detail
    assert not checks[LINES_HAVE_CLIPS].ok
    assert "scaffold-placeholder/b3: https://cdn.other/audio/0123456789abcdef.wav" in detail
    assert "http://test/audio/" in detail  # where it should have been
    assert not any("0123456789abcdef" in path for path in transport.whole + transport.ranged)
    assert checks[BYTE_RANGES].ok and checks[BYTE_RANGES].detail.startswith("3 clips")


async def test_a_clip_that_answers_200_to_a_range_fails_the_range_check_only(client, db):
    checks, _ = await _audio_smoke(client, db, ranges=False)

    assert all(checks[name].ok for name in SIX)
    assert checks[LINES_HAVE_CLIPS].ok
    assert not checks[BYTE_RANGES].ok
    detail = checks[BYTE_RANGES].detail
    assert "4 of 4 clips" in detail
    assert "scaffold-placeholder/b1: HTTP 200, not 206" in detail
    assert "FAIL" in format_checks(list(checks.values()))


async def test_clips_that_are_not_there_fail_both_audio_checks(client, db):
    checks, _ = await _audio_smoke(client, db, missing=True)

    assert all(checks[name].ok for name in SIX)
    assert not checks[LINES_HAVE_CLIPS].ok
    assert "scaffold-placeholder/b1: the whole clip answered HTTP 404" in checks[LINES_HAVE_CLIPS].detail
    assert not checks[BYTE_RANGES].ok
    assert "scaffold-placeholder/b1: HTTP 404, not 206" in checks[BYTE_RANGES].detail


class ShortRange(AudioStandIn):
    """Answers a range request with 206, but not as a range should be answered."""

    def __init__(self, inner: httpx.AsyncBaseTransport, response: httpx.Response) -> None:
        super().__init__(inner)
        self.response = response

    async def handle_async_request(self, request: httpx.Request) -> httpx.Response:
        if request.url.path.startswith("/audio/") and request.headers.get("range"):
            return self.response
        return await super().handle_async_request(request)


RANGE_OF_TWO = {"Content-Range": "bytes 0-1/44"}


@pytest.mark.parametrize(
    ("response", "said"),
    [
        (httpx.Response(206, content=CLIP[:2], headers={"Content-Type": "audio/wav"}), "no Content-Range"),
        (
            httpx.Response(206, content=CLIP, headers={**RANGE_OF_TWO, "Content-Type": "audio/wav"}),
            "44 bytes, not 2",
        ),
        (
            httpx.Response(206, content=b"<h", headers={**RANGE_OF_TWO, "Content-Type": "text/html"}),
            "206 is text/html, not audio",
        ),
        (httpx.Response(206, content=CLIP[:2], headers=RANGE_OF_TWO), "206 is no content type, not audio"),
    ],
    ids=["no-content-range", "whole-clip-as-206", "not-audio", "no-content-type"],
)
async def test_a_206_that_is_not_two_bytes_of_audio_with_a_content_range_fails(client, db, response, said):
    await _seed_with_passages(db)
    await seed_content(db, CONTENT_DIR, audio=clip_url)
    transport = ShortRange(client._transport, response)

    checks = await run_smoke(
        httpx.AsyncClient(transport=transport, base_url="http://test"), ORIGIN, audio=True
    )

    ranges = next(c for c in checks if c.name == BYTE_RANGES)
    assert not ranges.ok and said in ranges.detail


class WholeClip(AudioStandIn):
    """Answers a request for a whole clip with `response`; ranges are answered well."""

    def __init__(self, inner: httpx.AsyncBaseTransport, response: httpx.Response) -> None:
        super().__init__(inner)
        self.response = response

    async def handle_async_request(self, request: httpx.Request) -> httpx.Response:
        if request.url.path.startswith("/audio/") and not request.headers.get("range"):
            return self.response
        return await super().handle_async_request(request)


@pytest.mark.parametrize(
    ("response", "said"),
    [
        (httpx.Response(200, text="<html>a page</html>", headers={"Content-Type": "text/html"}), "text/html"),
        (httpx.Response(200, content=b"", headers={"Content-Type": "audio/wav"}), "an empty body"),
    ],
    ids=["not-audio", "empty"],
)
async def test_a_first_clip_that_is_empty_or_not_audio_fails_the_audio_check(client, db, response, said):
    await _seed_with_passages(db)
    await seed_content(db, CONTENT_DIR, audio=clip_url)
    transport = WholeClip(client._transport, response)

    checks = await run_smoke(
        httpx.AsyncClient(transport=transport, base_url="http://test"), ORIGIN, audio=True
    )

    by_name = {c.name: c for c in checks}
    assert not by_name[LINES_HAVE_CLIPS].ok
    assert "scaffold-placeholder/b1: the whole clip" in by_name[LINES_HAVE_CLIPS].detail
    assert said in by_name[LINES_HAVE_CLIPS].detail
    assert by_name[BYTE_RANGES].ok


async def test_no_line_with_a_clip_fails_the_first_audio_check_and_skips_the_second(client, db):
    await _seed_with_passages(db)  # seeded without audio

    checks = await run_smoke(client, ORIGIN, audio=True)

    by_name = {c.name: c for c in checks}
    assert not by_name[LINES_HAVE_CLIPS].ok and "5 of 5 lines" in by_name[LINES_HAVE_CLIPS].detail
    assert not by_name[BYTE_RANGES].ok
    assert by_name[BYTE_RANGES].detail == "skipped: no line has an audio URL"


async def test_the_first_five_failures_are_named_and_the_rest_counted():
    assert name_failures(["l/b1: bad", "l/b2: bad"]) == "l/b1: bad; l/b2: bad"
    assert name_failures([f"l/b{i}: bad" for i in range(1, 8)]) == (
        "l/b1: bad; l/b2: bad; l/b3: bad; l/b4: bad; l/b5: bad; and 2 more"
    )


async def test_without_a_session_or_a_tree_the_audio_checks_are_skipped_with_the_reason(client, db):
    await _seed_with_passages(db)
    await seed_content(db, CONTENT_DIR, audio=clip_url)

    for path, response, reason in (
        ("/session/anonymous", httpx.Response(500, text="down"), "skipped: no session token"),
        ("/tree", httpx.Response(500, text="down"), "skipped: the tree could not be read"),
    ):
        transport = Rewrite(client._transport, path, response)
        checks = await run_smoke(
            httpx.AsyncClient(transport=transport, base_url="http://test"), ORIGIN, audio=True
        )
        assert [c.name for c in checks] == [*SIX, LINES_HAVE_CLIPS, BYTE_RANGES]
        assert [(c.ok, c.detail) for c in checks[6:]] == [(False, reason), (False, reason)]
        assert not any(request.url.path.startswith("/audio/") for request in transport.seen)


class BadLesson(httpx.AsyncBaseTransport):
    """Delegates to the app, except that every lesson is answered with `response`."""

    def __init__(self, inner: httpx.AsyncBaseTransport, response: httpx.Response) -> None:
        self.inner, self.response = inner, response

    async def handle_async_request(self, request: httpx.Request) -> httpx.Response:
        if request.url.path.startswith("/lessons/"):
            return self.response
        return await self.inner.handle_async_request(request)


@pytest.mark.parametrize(
    "response",
    [
        httpx.Response(200, text="<html>not the API</html>"),
        httpx.Response(200, json={"slug": "x", "source_passage_ids": [1], "vignette": "no beats"}),
        httpx.Response(200, json={"slug": "x", "source_passage_ids": [1], "vignette": [], "exercises": [3]}),
        httpx.Response(503, text="down"),
    ],
    ids=["html", "vignette-shape", "exercise-shape", "503"],
)
async def test_a_bad_lesson_body_fails_the_audio_check_and_does_not_raise(client, db, response):
    await _seed_with_passages(db)
    await seed_content(db, CONTENT_DIR, audio=clip_url)
    transport = BadLesson(client._transport, response)

    checks = await run_smoke(
        httpx.AsyncClient(transport=transport, base_url="http://test"), ORIGIN, audio=True
    )

    by_name = {c.name: c for c in checks}
    assert not by_name[LINES_HAVE_CLIPS].ok
    assert by_name[LINES_HAVE_CLIPS].detail.startswith("scaffold-placeholder: ")  # the lesson is named
    assert by_name[BYTE_RANGES].detail == "skipped: no line has an audio URL"
