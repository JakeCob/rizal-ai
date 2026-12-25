"""Behavior: GET /audio/{key} streams a rendered file from whichever store is
configured, with the right content type and long cache headers, and 404s
an unknown key. No auth, because audio tags cannot send headers. The store
is read in a thread, so a slow one does not stall the other requests.

One byte range is honored, because Safari on iPhone asks for the first two
bytes of a clip before it plays it, and plays nothing when the answer to
that is a plain 200. The rows are the table in plan 015, decision 7."""

import asyncio
import threading

import pytest

from rizalai.audio.engines import FakeTTS
from rizalai.audio.render import key_for
from rizalai.audio.routes import get_audio_store, parse_range
from rizalai.audio.store import LocalAudioStore

pytestmark = pytest.mark.anyio

# Not real audio: 26 known bytes under a well-formed key.
CLIP = b"abcdefghijklmnopqrstuvwxyz"
CLIP_KEY = "0123456789abcdef.mp3"


class SlowStore:
    """Holds every read until the test lets go. It gives up after five
    seconds, so a route that blocks on it fails its test, not hangs the run."""

    def __init__(self):
        self.entered = threading.Event()
        self.release = threading.Event()

    def get(self, key):
        self.entered.set()
        self.release.wait(5.0)
        return CLIP, "audio/mpeg"


@pytest.fixture
def local_store(client, tmp_path):
    from rizalai.main import app

    store = LocalAudioStore(tmp_path, base_url="http://test/audio")
    app.dependency_overrides[get_audio_store] = lambda: store
    yield store
    app.dependency_overrides.pop(get_audio_store, None)


@pytest.fixture
def clip_url(local_store):
    local_store.put(CLIP_KEY, CLIP, "audio/mpeg")
    return f"/audio/{CLIP_KEY}"


@pytest.fixture
def slow_store(client):
    from rizalai.main import app

    store = SlowStore()
    app.dependency_overrides[get_audio_store] = lambda: store
    yield store
    app.dependency_overrides.pop(get_audio_store, None)


async def test_serves_rendered_audio(client, local_store):
    engine = FakeTTS()
    key = key_for(engine, "Pumasok sa sala si Kapitan Tiago.")
    local_store.put(key, engine.synthesize("Pumasok sa sala si Kapitan Tiago."), engine.content_type)

    response = await client.get(f"/audio/{key}")
    assert response.status_code == 200
    assert response.headers["content-type"].startswith("audio/wav")
    assert "max-age" in response.headers.get("cache-control", "")
    assert response.content[:4] == b"RIFF"


async def test_unknown_key_is_404_and_paths_are_not_traversable(client, local_store):
    assert (await client.get("/audio/nope.wav")).status_code == 404
    assert (await client.get("/audio/..%2F..%2Fetc%2Fpasswd")).status_code in (404, 422)


@pytest.mark.parametrize(
    ("key", "content_type"),
    [("0123456789abcdef.mp3", "audio/mpeg"), ("0123456789abcdef.wav", "audio/wav")],
)
async def test_whole_clip_when_no_range_is_asked(client, local_store, key, content_type):
    local_store.put(key, CLIP, content_type)

    response = await client.get(f"/audio/{key}")
    assert response.status_code == 200
    assert response.content == CLIP
    assert response.headers.get("content-type") == content_type
    assert response.headers.get("content-length") == "26"
    assert response.headers.get("accept-ranges") == "bytes"
    assert response.headers.get("etag") == f'"{key}"'
    assert response.headers.get("cache-control") == "public, max-age=31536000, immutable"
    assert "content-range" not in response.headers


async def test_content_type_goes_by_the_key_not_by_what_the_store_says(client, local_store, monkeypatch):
    # An object in a bucket can carry any type. The extension says what was rendered.
    monkeypatch.setattr(local_store, "get", lambda key: (CLIP, "binary/octet-stream"))

    response = await client.get(f"/audio/{CLIP_KEY}")
    assert response.status_code == 200
    assert response.headers.get("content-type") == "audio/mpeg"


