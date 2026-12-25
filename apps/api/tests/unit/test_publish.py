"""Behaviors for planning the audio a bootstrap publishes (plan 015, decision 6):

- for every cast line the plan has the URL the store gives its key and the
  text that URL speaks; the key is the engine's, for the line's voice, text
  and take
- a clip the store lacks is listed to copy, once however many lines share it;
  a clip the store already holds, byte for byte, is not
- a clip that is not in the clips folder is a problem that names the line,
  the key and the folder, and the line gets no URL
- a store that holds other bytes under a key is a problem that names the
  line, and nothing is copied over it: a clip is never overwritten
- a local audio URL is refused for a database that is not local, once and
  not per line; so is an audio URL whose path does not end in /audio, which
  the API would not serve
- a local store whose folder is not the clips folder is refused for a
  database that is not local: in production that folder is in the
  container, and what is copied there is gone at the next deploy
- a store that cannot be read is one problem, and planning stops there
- planning writes nothing; copying puts each listed clip into the store with
  its content type, and copies nothing for a plan with problems
- planning against a local store whose folder is not there yet does not make
  the folder: a dry run leaves nothing behind
- a command's store comes from the settings; with AUDIO_LOCAL_DIR unset the
  local store is the audio folder of the content directory the command
  reads, so the clips planned from and the clips served are one folder; an
  AUDIO_LOCAL_DIR that is set is used as given
- url_for gives the seed the planned URL, None for a line the plan does not
  know, and fails when the seed's text is not the text that was planned
"""

from pathlib import Path

import pytest

from rizalai.audio.casting import CastLine, Line, cast_lines, content_lines, load_casting
from rizalai.audio.engines import FakeTTS, voice_engines
from rizalai.audio.publish import AudioPlan, copy_clips, plan_audio
from rizalai.audio.render import key_for, render_cast
from rizalai.audio.routes import store_for
from rizalai.audio.store import AudioStore, LocalAudioStore, S3AudioStore
from rizalai.config import Settings
from rizalai.content.loader import load_content

CONTENT_DIR = Path(__file__).resolve().parents[1] / "fixtures" / "content"
SLUG = "scaffold-placeholder"
BASE = "https://api.example/audio"

CASTING = load_casting(CONTENT_DIR)
ENGINES = voice_engines(CASTING, CONTENT_DIR)
# The fixture lesson: b1, b2 and b3 in the narrator's voice, b4 in Kapitan Tiago's,
# and the listen_tap ex3, which is the whole of b4 and so shares its clip.
CAST = cast_lines(content_lines(load_content(CONTENT_DIR)), CASTING)
KEYS = {line.line.ref: key_for(ENGINES[line.voice], line.line.text, line.take) for line in CAST}
REFS = ["b1", "b2", "b3", "b4", "ex3"]


@pytest.fixture
def clips(tmp_path: Path) -> Path:
    """A clips folder that holds every clip of the fixture cast, as content/audio does."""
    folder = tmp_path / "content" / "audio"
    report = render_cast(CAST, ENGINES, folder)
    assert report.failed == []
    return folder


@pytest.fixture
def store_dir(tmp_path: Path) -> Path:
    return tmp_path / "store"


@pytest.fixture
def store(store_dir: Path) -> AudioStore:
    """An empty store that is not the clips folder and not a local one, as a
    bucket would be. It keeps its clips in `store_dir`."""
    return Watched(LocalAudioStore(store_dir, BASE))


def files(folder: Path) -> dict[str, bytes]:
    """The clips in a folder; a folder that is not there holds none."""
    return {path.name: path.read_bytes() for path in folder.iterdir()} if folder.exists() else {}


class Watched:
    """A store that notes what it is asked, and can fail the way a bucket does."""

    def __init__(self, inner: AudioStore, fail_get: Exception | None = None) -> None:
        self.inner = inner
        self.fail_get = fail_get
        self.gets: list[str] = []
        self.puts: list[tuple[str, bytes, str]] = []

    def exists(self, key: str) -> bool:
        return self.inner.exists(key)

    def get(self, key: str) -> tuple[bytes, str] | None:
        self.gets.append(key)
        if self.fail_get is not None:
            raise self.fail_get
        return self.inner.get(key)

    def put(self, key: str, data: bytes, content_type: str) -> None:
        self.puts.append((key, data, content_type))
        self.inner.put(key, data, content_type)

    def url(self, key: str) -> str:
        return self.inner.url(key)


