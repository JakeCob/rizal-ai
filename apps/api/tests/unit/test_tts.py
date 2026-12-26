"""Behaviors for pre-rendered audio (DECISIONS.md D12, plan 015):

- the audio key is a content hash of engine, voice, and text, so the same
  line renders once and a changed line renders again
- another take of a line has another key, and the first take's key is what
  it was before there were takes
- the fake engine returns bytes without a network, and its voice and the
  take change the sound
- the VoxCPM engine loads nothing and reads nothing when it is constructed;
  it gives the model the text, the reference clip and the seed of the take,
  and returns what the encoder made of the model's samples
- it refuses a reference clip that does not match its checksum before the
  model is called, text that starts with a parenthesis, and a clip that
  stops at full level (the error says which take to add)
- samples that are not one-dimensional float32 are refused
- every voice of the casting file gets its own engine
- the local store writes, reports existence, and yields a URL
- the bake-off renders every line with every available engine into a
  samples folder, one file per voice per line, named by engine and voice
- the engines available to it are the fake one, always; the casting's
  VoxCPM voices when the voxcpm package is installed (looked up, never
  imported) and every reference clip is there; and Google with credentials
- `rizalai render-audio` renders the cast into a folder (the audio folder
  of the content directory unless told otherwise), prints what it rendered,
  skipped and could not render, names each failed line with the reason, and
  exits 1 when a line failed; it asks for no audio store and no database
- a mistake in the casting file is printed as it is, without a traceback
"""

import array
import hashlib
import inspect
import math
import shutil
import sys
from pathlib import Path

import pytest

from rizalai import cli
from rizalai.audio import encode
from rizalai.audio.casting import Casting, CastingError, CastLine, Line, Voice, load_casting
from rizalai.audio.encode import EncodeError
from rizalai.audio.engines import (
    CutOffError,
    FakeTTS,
    GoogleTTS,
    ReferenceClipError,
    TextRefusedError,
    TTSError,
    VoxCPMTTS,
    available_engines,
    is_cut_off,
    pcm_bytes,
    voice_engines,
    voxcpm_seed,
)
from rizalai.audio.render import RenderReport, audio_key, bakeoff, key_for
from rizalai.audio.store import LocalAudioStore

CONTENT_DIR = Path(__file__).resolve().parents[1] / "fixtures" / "content"
REAL_CONTENT_DIR = Path(__file__).resolve().parents[3].parent / "content"

FIRST_LINE = "Pumasok sa sala si Kapitan Tiago kasama ang isang binata."
RATE = 48000
CLIP = b"RIFF a reference clip"
CLIP_SHA = hashlib.sha256(CLIP).hexdigest()


def tone(seconds: float, rate: int = RATE) -> array.array:
    """A 220 Hz tone at 0.3 of full scale."""
    step = 2 * math.pi * 220 / rate
    return array.array("f", (0.3 * math.sin(step * i) for i in range(int(rate * seconds))))


def zeros(seconds: float, rate: int = RATE) -> array.array:
    return array.array("f", bytes(4 * int(rate * seconds)))


def faded(samples: array.array, seconds: float, rate: int = RATE) -> array.array:
    """The same samples, falling in a straight line to nothing over the last `seconds`."""
    out = array.array("f", samples)
    length = int(rate * seconds)
    for k in range(length):
        out[len(out) - length + k] *= 1 - (k + 1) / length
    return out


STOPS_DEAD = tone(1.0) + zeros(0.1)
FADES_OUT = faded(tone(1.0), 0.05) + zeros(0.1)


class FakeSynth:
    """Stands in for the model: records what it is asked, answers with the samples it was given."""

    def __init__(self, samples: array.array, sample_rate: int = RATE) -> None:
        self.samples = samples
        self.sample_rate = sample_rate
        self.asked: list[tuple[str, Path, int]] = []
        self.loaded = 0

    def load(self) -> "FakeSynth":
        self.loaded += 1
        return self

    def speak(self, text: str, clip: Path, seed: int) -> bytes:
        self.asked.append((text, clip, seed))
        return self.samples.tobytes()