async def test_well_formed_key_the_store_lacks_is_404(client, local_store):
    assert (await client.get(f"/audio/{CLIP_KEY}")).status_code == 404
    # With a range too: there is no clip to measure the range against.
    assert (await client.get(f"/audio/{CLIP_KEY}", headers={"Range": "bytes=0-1"})).status_code == 404


async def test_key_that_ends_in_a_newline_is_404(client, local_store, tmp_path):
    # "$" in the key pattern also matches before a final newline, and the key is echoed in the ETag
    # header. A file under such a name in the store's folder must stay out of reach.
    (tmp_path / f"{CLIP_KEY}\n").write_bytes(CLIP)

    response = await client.get(f"/audio/{CLIP_KEY}%0A")
    assert response.status_code == 404
    assert "etag" not in response.headers


@pytest.mark.parametrize(
    ("header", "content_range", "body"),
    [
        ("bytes=0-1", "bytes 0-1/26", b"ab"),  # what Safari on iPhone asks before it plays
        ("bytes=0-", "bytes 0-25/26", CLIP),
        ("bytes=5-", "bytes 5-25/26", b"fghijklmnopqrstuvwxyz"),
        ("bytes=0-999999", "bytes 0-25/26", CLIP),  # an end past the clip is clamped
        ("bytes=-5", "bytes 21-25/26", b"vwxyz"),  # the last five
        ("bytes=-999999", "bytes 0-25/26", CLIP),  # a suffix longer than the clip
        ("BYTES=0-1", "bytes 0-1/26", b"ab"),  # the unit in another case
    ],
)
async def test_one_byte_range_is_answered_with_206(client, clip_url, header, content_range, body):
    response = await client.get(clip_url, headers={"Range": header})
    assert response.status_code == 206
    assert response.content == body
    assert response.headers.get("content-range") == content_range
    assert response.headers.get("content-length") == str(len(body))
    assert response.headers.get("content-type") == "audio/mpeg"
    assert response.headers.get("accept-ranges") == "bytes"
    assert response.headers.get("etag") == f'"{CLIP_KEY}"'
    assert response.headers.get("cache-control") == "public, max-age=31536000, immutable"


@pytest.mark.parametrize(
    "header",
    [
        "bytes=-0",  # the last zero bytes
        "bytes=26-",  # a start at the end
        "bytes=27-",  # and past it
        "bytes=26-30",
    ],
)
async def test_range_that_names_no_byte_of_the_clip_is_416(client, clip_url, header):
    response = await client.get(clip_url, headers={"Range": header})
    assert response.status_code == 416
    assert response.headers.get("content-range") == "bytes */26"
    assert response.headers.get("accept-ranges") == "bytes"
    # The year-long cache header is for clips, not for this error.
    assert "cache-control" not in response.headers
    assert response.json() == {"detail": "range not satisfiable"}


@pytest.mark.parametrize(
    "header",
    [
        "bytes=5-2",  # end before start
        "bytes=0-1,4-5",  # several ranges
        "items=0-1",  # another unit
        "bytes=abc",
        "bytes=",
        pytest.param("bytes=0-" + "9" * 5000, id="bytes=0-(5000 digits)"),  # no number, and no 500
    ],
)
async def test_header_that_is_not_one_byte_range_is_ignored(client, clip_url, header):
    response = await client.get(clip_url, headers={"Range": header})
    assert response.status_code == 200
    assert response.content == CLIP
    assert "content-range" not in response.headers
    assert response.headers.get("accept-ranges") == "bytes"


async def test_if_range_that_names_this_clip_keeps_the_range(client, clip_url):
    headers = {"Range": "bytes=0-1", "If-Range": f'"{CLIP_KEY}"'}
    response = await client.get(clip_url, headers=headers)
    assert response.status_code == 206
    assert response.content == b"ab"
    assert response.headers.get("content-range") == "bytes 0-1/26"