# Planning


def test_the_fixture_cast_is_what_these_tests_assume():
    assert [line.line.ref for line in CAST] == REFS
    assert KEYS["b4"] == KEYS["ex3"] and len(set(KEYS.values())) == 4


def test_a_clean_plan_has_the_url_and_the_text_of_every_cast_line(clips: Path, store: AudioStore):
    plan = plan_audio(CAST, ENGINES, clips, store, database_is_local=False)

    assert plan.problems == []
    assert plan.urls == {(SLUG, ref): f"{BASE}/{KEYS[ref]}" for ref in REFS}
    assert plan.texts == {(SLUG, line.line.ref): line.line.text for line in CAST}


def test_a_clip_the_store_lacks_is_listed_once_however_many_lines_share_it(clips: Path, store: AudioStore):
    plan = plan_audio(CAST, ENGINES, clips, store, database_is_local=False)

    assert plan.copy == [KEYS["b1"], KEYS["b2"], KEYS["b3"], KEYS["b4"]]


def test_a_clip_the_store_already_holds_is_not_copied_again(clips: Path, store: AudioStore):
    for ref in ("b1", "b4"):
        store.put(KEYS[ref], (clips / KEYS[ref]).read_bytes(), "audio/wav")

    plan = plan_audio(CAST, ENGINES, clips, store, database_is_local=False)

    assert plan.problems == []
    assert plan.copy == [KEYS["b2"], KEYS["b3"]]
    assert len(plan.urls) == 5


def test_a_store_that_serves_the_clips_folder_itself_has_nothing_to_copy(clips: Path):
    """Production: AUDIO_STORE=local with AUDIO_LOCAL_DIR unset reads content/audio in the image."""
    plan = plan_audio(CAST, ENGINES, clips, LocalAudioStore(clips, BASE), database_is_local=False)

    assert (plan.problems, plan.copy) == ([], [])
    assert len(plan.urls) == 5


def test_the_key_is_the_one_of_the_lines_voice_and_take(tmp_path: Path, store: AudioStore):
    line = Line(lesson="aralin", ref="b1", kind="beat", speaker=None, text="Isa.")
    retake = [CastLine(line=line, voice="lalaki", take=2)]
    folder = tmp_path / "clips"
    render_cast(retake, ENGINES, folder)
    key = key_for(FakeTTS(voice="lalaki"), "Isa.", 2)
    assert list(files(folder)) == [key]

    plan = plan_audio(retake, ENGINES, folder, store, database_is_local=False)

    assert (plan.problems, plan.copy) == ([], [key])
    assert plan.urls == {("aralin", "b1"): f"{BASE}/{key}"}
    # The first take of the same line, or the other voice, is another clip, and it is not there.
    for other in (CastLine(line=line, voice="lalaki", take=1), CastLine(line=line, voice="babae", take=2)):
        assert plan_audio([other], ENGINES, folder, store, database_is_local=False).urls == {}


def test_an_empty_cast_is_an_empty_plan(clips: Path, store: AudioStore):
    plan = plan_audio([], ENGINES, clips, store, database_is_local=False)

    assert plan == AudioPlan(urls={}, texts={}, copy=[], problems=[])


def test_a_clip_that_is_not_in_the_folder_is_a_problem_that_names_the_line(clips: Path, store: AudioStore):
    (clips / KEYS["b2"]).unlink()

    plan = plan_audio(CAST, ENGINES, clips, store, database_is_local=False)

    assert len(plan.problems) == 1
    problem = plan.problems[0]
    assert problem.startswith(f"{SLUG}/b2: clip {KEYS['b2']} is not in {clips}")
    # And what to do about it.
    assert "render" in problem and "listen" in problem and "commit" in problem
    assert (SLUG, "b2") not in plan.urls and (SLUG, "b2") not in plan.texts
    assert sorted(ref for _, ref in plan.urls) == ["b1", "b3", "b4", "ex3"]
    assert KEYS["b2"] not in plan.copy


def test_a_missing_clip_that_two_lines_share_names_them_both(clips: Path, store: AudioStore):
    (clips / KEYS["b4"]).unlink()

    plan = plan_audio(CAST, ENGINES, clips, store, database_is_local=False)

    assert [problem.split(":")[0] for problem in plan.problems] == [f"{SLUG}/b4", f"{SLUG}/ex3"]
    assert all(KEYS["b4"] in problem for problem in plan.problems)