class FakeEncode:
    """Stands in for the encoder: records the samples and the rate it gets."""

    def __init__(self) -> None:
        self.got: list[tuple[bytes, int]] = []

    def __call__(self, pcm: bytes, rate: int) -> bytes:
        self.got.append((pcm, rate))
        return b"ID3 the encoded clip"


@pytest.fixture
def clip(tmp_path: Path) -> Path:
    path = tmp_path / "voices" / "lalaki.wav"
    path.parent.mkdir()
    path.write_bytes(CLIP)
    return path


# Keys


def test_audio_key_is_content_hash():
    a = audio_key("fake", "default", "Pumasok sa sala si Kapitan Tiago.")
    assert a == audio_key("fake", "default", "Pumasok sa sala si Kapitan Tiago.")
    assert a != audio_key("fake", "default", "Pumasok sa sala si Kapitan Tiago")
    assert a != audio_key("mms", "default", "Pumasok sa sala si Kapitan Tiago.")
    assert a.endswith(".wav") and len(a) == 16 + 4


def test_the_first_takes_key_is_what_it_was_before_there_were_takes():
    # These three were computed with the code as it stood before plan 015.
    # Clips are cached for a year under their key, so they must never drift.
    assert audio_key("fake", "default", "Pumasok sa sala si Kapitan Tiago.") == "5b108f6bd1264389.wav"
    assert audio_key("voxcpm", "babae-a6d68e84", FIRST_LINE, "mp3") == "6d5e8c0343680fb9.mp3"
    assert key_for(FakeTTS(), "Kumain kayo sa amin bukas.") == "879bd8d985f69fb4.wav"


def test_naming_the_first_take_changes_nothing():
    assert audio_key("fake", "default", "Pumasok sa sala si Kapitan Tiago.", take=1) == "5b108f6bd1264389.wav"
    assert key_for(FakeTTS(), "Kumain kayo sa amin bukas.", 1) == "879bd8d985f69fb4.wav"


def test_another_take_of_a_line_has_another_key():
    first = audio_key("fake", "default", "Isa.")
    second = audio_key("fake", "default", "Isa.", take=2)
    third = audio_key("fake", "default", "Isa.", "mp3", 3)
    assert len({first[:16], second[:16], third[:16]}) == 3
    assert second == hashlib.sha256(b"fake|default|Isa.|take=2").hexdigest()[:16] + ".wav"
    assert third.endswith(".mp3")


def test_an_engines_key_has_its_name_voice_and_extension_and_the_take():
    engine = FakeTTS(voice="lalaki")
    assert key_for(engine, "Isa.") == audio_key("fake", "lalaki", "Isa.", "wav")
    assert key_for(engine, "Isa.", 2) == audio_key("fake", "lalaki", "Isa.", "wav", take=2)
    assert key_for(engine, "Isa.", take=2) != key_for(engine, "Isa.")


# The fake engine


def test_fake_engine_renders_bytes_deterministically():
    engine = FakeTTS()
    out = engine.synthesize("Kumain kayo sa amin bukas.")
    assert out.startswith(b"RIFF")
    assert out == engine.synthesize("Kumain kayo sa amin bukas.")
    assert engine.name == "fake" and engine.extension == "wav"


def test_the_fake_engines_voice_and_take_change_the_sound():
    text = "Kumain kayo sa amin bukas."
    lalaki, babae = FakeTTS(voice="lalaki"), FakeTTS(voice="babae")
    sounds = [
        lalaki.synthesize(text),
        babae.synthesize(text),
        lalaki.synthesize(text, take=2),
        lalaki.synthesize(text, take=3),
        babae.synthesize(text, take=2),
        lalaki.synthesize("Kumain kayo sa amin."),
    ]
    assert len(set(sounds)) == len(sounds)
    assert all(sound.startswith(b"RIFF") for sound in sounds)
    assert lalaki.synthesize(text, take=1) == sounds[0]
    assert FakeTTS(voice="lalaki").synthesize(text, take=2) == sounds[2]