@pytest.mark.parametrize(
    ("range_header", "if_range"),
    [
        ("bytes=0-1", '"fedcba9876543210.mp3"'),  # the tag of another clip
        ("bytes=0-1", f'W/"{CLIP_KEY}"'),  # a weak tag does not count for a range
        ("bytes=0-1", CLIP_KEY),  # the tag without its quotes
        ("bytes=0-1", "Fri, 25 Dec 2026 00:00:00 GMT"),  # a date: the route sends no Last-Modified
        ("bytes=26-", '"fedcba9876543210.mp3"'),  # dropped before it can be a 416
    ],
)
async def test_any_other_if_range_gets_the_whole_clip(client, clip_url, range_header, if_range):
    response = await client.get(clip_url, headers={"Range": range_header, "If-Range": if_range})
    assert response.status_code == 200
    assert response.content == CLIP
    assert "content-range" not in response.headers


async def test_health_answers_while_a_slow_store_is_read(client, slow_store):
    audio = asyncio.create_task(client.get(f"/audio/{CLIP_KEY}"))
    try:
        assert await asyncio.to_thread(slow_store.entered.wait, 1.0), "the route never asked the store"
        health = await client.get("/health")
        clip_still_pending = not audio.done()
    finally:
        # Whatever happened, let the store go, so no thread is left waiting.
        slow_store.release.set()
        response = await audio

    assert health.status_code == 200
    assert clip_still_pending, "the store was read on the event loop: /health had to wait for the clip"
    assert response.status_code == 200
    assert response.content == CLIP


# parse_range on its own, with no route and no store.


@pytest.mark.parametrize(
    ("header", "expected"),
    [
        # The table of decision 7, in its order, for a clip of 26 bytes.
        (None, None),
        ("bytes=0-1", (0, 1)),
        ("bytes=0-", (0, 25)),
        ("bytes=5-", (5, 25)),
        ("bytes=0-999999", (0, 25)),
        ("bytes=-5", (21, 25)),
        ("bytes=-999999", (0, 25)),
        ("bytes=-0", "unsatisfiable"),
        ("bytes=26-", "unsatisfiable"),
        ("bytes=5-2", None),
        ("bytes=0-1,4-5", None),
        ("items=0-1", None),
        ("bytes=abc", None),
        ("bytes=", None),
        ("BYTES=0-1", (0, 1)),
        # The edges of the clip.
        ("bytes=0-0", (0, 0)),
        ("bytes=7-7", (7, 7)),
        ("bytes=25-", (25, 25)),
        ("bytes=0-25", (0, 25)),
        ("bytes=0-26", (0, 25)),
        ("bytes=-1", (25, 25)),
        ("bytes=-26", (0, 25)),
        ("bytes=-27", (0, 25)),
        ("bytes=27-", "unsatisfiable"),
        ("bytes=26-30", "unsatisfiable"),
        ("bytes=999999-", "unsatisfiable"),
        ("bytes=30-26", None),  # end before start is no range, wherever it points
        # The largest 64-bit number is still a number: past the clip, not malformed.
        ("bytes=0-18446744073709551615", (0, 25)),
        ("bytes=-18446744073709551615", (0, 25)),
        ("bytes=18446744073709551615-", "unsatisfiable"),
        # Not one well-formed range of bytes.
        ("", None),
        ("bytes", None),
        ("bytes=-", None),
        ("bytes 0-1", None),
        ("bytes=0-1,", None),
        ("bytes=0 - 1", None),
        (" bytes=0-1", None),
        ("bytes=-5-", None),
        ("bytes=+0-1", None),
        ("bytes=0x0-1", None),
        ("bytes=\u0660-\u0661", None),  # Arabic-Indic zero and one: digits to int(), not to HTTP
        # int() raises on a digit string past 4300 characters. Such a header is ignored, not a 500.
        pytest.param("bytes=0-" + "9" * 5000, None, id="bytes=0-(5000 digits)"),
        pytest.param("bytes=-" + "9" * 5000, None, id="bytes=-(5000 digits)"),
    ],
)
def test_parse_range(header, expected):
    assert parse_range(header, 26) == expected


@pytest.mark.parametrize("header", ["bytes=0-", "bytes=0-1", "bytes=-5"])
def test_parse_range_finds_no_byte_in_an_empty_clip(header):
    assert parse_range(header, 0) == "unsatisfiable"