def test_a_folder_that_does_not_exist_names_every_line(tmp_path: Path, store: AudioStore):
    missing = tmp_path / "content" / "audio"

    plan = plan_audio(CAST, ENGINES, missing, store, database_is_local=False)

    assert [problem.split(":")[0] for problem in plan.problems] == [f"{SLUG}/{ref}" for ref in REFS]
    assert (plan.urls, plan.copy) == ({}, [])
    assert not missing.exists()


def test_a_store_that_holds_other_bytes_under_a_key_is_a_problem_and_is_not_written_over(
    clips: Path, store: AudioStore, store_dir: Path
):
    store.put(KEYS["b2"], b"RIFF an older rendering of the line", "audio/wav")

    plan = plan_audio(CAST, ENGINES, clips, store, database_is_local=False)

    assert len(plan.problems) == 1
    problem = plan.problems[0]
    assert problem.startswith(f"{SLUG}/b2: ") and KEYS["b2"] in problem
    assert "never overwritten" in problem and "take" in problem and "content/audio.yaml" in problem
    assert KEYS["b2"] not in plan.copy and (SLUG, "b2") not in plan.urls
    # Copying a plan that has a problem leaves the store exactly as it was.
    assert copy_clips(plan, clips, store) == 0
    assert files(store_dir) == {KEYS["b2"]: b"RIFF an older rendering of the line"}


@pytest.mark.parametrize(
    "base",
    ["http://localhost:8000/audio", "http://127.0.0.1:8000/audio", "http://[::1]:8000/audio", "/audio"],
)
def test_a_local_audio_url_is_refused_for_a_database_that_is_not_local(clips: Path, base: str):
    local = LocalAudioStore(clips, base)

    plan = plan_audio(CAST, ENGINES, clips, local, database_is_local=False)

    # Once, not once per line.
    assert len(plan.problems) == 1
    assert "AUDIO_BASE_URL" in plan.problems[0] and f"{base}/{KEYS['b1']}" in plan.problems[0]


@pytest.mark.parametrize(
    "base",
    [
        "https://api.example",
        "https://api.example/",
        "https://api.example/clips",
        "https://api.example/audio/v2",
        "https://api.example/myaudio",
    ],
)
def test_an_audio_url_the_api_does_not_serve_is_refused_for_a_database_that_is_not_local(
    clips: Path, base: str
):
    plan = plan_audio(CAST, ENGINES, clips, LocalAudioStore(clips, base), database_is_local=False)

    assert len(plan.problems) == 1
    assert "AUDIO_BASE_URL" in plan.problems[0] and "/audio" in plan.problems[0]
    assert LocalAudioStore(clips, base).url(KEYS["b1"]) in plan.problems[0]
    # A local database is a developer's own: nothing is asked of the URL there.
    assert (
        plan_audio(CAST, ENGINES, clips, LocalAudioStore(clips, base), database_is_local=True).problems == []
    )


@pytest.mark.parametrize(
    "base", ["https://api.example/audio", "https://api.example/audio/", "https://example.com/api/audio"]
)
def test_an_audio_url_that_ends_in_audio_is_fine(clips: Path, base: str):
    plan = plan_audio(CAST, ENGINES, clips, LocalAudioStore(clips, base), database_is_local=False)

    assert plan.problems == [] and len(plan.urls) == 5


def test_a_local_store_that_is_not_the_clips_folder_is_refused_for_a_database_that_is_not_local(
    clips: Path, store_dir: Path
):
    """A leftover AUDIO_LOCAL_DIR in production: the clips would go into the
    container's own files and vanish at the next deploy."""
    elsewhere = LocalAudioStore(store_dir, BASE)

    plan = plan_audio(CAST, ENGINES, clips, elsewhere, database_is_local=False)

    # Once, not once per line, and it names both folders and the setting.
    assert len(plan.problems) == 1
    problem = plan.problems[0]
    assert str(store_dir) in problem and str(clips) in problem and "AUDIO_LOCAL_DIR" in problem
    assert copy_clips(plan, clips, elsewhere) == 0
    assert not store_dir.exists()


def test_a_local_store_elsewhere_is_fine_for_a_local_database(clips: Path, store_dir: Path):
    plan = plan_audio(CAST, ENGINES, clips, LocalAudioStore(store_dir, BASE), database_is_local=True)

    assert plan.problems == [] and len(plan.copy) == 4


