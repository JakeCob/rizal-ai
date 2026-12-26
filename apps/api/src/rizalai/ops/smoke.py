"""`rizalai smoke`: check a running API the way the web app uses it (plan 007).

Each check is one request, reported as pass or fail with the detail, in the
order a first visit makes them: health, the CORS preflight from the web
origin, an anonymous session, the learner, the tree, and the first published
lesson with its passages. Later checks need the token, so a failed session
fails them too, with that reason. A body that is not JSON, or JSON of an
unexpected shape (for example the web app's page when --base-url points at
it), is a failed check with the detail, never a traceback.

With audio=True two more checks follow (plan 015): every vignette beat and
every listen_tap of every published lesson has a clip under this API's own
/audio/, the first of them can be fetched whole, and every clip answers a
byte range request with 206, a Content-Range, exactly the two bytes asked
for and an audio content type. Safari on iPhone asks for those two bytes first and plays nothing when
the answer is a plain 200. When the session or the tree failed, both are
reported as skipped with that reason.
"""

from dataclasses import dataclass, field
from typing import Any

import httpx


@dataclass
class Check:
    name: str
    ok: bool
    detail: str


class BadBodyError(Exception):
    """The response was not the JSON shape the check expects."""


def _json(response: httpx.Response) -> Any:
    try:
        return response.json()
    except ValueError as err:
        raise BadBodyError(f"HTTP {response.status_code}, not JSON: {response.text.strip()[:120]!r}") from err


def _detail(response: httpx.Response) -> str:
    body = response.text.strip().replace("\n", " ")
    return f"HTTP {response.status_code}" + (f": {body[:160]}" if body else "")


AUDIO_CHECKS = ("audio: every line has a clip", "audio: byte ranges (iPhone)")


@dataclass
class Visit:
    """What the first six checks learned, for the checks that follow them."""

    checks: list[Check] = field(default_factory=list)
    authed: dict[str, str] | None = None  # the headers of a signed-in request
    # Every lesson the tree shows as published, as (id, slug). None when the tree could not be read.
    published: list[tuple[str, str]] | None = None


def name_failures(failures: list[str]) -> str:
    """The first five, then how many more: a broken deploy fails every line the same way."""
    more = f"; and {len(failures) - 5} more" if len(failures) > 5 else ""
    return "; ".join(failures[:5]) + more


async def run_smoke(
    client: httpx.AsyncClient, origin: str, expect_lessons: int | None = None, audio: bool = False
) -> list[Check]:
    visit = await _first_visit(client, origin, expect_lessons)
    if audio:
        visit.checks += await _audio_checks(client, visit)
    return visit.checks