@pytest.mark.parametrize("engine", [FakeTTS, VoxCPMTTS, GoogleTTS])
def test_every_engine_takes_a_take_and_the_first_is_the_default(engine: type):
    take = inspect.signature(engine.synthesize).parameters["take"]
    assert take.default == 1


# Seeds, samples and the cut-off check


def test_the_seed_of_the_first_content_line_is_pinned():
    assert voxcpm_seed(FIRST_LINE, 1) == 889665100


def test_another_take_or_another_text_gives_another_seed():
    seeds = {voxcpm_seed(FIRST_LINE, 1), voxcpm_seed(FIRST_LINE, 2), voxcpm_seed(FIRST_LINE + " ", 1)}
    assert len(seeds) == 3
    assert all(0 <= seed < 2**32 for seed in seeds)


def test_float32_samples_become_their_bytes():
    samples = array.array("f", [0.0, 0.5, -0.25])
    assert pcm_bytes(samples) == samples.tobytes()
    assert pcm_bytes(array.array("f")) == b""


NOT_FLOAT32_SAMPLES = {
    "float64": array.array("d", [0.0, 0.5]),
    "int16": array.array("h", [0, 1]),
    "two-dimensional": memoryview(array.array("f", [0.0] * 4)).cast("B").cast("f", shape=[2, 2]),
    "bytes": b"\x00\x00\x00\x00",
    "list": [0.0, 0.5],
    "nothing": None,
}


@pytest.mark.parametrize("wav", NOT_FLOAT32_SAMPLES.values(), ids=NOT_FLOAT32_SAMPLES.keys())
def test_anything_but_one_dimensional_float32_is_refused(wav: object):
    with pytest.raises(TTSError, match="float32"):
        pcm_bytes(wav)


def test_a_clip_that_stops_at_full_level_is_cut_off():
    assert is_cut_off(STOPS_DEAD.tobytes(), RATE) is True
    assert is_cut_off(tone(1.0).tobytes(), RATE) is True  # no silence after it at all


def test_a_clip_that_fades_out_is_not_cut_off():
    assert is_cut_off(FADES_OUT.tobytes(), RATE) is False
    assert is_cut_off(faded(tone(1.0), 0.05).tobytes(), RATE) is False


def test_silence_is_not_cut_off():
    assert is_cut_off(zeros(1.0).tobytes(), RATE) is False
    assert is_cut_off(b"", RATE) is False