def test_the_clips_folder_under_another_spelling_is_still_the_clips_folder(clips: Path):
    spelled = clips.parent / "audio" / ".." / "audio"

    plan = plan_audio(CAST, ENGINES, clips, LocalAudioStore(spelled, BASE), database_is_local=False)

    assert (plan.problems, plan.copy) == ([], [])


def test_a_store_that_is_not_a_folder_is_not_asked_where_it_is(clips: Path, store: AudioStore):
    """A bucket keeps what it is given, so it may differ from the clips folder."""
    plan = plan_audio(CAST, ENGINES, clips, store, database_is_local=False)

    assert plan.problems == [] and len(plan.copy) == 4


def test_a_local_audio_url_is_fine_for_a_local_database(clips: Path, tmp_path: Path):
    local = LocalAudioStore(tmp_path / "store", "http://localhost:8000/audio")

    plan = plan_audio(CAST, ENGINES, clips, local, database_is_local=True)

    assert plan.problems == [] and len(plan.urls) == 5


def test_a_public_audio_url_is_fine_for_either_database(clips: Path, store: AudioStore):
    assert plan_audio(CAST, ENGINES, clips, store, database_is_local=True).problems == []
    assert plan_audio(CAST, ENGINES, clips, store, database_is_local=False).problems == []


def test_a_store_that_cannot_be_read_is_one_problem_and_planning_stops(clips: Path, store: AudioStore):
    refused = Watched(store, fail_get=RuntimeError("SignatureDoesNotMatch: the request signature is wrong"))

    plan = plan_audio(CAST, ENGINES, clips, refused, database_is_local=False)

    assert len(plan.problems) == 1
    assert "audio store" in plan.problems[0]
    assert "RuntimeError" in plan.problems[0] and "SignatureDoesNotMatch" in plan.problems[0]
    # It was asked once, for the first clip, and not again.
    assert refused.gets == [KEYS["b1"]]
    assert (plan.urls, plan.copy) == ({}, [])
    assert copy_clips(plan, clips, refused) == 0 and refused.puts == []


def test_planning_writes_nothing_and_asks_the_store_once_for_each_clip(
    clips: Path, store: AudioStore, store_dir: Path
):
    watched = Watched(store)
    before = files(clips)

    plan_audio(CAST, ENGINES, clips, watched, database_is_local=False)

    assert watched.puts == []
    assert files(store_dir) == {} and files(clips) == before
    assert watched.gets == [KEYS["b1"], KEYS["b2"], KEYS["b3"], KEYS["b4"]]


def test_planning_does_not_make_the_stores_folder(clips: Path, store_dir: Path):
    """What `bootstrap --audio --dry-run` does with a local store that was never written to."""
    plan = plan_audio(CAST, ENGINES, clips, LocalAudioStore(store_dir, BASE), database_is_local=True)

    assert plan.problems == [] and len(plan.copy) == 4
    assert not store_dir.exists()


# The store a command uses


def _settings(monkeypatch: pytest.MonkeyPatch, **given: object) -> Settings:
    for name in ("AUDIO_STORE", "AUDIO_LOCAL_DIR", "AUDIO_BASE_URL", "CONTENT_DIR"):
        monkeypatch.delenv(name, raising=False)
    return Settings(_env_file=None, **given)  # type: ignore[arg-type]


def test_with_no_folder_named_the_local_store_is_the_audio_folder_of_the_content_in_use(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
):
    settings = _settings(monkeypatch, audio_base_url=BASE)
    content = tmp_path / "other-content"

    store = store_for(settings, content)

    assert isinstance(store, LocalAudioStore)
    assert store.directory == content / "audio"
    assert store.url("abc.mp3") == f"{BASE}/abc.mp3"
    # Without a content directory of its own, a caller gets the folder of the settings.
    served = store_for(settings)
    assert isinstance(served, LocalAudioStore) and served.directory == settings.content_dir / "audio"