async def _first_visit(client: httpx.AsyncClient, origin: str, expect_lessons: int | None) -> Visit:
    visit = Visit()
    checks = visit.checks
    headers = {"Origin": origin, "X-Timezone": "Asia/Manila"}

    async def attempt(name: str, method: str, url: str, **kwargs: Any) -> httpx.Response | None:
        try:
            return await client.request(method, url, **kwargs)
        except httpx.HTTPError as err:
            checks.append(Check(name, False, f"{type(err).__name__}: {err}"))
            return None

    response = await attempt("GET /health", "GET", "/health")
    if response is not None:
        checks.append(Check("GET /health", response.status_code == 200, _detail(response)))

    name = "OPTIONS /tree (preflight)"
    response = await attempt(
        name,
        "OPTIONS",
        "/tree",
        headers={
            "Origin": origin,
            "Access-Control-Request-Method": "GET",
            "Access-Control-Request-Headers": "authorization,content-type,x-timezone",
        },
    )
    if response is not None:
        allowed = response.headers.get("access-control-allow-origin")
        ok = response.status_code == 200 and allowed == origin
        checks.append(Check(name, ok, f"HTTP {response.status_code}, allow-origin {allowed or 'missing'}"))

    token: str | None = None
    name = "POST /session/anonymous"
    response = await attempt(name, "POST", "/session/anonymous", headers=headers)
    if response is not None:
        try:
            body = _json(response) if response.status_code in (200, 201) else None
            issued = body.get("access_token") if isinstance(body, dict) else None
        except BadBodyError as err:
            checks.append(Check(name, False, str(err)))
        else:
            if isinstance(issued, str) and issued:
                token = issued
                checks.append(Check(name, True, f"HTTP {response.status_code}, token issued"))
            else:
                checks.append(Check(name, False, _detail(response)))

    authed = {**headers, "Authorization": f"Bearer {token}"}
    later = ["GET /me", "GET /tree", "GET /lessons/{first published}"]
    if token is None:
        checks += [Check(n, False, "skipped: no session token") for n in later]
        return visit
    visit.authed = authed

    response = await attempt("GET /me", "GET", "/me", headers=authed)
    if response is not None:
        checks.append(Check("GET /me", response.status_code == 200, _detail(response)))

    first: str | None = None
    response = await attempt("GET /tree", "GET", "/tree", headers=authed)
    if response is not None:
        if response.status_code != 200:
            checks.append(Check("GET /tree", False, _detail(response)))
        else:
            try:
                tree = _json(response)
                lessons = [lesson for unit in tree["units"] for lesson in unit["lessons"]]
                first = next((str(les["id"]) for les in lessons if les["status"] != "locked"), None)
                visit.published = [
                    (str(les["id"]), str(les.get("slug", les["id"])))
                    for les in lessons
                    if les.get("published", True)
                ]
            except BadBodyError as err:
                checks.append(Check("GET /tree", False, str(err)))
            except (KeyError, TypeError, AttributeError) as err:
                checks.append(Check("GET /tree", False, f"unexpected shape ({type(err).__name__}: {err})"))
            else:
                ok = expect_lessons is None or len(lessons) == expect_lessons
                wanted = "" if ok or expect_lessons is None else f", expected {expect_lessons}"
                checks.append(Check("GET /tree", ok and first is not None, f"{len(lessons)} lessons{wanted}"))

    name = "GET /lessons/{first published}"
    if first is None:
        checks.append(Check(name, False, "skipped: no published lesson on the tree"))
        return visit
    response = await attempt(name, "GET", f"/lessons/{first}", headers=authed)
    if response is not None:
        if response.status_code != 200:
            checks.append(Check(name, False, _detail(response)))
        else:
            try:
                body = _json(response)
                passages = len(body["source_passage_ids"])
                checks.append(Check(name, passages > 0, f"{body.get('slug')}: {passages} passages"))
            except BadBodyError as err:
                checks.append(Check(name, False, str(err)))
            except (KeyError, TypeError, AttributeError) as err:
                checks.append(Check(name, False, f"unexpected shape ({type(err).__name__}: {err})"))
    return visit


def _lesson_lines(body: Any) -> list[tuple[str, object]]:
    """Every line of a lesson that should be heard, as (line id, audio_url):
    each vignette beat and each listen_tap exercise."""
    lines = [(str(beat["line_id"]), beat.get("audio_url")) for beat in body["vignette"]]
    for item in body["exercises"]:
        exercise = item["exercise"]
        if exercise["type"] == "listen_tap":
            lines.append((str(exercise["key"]), exercise.get("audio_url")))
    return lines


