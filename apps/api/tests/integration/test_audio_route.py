"""Behavior: GET /audio/{key} streams a rendered file from whichever store is
configured, with the right content type and long cache headers, and 404s
an unknown key. No auth, because audio tags cannot send headers. The store
is read in a thread, so a slow one does not stall the other requests."""

import asyncio
import threading

import pytest

from rizalai.audio.engines import FakeTTS
from rizalai.audio.render import key_for
from rizalai.audio.routes import get_audio_store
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