def test_a_local_folder_that_is_named_is_used_as_given(tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
    settings = _settings(monkeypatch, audio_local_dir=tmp_path / "named")

    store = store_for(settings, tmp_path / "other-content")

    assert isinstance(store, LocalAudioStore) and store.directory == tmp_path / "named"


def test_a_folder_named_in_the_environment_is_used_as_given(tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
    for name in ("AUDIO_STORE", "AUDIO_BASE_URL", "CONTENT_DIR"):
        monkeypatch.delenv(name, raising=False)
    monkeypatch.setenv("AUDIO_LOCAL_DIR", str(tmp_path / "named"))

    store = store_for(Settings(_env_file=None), tmp_path / "other-content")  # type: ignore[call-arg]

    assert isinstance(store, LocalAudioStore) and store.directory == tmp_path / "named"


def test_the_bucket_store_does_not_depend_on_the_content_directory(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
):
    settings = _settings(
        monkeypatch,
        audio_store="s3",
        s3_endpoint_url="https://storage.example",
        s3_bucket="audio-abc123",
        s3_access_key_id="key",
        s3_secret_access_key="secret",
        audio_base_url=BASE,
    )

    store = store_for(settings, tmp_path / "other-content")

    assert isinstance(store, S3AudioStore) and store.url("abc.mp3") == f"{BASE}/abc.mp3"


# Copying


def test_copying_puts_each_listed_clip_into_the_store(clips: Path, store: AudioStore, store_dir: Path):
    plan = plan_audio(CAST, ENGINES, clips, store, database_is_local=False)

    assert copy_clips(plan, clips, store) == 4

    assert files(store_dir) == files(clips)
    # Now the store holds them all: a second plan has nothing left to copy.
    again = plan_audio(CAST, ENGINES, clips, store, database_is_local=False)
    assert (again.problems, again.copy) == ([], [])
    assert again.urls == plan.urls
    assert copy_clips(again, clips, store) == 0


def test_a_copied_clip_carries_the_content_type_of_its_extension(tmp_path: Path, store: AudioStore):
    folder = tmp_path / "clips"
    folder.mkdir()
    (folder / "0123456789abcdef.mp3").write_bytes(b"ID3 a clip")
    (folder / "fedcba9876543210.wav").write_bytes(b"RIFF a clip")
    plan = AudioPlan(urls={}, texts={}, copy=["0123456789abcdef.mp3", "fedcba9876543210.wav"], problems=[])
    watched = Watched(store)

    assert copy_clips(plan, folder, watched) == 2

    assert watched.puts == [
        ("0123456789abcdef.mp3", b"ID3 a clip", "audio/mpeg"),
        ("fedcba9876543210.wav", b"RIFF a clip", "audio/wav"),
    ]


def test_a_plan_with_problems_copies_nothing(clips: Path, store: AudioStore, store_dir: Path):
    (clips / KEYS["b2"]).unlink()
    plan = plan_audio(CAST, ENGINES, clips, store, database_is_local=False)
    assert plan.problems and plan.copy == [KEYS["b1"], KEYS["b3"], KEYS["b4"]]

    assert copy_clips(plan, clips, store) == 0

    assert files(store_dir) == {}


# What the seed asks


def test_url_for_gives_the_planned_url_of_a_line(clips: Path, store: AudioStore):
    plan = plan_audio(CAST, ENGINES, clips, store, database_is_local=False)

    assert plan.url_for(SLUG, "b1", "May hapunan sa bahay ni Kapitan Tiago.") == f"{BASE}/{KEYS['b1']}"
    assert plan.url_for(SLUG, "ex3", "Siya si Crisostomo Ibarra.") == f"{BASE}/{KEYS['ex3']}"


def test_url_for_has_no_url_for_a_line_the_plan_does_not_know(clips: Path, store: AudioStore):
    plan = plan_audio(CAST, ENGINES, clips, store, database_is_local=False)

    assert plan.url_for(SLUG, "b9", "Isang bagong linya.") is None
    assert plan.url_for("another-lesson", "b1", "May hapunan sa bahay ni Kapitan Tiago.") is None


def test_url_for_fails_when_the_seed_reads_another_text_than_the_plan_did(clips: Path, store: AudioStore):
    plan = plan_audio(CAST, ENGINES, clips, store, database_is_local=False)

    with pytest.raises(ValueError, match=f"{SLUG}/b1") as caught:
        plan.url_for(SLUG, "b1", "Nagkaroon ng hapunan sa bahay ni Kapitan Tiago.")

    # Both texts are in the message: the clip would speak the first to a learner who reads the second.
    assert "May hapunan" in str(caught.value) and "Nagkaroon" in str(caught.value)