def test_sound_too_faint_to_hear_after_the_stop_does_not_hide_it():
    hiss = array.array("f", [0.00005, -0.00005] * (RATE // 20))
    assert is_cut_off((tone(1.0) + hiss).tobytes(), RATE) is True


def test_a_clip_shorter_than_the_window_is_judged_on_all_it_has():
    assert is_cut_off((tone(0.005) + zeros(0.1)).tobytes(), RATE) is True
    assert is_cut_off(tone(0.005).tobytes(), RATE) is True


def test_faint_noise_after_the_stop_does_not_hide_it():
    # The first take of noli-the-town b7 lost its last vowel and went on as
    # room noise, far too faint to be speech but not silence.
    noise = array.array("f", [0.0008, -0.0008] * (RATE // 20))
    assert is_cut_off((tone(1.0) + zeros(0.06) + noise).tobytes(), RATE) is True
    assert is_cut_off((FADES_OUT + noise).tobytes(), RATE) is False


def test_the_stop_is_found_wherever_it_falls_between_two_windows():
    # The level is followed millisecond by millisecond, so no stop hides in a window.
    for extra in (0.0003, 0.0037, 0.0071, 0.0099):
        assert is_cut_off((tone(1.0 + extra) + zeros(0.1)).tobytes(), RATE) is True


def test_a_word_that_ends_on_a_soft_sound_is_not_cut_off():
    # A fifth of the level for 30 ms, as a closing consonant would be, then nothing.
    soft = array.array("f", (sample / 5 for sample in tone(0.03)))
    assert is_cut_off((tone(1.0) + soft + zeros(0.1)).tobytes(), RATE) is False


def test_the_window_is_10_ms_at_the_clips_own_rate():
    # 50 ms of fade is five windows at 8 kHz. Read as 48 kHz it would be less
    # than one, and the full level before the fade would count as the ending.
    slow = faded(tone(1.0, rate=8000), 0.05, rate=8000) + zeros(0.1, rate=8000)
    assert is_cut_off(slow.tobytes(), 8000) is False
    assert is_cut_off(slow.tobytes(), 48000) is True


# The VoxCPM engine


def test_constructing_the_voxcpm_engine_loads_no_model_and_reads_no_file():
    def never() -> FakeSynth:
        raise AssertionError("the model was loaded")

    engine = VoxCPMTTS("lalaki", Path("/nowhere/voices/lalaki.wav"), CLIP_SHA, synth=never)

    assert (engine.name, engine.extension, engine.content_type) == ("voxcpm", "mp3", "audio/mpeg")
    assert engine.voice == f"lalaki-{CLIP_SHA[:8]}"
    # So a key can be computed on a machine that has neither the model nor the clip.
    assert key_for(engine, FIRST_LINE) == audio_key("voxcpm", f"lalaki-{CLIP_SHA[:8]}", FIRST_LINE, "mp3")
    # The defaults are the real model and the real encoder, and neither is touched yet.
    assert VoxCPMTTS("lalaki", Path("/nowhere/voices/lalaki.wav"), CLIP_SHA).voice == engine.voice


def test_a_new_reference_clip_gives_the_voice_a_new_name():
    first = VoxCPMTTS("lalaki", Path("lalaki.wav"), CLIP_SHA)
    second = VoxCPMTTS("lalaki", Path("lalaki.wav"), hashlib.sha256(b"another clip").hexdigest())
    assert first.voice != second.voice


def test_the_model_gets_the_text_the_clip_and_the_seed_and_the_encoder_gets_its_samples(clip: Path):
    synth, encoder = FakeSynth(FADES_OUT), FakeEncode()
    engine = VoxCPMTTS("lalaki", clip, CLIP_SHA, synth=synth.load, encode=encoder)

    assert engine.synthesize(FIRST_LINE) == b"ID3 the encoded clip"

    assert synth.asked == [(FIRST_LINE, clip, 889665100)]
    assert encoder.got == [(FADES_OUT.tobytes(), RATE)]


def test_another_take_is_spoken_with_another_seed(clip: Path):
    synth = FakeSynth(FADES_OUT)
    engine = VoxCPMTTS("lalaki", clip, CLIP_SHA, synth=synth.load, encode=FakeEncode())

    engine.synthesize(FIRST_LINE, take=2)
    engine.synthesize(FIRST_LINE, 1)

    assert [seed for _, _, seed in synth.asked] == [voxcpm_seed(FIRST_LINE, 2), 889665100]
    assert synth.asked[0][2] != synth.asked[1][2]


def test_the_models_own_sample_rate_is_used_for_the_check_and_the_encoder(clip: Path):
    slow = faded(tone(1.0, rate=8000), 0.05, rate=8000) + zeros(0.1, rate=8000)
    synth, encoder = FakeSynth(slow, sample_rate=8000), FakeEncode()
    engine = VoxCPMTTS("lalaki", clip, CLIP_SHA, synth=synth.load, encode=encoder)

    engine.synthesize(FIRST_LINE)

    assert encoder.got == [(slow.tobytes(), 8000)]


def test_a_reference_clip_that_is_not_the_checksums_file_fails_before_the_model_is_called(clip: Path):
    synth, encoder = FakeSynth(FADES_OUT), FakeEncode()
    engine = VoxCPMTTS("lalaki", clip, CLIP_SHA, synth=synth.load, encode=encoder)
    clip.write_bytes(b"RIFF another recording")

    with pytest.raises(ReferenceClipError) as caught:
        engine.synthesize(FIRST_LINE)

    assert str(clip) in str(caught.value)
    assert CLIP_SHA in str(caught.value)
    assert synth.loaded == 0 and synth.asked == [] and encoder.got == []


def test_a_missing_reference_clip_fails_before_the_model_is_called(tmp_path: Path):
    synth = FakeSynth(FADES_OUT)
    missing = tmp_path / "voices" / "lalaki.wav"
    engine = VoxCPMTTS("lalaki", missing, CLIP_SHA, synth=synth.load, encode=FakeEncode())

    with pytest.raises(ReferenceClipError, match="lalaki.wav"):
        engine.synthesize(FIRST_LINE)

    assert synth.loaded == 0


@pytest.mark.parametrize("text", ["(galit) Umalis ka!", "(", "  (pabulong) Halika."])
def test_text_that_starts_with_a_parenthesis_is_refused(tmp_path: Path, text: str):
    synth = FakeSynth(FADES_OUT)
    # The clip is missing too: the text is refused before anything is read.
    engine = VoxCPMTTS("lalaki", tmp_path / "lalaki.wav", CLIP_SHA, synth=synth.load, encode=FakeEncode())

    with pytest.raises(TextRefusedError, match="parenthesis"):
        engine.synthesize(text)

    assert synth.loaded == 0


def test_a_parenthesis_inside_the_text_is_spoken(clip: Path):
    synth = FakeSynth(FADES_OUT)
    engine = VoxCPMTTS("lalaki", clip, CLIP_SHA, synth=synth.load, encode=FakeEncode())

    engine.synthesize("Umalis ka (ngayon din)!")

    assert [text for text, _, _ in synth.asked] == ["Umalis ka (ngayon din)!"]


def test_a_clip_that_is_cut_off_is_refused_and_the_error_names_the_take_to_add(clip: Path):
    synth, encoder = FakeSynth(STOPS_DEAD), FakeEncode()
    engine = VoxCPMTTS("lalaki", clip, CLIP_SHA, synth=synth.load, encode=encoder)

    with pytest.raises(CutOffError) as first:
        engine.synthesize(FIRST_LINE)
    with pytest.raises(CutOffError) as second:
        engine.synthesize(FIRST_LINE, take=2)

    assert "take: 2" in str(first.value) and "content/audio.yaml" in str(first.value)
    assert "take: 3" in str(second.value)
    assert len(synth.asked) == 2 and encoder.got == []


def test_what_the_encoder_refuses_is_the_lines_failure(clip: Path):
    def refuse(pcm: bytes, rate: int) -> bytes:
        raise EncodeError("the clip is silent, so there is nothing to level")

    engine = VoxCPMTTS("lalaki", clip, CLIP_SHA, synth=FakeSynth(FADES_OUT).load, encode=refuse)

    with pytest.raises(TTSError, match="silent"):
        engine.synthesize(FIRST_LINE)


@pytest.mark.parametrize("error", [TextRefusedError, ReferenceClipError, CutOffError, EncodeError])
def test_everything_a_line_can_fail_with_is_one_family(error: type[Exception]):
    assert issubclass(error, TTSError)
    assert TTSError is encode.TTSError


# One engine per voice


def test_every_voice_of_the_fixture_casting_gets_a_fake_engine_of_its_own():
    engines = voice_engines(load_casting(CONTENT_DIR), CONTENT_DIR)

    assert sorted(engines) == ["babae", "lalaki"]
    assert all(isinstance(engine, FakeTTS) for engine in engines.values())
    assert {name: engine.voice for name, engine in engines.items()} == {"babae": "babae", "lalaki": "lalaki"}
    assert engines["babae"].synthesize("Isa.") != engines["lalaki"].synthesize("Isa.")


def test_every_voice_of_the_real_casting_gets_a_voxcpm_engine_named_for_its_clip():
    engines = voice_engines(load_casting(REAL_CONTENT_DIR), REAL_CONTENT_DIR)

    assert {name: (engine.name, engine.voice) for name, engine in engines.items()} == {
        "lalaki": ("voxcpm", "lalaki-0abd4748"),
        "babae": ("voxcpm", "babae-a6d68e84"),
        "tagapagsalaysay": ("voxcpm", "tagapagsalaysay-77585f8d"),
    }
    assert all(engine.extension == "mp3" for engine in engines.values())


def test_a_voxcpm_voice_reads_its_clip_from_the_content_folder(tmp_path: Path, clip: Path):
    wrong = hashlib.sha256(b"not this clip").hexdigest()
    casting = Casting(
        engine="voxcpm",
        narrator="lalaki",
        voices={"lalaki": Voice(clip="voices/lalaki.wav", sha256=wrong)},
        speakers={},
        lines={},
    )

    engines = voice_engines(casting, tmp_path)
    # No model is loaded on the way: the clip is checked first, and it is not the file the checksum names.
    with pytest.raises(ReferenceClipError) as caught:
        engines["lalaki"].synthesize(FIRST_LINE)

    assert engines["lalaki"].voice == f"lalaki-{wrong[:8]}"
    assert str(clip) in str(caught.value) and CLIP_SHA in str(caught.value)


def test_an_engine_that_cannot_render_a_casting_file_is_named():
    casting = Casting(engine="google", narrator="a", voices={"a": Voice()}, speakers={}, lines={})
    with pytest.raises(CastingError, match="google"):
        voice_engines(casting, CONTENT_DIR)


def test_a_voxcpm_voice_without_a_clip_is_named():
    casting = Casting(
        engine="voxcpm", narrator="a", voices={"a": Voice(sha256=CLIP_SHA)}, speakers={}, lines={}
    )
    with pytest.raises(CastingError, match="voices.a"):
        voice_engines(casting, CONTENT_DIR)


# The store and the bake-off


def test_local_store_put_exists_url(tmp_path: Path):
    store = LocalAudioStore(tmp_path, base_url="/audio")
    assert store.exists("abc.wav") is False
    store.put("abc.wav", b"RIFF....", content_type="audio/wav")
    assert store.exists("abc.wav") is True
    assert store.url("abc.wav") == "/audio/abc.wav"
    assert (tmp_path / "abc.wav").read_bytes() == b"RIFF...."


def test_bakeoff_writes_one_file_per_voice_per_line(tmp_path: Path):
    engines = [FakeTTS(voice="lalaki"), FakeTTS(voice="babae"), FakeTTS(name="fake2")]
    written = bakeoff(["Isa.", "Dalawa."], engines, tmp_path)
    assert len(written) == 6
    names = sorted(p.name for p in tmp_path.iterdir())
    assert names == [
        "fake-babae-01.wav",
        "fake-babae-02.wav",
        "fake-lalaki-01.wav",
        "fake-lalaki-02.wav",
        "fake2-default-01.wav",
        "fake2-default-02.wav",
    ]
    assert sorted(p.name for p in written) == names
    assert (tmp_path / "fake-lalaki-02.wav").read_bytes() == FakeTTS(voice="lalaki").synthesize("Dalawa.")
    assert (tmp_path / "README.md").exists() is False


# The engines the bake-off can use

VOXCPM_VOICES = {
    "babae": Voice(clip="voices/babae.wav", sha256="a" * 64),
    "lalaki": Voice(clip="voices/lalaki.wav", sha256="b" * 64),
}
VOXCPM_CASTING = Casting(engine="voxcpm", narrator="babae", voices=VOXCPM_VOICES, speakers={}, lines={})
FAKE_CASTING = Casting(
    engine="fake", narrator="babae", voices={"babae": Voice(), "lalaki": Voice()}, speakers={}, lines={}
)
JUST_FAKE = [("fake", "default")]


def engines_of(casting: Casting, content_dir: Path) -> list[tuple[str, str]]:
    return [(engine.name, engine.voice) for engine in available_engines(None, casting, content_dir)]


@pytest.fixture(autouse=True)
def no_google_credentials(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delenv("GOOGLE_APPLICATION_CREDENTIALS", raising=False)


@pytest.fixture
def voxcpm_installed(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    """A voxcpm package that can be found, and that fails when anything imports it."""
    package = tmp_path / "site-packages" / "voxcpm"
    package.mkdir(parents=True)
    (package / "__init__.py").write_text('raise RuntimeError("voxcpm was imported")\n', encoding="utf-8")
    monkeypatch.delitem(sys.modules, "voxcpm", raising=False)
    monkeypatch.syspath_prepend(str(package.parent))


@pytest.fixture
def voxcpm_missing(monkeypatch: pytest.MonkeyPatch) -> None:
    """No voxcpm package, whatever this environment has installed."""
    monkeypatch.setitem(sys.modules, "voxcpm", None)


@pytest.fixture
def voices(tmp_path: Path) -> Path:
    """A content folder that holds both reference clips of VOXCPM_CASTING."""
    content = tmp_path / "content"
    (content / "voices").mkdir(parents=True)
    for voice in VOXCPM_VOICES.values():
        assert voice.clip is not None
        (content / voice.clip).write_bytes(CLIP)
    return content


def test_the_fake_engine_is_always_available(tmp_path: Path, voxcpm_missing: None):
    assert engines_of(FAKE_CASTING, tmp_path) == JUST_FAKE
    assert engines_of(VOXCPM_CASTING, tmp_path) == JUST_FAKE


def test_the_castings_voxcpm_voices_are_available_with_the_package_and_the_clips(
    voices: Path, voxcpm_installed: None
):
    found = available_engines(None, VOXCPM_CASTING, voices)

    assert [(engine.name, engine.voice) for engine in found] == [
        *JUST_FAKE,
        ("voxcpm", "babae-aaaaaaaa"),
        ("voxcpm", "lalaki-bbbbbbbb"),
    ]
    assert all(isinstance(engine, VoxCPMTTS) for engine in found[1:])
    # The package was looked up, not imported: listing the engines loads nothing.
    assert "voxcpm" not in sys.modules


def test_without_the_voxcpm_package_its_voices_are_left_out(voices: Path, voxcpm_missing: None):
    assert engines_of(VOXCPM_CASTING, voices) == JUST_FAKE


def test_with_a_reference_clip_missing_the_voxcpm_voices_are_left_out(voices: Path, voxcpm_installed: None):
    (voices / "voices" / "lalaki.wav").unlink()

    assert engines_of(VOXCPM_CASTING, voices) == JUST_FAKE


def test_a_voxcpm_voice_that_names_no_clip_is_left_out_too(voices: Path, voxcpm_installed: None):
    nameless = Casting(
        engine="voxcpm", narrator="babae", voices={"babae": Voice(sha256="a" * 64)}, speakers={}, lines={}
    )

    assert engines_of(nameless, voices) == JUST_FAKE


def test_a_casting_for_the_fake_engine_offers_no_voxcpm_voice(voices: Path, voxcpm_installed: None):
    assert engines_of(FAKE_CASTING, voices) == JUST_FAKE


def test_an_engine_that_cannot_be_made_is_left_out(
    monkeypatch: pytest.MonkeyPatch, tmp_path: Path, voxcpm_missing: None
):
    # Credentials that lead nowhere: the Google engine fails to start and is not offered.
    monkeypatch.setenv("GOOGLE_APPLICATION_CREDENTIALS", str(tmp_path / "no-such-key.json"))

    assert engines_of(FAKE_CASTING, tmp_path) == JUST_FAKE


# The commands


def _line(ref: str, text: str) -> CastLine:
    line = Line(lesson="scaffold-placeholder", ref=ref, kind="beat", speaker=None, text=text)
    return CastLine(line=line, voice="babae", take=1)


def test_a_render_report_says_what_was_done_and_names_each_failed_line():
    clean = RenderReport(rendered=3, skipped=67)
    failed = RenderReport(
        rendered=1,
        skipped=2,
        failed=[(_line("b2", "Isa."), "the clip is cut off"), (_line("ex3", "Dalawa."), "too loud")],
    )

    assert clean.summary() == "rendered 3, skipped 67, failed 0"
    assert failed.summary().splitlines() == [
        "rendered 1, skipped 2, failed 2",
        "scaffold-placeholder/b2: the clip is cut off",
        "scaffold-placeholder/ex3: too loud",
    ]


def test_render_audio_renders_the_cast_into_the_folder_and_skips_what_is_there(
    tmp_path: Path, capsys: pytest.CaptureFixture[str]
):
    out = tmp_path / "clips"
    command = ["render-audio", "--content-dir", str(CONTENT_DIR), "--out", str(out)]

    assert cli.main(command) == 0
    # Five lines and four clips: the listen_tap is the whole of the fourth beat, in the same voice.
    assert capsys.readouterr().out.splitlines() == ["rendered 4, skipped 1, failed 0"]
    engines = voice_engines(load_casting(CONTENT_DIR), CONTENT_DIR)
    assert (out / key_for(engines["babae"], "May hapunan sa bahay ni Kapitan Tiago.")).is_file()
    assert (out / key_for(engines["lalaki"], "Siya si Crisostomo Ibarra.")).is_file()
    assert len(list(out.iterdir())) == 4

    assert cli.main(command) == 0
    assert capsys.readouterr().out.splitlines() == ["rendered 0, skipped 5, failed 0"]


def test_render_audio_writes_to_the_audio_folder_of_the_content_directory(tmp_path: Path):
    content = tmp_path / "content"
    shutil.copytree(CONTENT_DIR, content)

    assert cli.main(["render-audio", "--content-dir", str(content)]) == 0

    assert len(list((content / "audio").iterdir())) == 4


def test_render_audio_asks_for_no_audio_store_and_no_database(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
):
    def forbidden(*args: object, **kwargs: object) -> None:
        raise AssertionError("render-audio must not ask for this")

    for name in ("store_for", "get_session_factory", "dispose_engine"):
        monkeypatch.setattr(cli, name, forbidden)

    assert (
        cli.main(["render-audio", "--content-dir", str(CONTENT_DIR), "--out", str(tmp_path / "clips")]) == 0
    )


def test_render_audio_names_a_refused_line_renders_the_rest_and_exits_1(
    tmp_path: Path, capsys: pytest.CaptureFixture[str], monkeypatch: pytest.MonkeyPatch
):
    class Refusing(FakeTTS):
        def synthesize(self, text: str, take: int = 1) -> bytes:
            if text == "Marami ang bisita ngayong gabi.":
                raise CutOffError("the clip stops at full level; add take: 2 for this line")
            return super().synthesize(text, take)

    def refusing_voices(casting: Casting, content_dir: Path) -> dict[str, FakeTTS]:
        return {name: Refusing(voice=name) for name in casting.voices}

    monkeypatch.setattr(cli, "voice_engines", refusing_voices)
    out = tmp_path / "clips"

    assert cli.main(["render-audio", "--content-dir", str(CONTENT_DIR), "--out", str(out)]) == 1

    assert capsys.readouterr().out.splitlines() == [
        "rendered 3, skipped 1, failed 1",
        "scaffold-placeholder/b2: the clip stops at full level; add take: 2 for this line",
    ]
    assert len(list(out.iterdir())) == 3


def test_a_mistake_in_the_casting_file_is_printed_without_a_traceback(tmp_path: Path):
    content = tmp_path / "content"
    shutil.copytree(CONTENT_DIR, content)
    casting_file = content / "audio.yaml"
    casting_file.write_text(
        casting_file.read_text(encoding="utf-8").replace("Kapitan Tiago: lalaki", "Kapitan Tiago: tenor"),
        encoding="utf-8",
    )

    with pytest.raises(SystemExit) as stopped:
        cli.main(["render-audio", "--content-dir", str(content)])

    # SystemExit with a message: Python prints it and exits 1. It names the mistake.
    assert isinstance(stopped.value.code, str) and "tenor" in stopped.value.code
    assert not (content / "audio").exists()


def test_the_bakeoff_command_renders_the_first_lines_with_every_available_engine(
    tmp_path: Path, capsys: pytest.CaptureFixture[str], voxcpm_missing: None
):
    out = tmp_path / "samples"

    assert (
        cli.main(["tts-bakeoff", "--content-dir", str(CONTENT_DIR), "--out", str(out), "--lines", "2"]) == 0
    )

    assert sorted(path.name for path in out.iterdir()) == ["fake-default-01.wav", "fake-default-02.wav"]
    printed = capsys.readouterr().out
    assert (
        "May hapunan sa bahay ni Kapitan Tiago." in printed and "Marami ang bisita ngayong gabi." in printed
    )
    assert "Dumating ang isang binata." not in printed