async def _audio_checks(client: httpx.AsyncClient, visit: Visit) -> list[Check]:
    """The two audio checks (plan 015). The first reads every published lesson
    and fetches one clip whole; the second asks every clip for its first two
    bytes, as Safari on iPhone does before it plays anything."""
    lines_name, ranges_name = AUDIO_CHECKS
    if visit.authed is None:
        return [Check(name, False, "skipped: no session token") for name in AUDIO_CHECKS]
    if visit.published is None:
        return [Check(name, False, "skipped: the tree could not be read") for name in AUDIO_CHECKS]

    home = f"{str(client.base_url).rstrip('/')}/audio/"
    failures: list[str] = []
    lines = bad = 0
    clips: dict[str, str] = {}  # each distinct URL, with the first line that has it
    for lesson, slug in visit.published:
        try:
            response = await client.get(f"/lessons/{lesson}", headers=visit.authed)
            if response.status_code != 200:
                failures.append(f"{slug}: {_detail(response)}")
                continue
            found = _lesson_lines(_json(response))
        except httpx.HTTPError as err:
            failures.append(f"{slug}: {type(err).__name__}: {err}")
            continue
        except BadBodyError as err:
            failures.append(f"{slug}: {err}")
            continue
        except (KeyError, TypeError, AttributeError) as err:
            failures.append(f"{slug}: unexpected shape ({type(err).__name__}: {err})")
            continue
        for ref, url in found:
            lines += 1
            if not isinstance(url, str) or not url:
                bad += 1
                failures.append(f"{slug}/{ref}: no audio_url")
            elif not url.startswith(home):
                bad += 1
                failures.append(f"{slug}/{ref}: {url} is not under {home}")
            else:
                clips.setdefault(url, f"{slug}/{ref}")

    whole = ""
    if clips:
        url, line = next(iter(clips.items()))
        try:
            response = await client.get(url)
        except httpx.HTTPError as err:
            fault: str | None = f"{type(err).__name__}: {err}"
        else:
            kind = response.headers.get("content-type", "no content type")
            if response.status_code != 200:
                fault = f"answered HTTP {response.status_code}"
            elif not response.content:
                fault = "has an empty body"
            elif not kind.startswith("audio/"):
                fault = f"is {kind}, not audio"
            else:
                fault = None
                whole = f"; the first is {len(response.content)} bytes of {kind}"
        if fault is not None:
            bad += 1
            failures.append(f"{line}: the whole clip {fault}")
    if failures:
        counted = f"{bad} of {lines} lines failed: " if lines else ""
        first = Check(lines_name, False, counted + name_failures(failures))
    elif not lines:
        first = Check(lines_name, False, "no published lesson has a line")
    else:
        first = Check(lines_name, True, f"{lines} lines, {len(clips)} clips{whole}")
    if not clips:
        return [first, Check(ranges_name, False, "skipped: no line has an audio URL")]

    failures = []
    for url, line in clips.items():
        try:
            response = await client.get(url, headers={"Range": "bytes=0-1"})
        except httpx.HTTPError as err:
            failures.append(f"{line}: {type(err).__name__}: {err}")
            continue
        if response.status_code != 206:
            # A 200 here is the state in which Safari on iPhone stays silent.
            failures.append(f"{line}: HTTP {response.status_code}, not 206")
        elif "content-range" not in response.headers:
            failures.append(f"{line}: 206 with no Content-Range")
        elif len(response.content) != 2:
            failures.append(f"{line}: 206 with {len(response.content)} bytes, not 2")
        elif not response.headers.get("content-type", "").startswith("audio/"):
            kind = response.headers.get("content-type", "no content type")
            failures.append(f"{line}: 206 is {kind}, not audio")
    if failures:
        detail = f"{len(failures)} of {len(clips)} clips failed a `Range: bytes=0-1` request: "
        return [first, Check(ranges_name, False, detail + name_failures(failures))]
    return [first, Check(ranges_name, True, f"{len(clips)} clips answered 206 with two bytes of audio")]


def format_checks(checks: list[Check]) -> str:
    width = max((len(c.name) for c in checks), default=0)
    rows = [f"{'PASS' if c.ok else 'FAIL'}  {c.name:<{width}}  {c.detail}" for c in checks]
    failed = sum(not c.ok for c in checks)
    rows.append("smoke ok" if not failed else f"smoke FAILED: {failed} of {len(checks)} checks")
    return "\n".join(rows)
