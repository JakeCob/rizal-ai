"""TTS engines. Nothing here runs in the request path: audio is rendered
once, on a machine that has the model, and served as files.

- fake: a short tone per voice, take and text. For tests and development.
- voxcpm: VoxCPM2 (openbmb/VoxCPM2, Apache-2.0), the engine the owner chose
  by ear (plan 015). One engine object per voice. A voice is a reference
  clip under content/voices, and every line is spoken in the voice of that
  clip. Needs the render environment (apps/api/requirements-render.txt) and
  ffmpeg; neither is a dependency of the API.
- google: Google Cloud Text-to-Speech fil-PH Neural2 voices. Needs
  google-cloud-texttospeech and application default credentials.
"""

import array
import functools
import hashlib
import importlib.util
import io
import itertools
import json
import logging
import math
import os
import wave
from collections.abc import Buffer, Callable
from dataclasses import dataclass
from pathlib import Path
from typing import Any, Protocol

from rizalai.audio.casting import Casting, CastingError
from rizalai.audio.encode import TTSError as TTSError
from rizalai.audio.encode import to_mp3
from rizalai.config import Settings

log = logging.getLogger(__name__)

VOXCPM_REPO = "openbmb/VoxCPM2"
VOXCPM_REVISION = "7936080b41163874f38610f46f438e2c0757f9fd"

# The cut-off check follows the level of the last 10 ms, in dB against the level
# of the whole clip. The speech has ended once that level is under this.
SPEECH_ENDS_DB = -20.0
# A clip that still reached this level in the CUT_OFF_MS before its speech ended was cut.
CUT_OFF_DB = -4.0
CUT_OFF_MS = 12


class TextRefusedError(TTSError):
    """The engine would not speak this text as it is written."""


class ReferenceClipError(TTSError):
    """A voice's reference clip is missing, or is not the file its checksum names."""


class CutOffError(TTSError):
    """The rendered clip stops while the voice is still at full level."""


class TTSEngine(Protocol):
    name: str
    voice: str
    extension: str
    content_type: str

    def synthesize(self, text: str, take: int = 1) -> bytes: ...


class Synth(Protocol):
    """The model behind VoxCPMTTS: mono float32 PCM for a text, in the voice
    of a reference clip. Tests put a fake here."""

    sample_rate: int

    def speak(self, text: str, clip: Path, seed: int) -> bytes: ...


@dataclass
class FakeTTS:
    """A deterministic tone burst per voice, take and text: valid WAV, no dependencies."""

    name: str = "fake"
    voice: str = "default"
    extension: str = "wav"
    content_type: str = "audio/wav"

    def synthesize(self, text: str, take: int = 1) -> bytes:
        digest = hashlib.sha256(f"{self.voice}|{take}|{text}".encode()).digest()
        rate = 8000
        freq = 220 + int.from_bytes(digest[:4], "big") % 440
        # The phase too, so two lines that land on one pitch still differ.
        phase = 2 * math.pi * int.from_bytes(digest[4:8], "big") / 2**32
        frames = bytearray()
        for i in range(rate // 4):
            sample = int(12000 * math.sin(2 * math.pi * freq * i / rate + phase))
            frames += sample.to_bytes(2, "little", signed=True)
        buf = io.BytesIO()
        with wave.open(buf, "wb") as wav:
            wav.setnchannels(1)
            wav.setsampwidth(2)
            wav.setframerate(rate)
            wav.writeframes(bytes(frames))
        return buf.getvalue()


def voxcpm_seed(text: str, take: int) -> int:
    """The model's random seed for one take of one line. A take is the same
    sound whenever it is rendered, and another take is another reading."""
    return int.from_bytes(hashlib.sha256(f"{take}|{text}".encode()).digest()[:4], "big")


def pcm_bytes(wav: object) -> bytes:
    """The model's samples as bytes, read through the buffer protocol so that
    numpy is not imported here. Anything but one-dimensional float32 is refused."""
    if not isinstance(wav, Buffer):
        raise TTSError(f"the model returned {type(wav).__name__}, not one-dimensional float32 samples")
    view = memoryview(wav)
    if view.ndim != 1 or view.format != "f":
        raise TTSError(
            f"the model returned samples of format {view.format!r} in {view.ndim} dimensions, "
            "not one-dimensional float32"
        )
    return view.tobytes()


def _power(db: float) -> float:
    return float(10 ** (db / 10))


def is_cut_off(pcm: bytes, rate: int) -> bool:
    """True when the clip stops while the voice is still loud. The model's
    stop flag sometimes fires in the middle of the last word, and its own
    retry only catches clips that run too long.

    A word spoken to its end dies away over tens of milliseconds. So the level
    of the last 10 ms is followed millisecond by millisecond: the speech ends
    where it last falls under SPEECH_ENDS_DB, and the clip was cut when the
    level was still CUT_OFF_DB or more within the CUT_OFF_MS before that.
    Whatever comes after the speech (silence, or noise too faint to be speech)
    does not count.

    Measured on 100 rendered clips (plan 015): the three that lost the end of
    their last word reach +3.3, +2.2 and -0.1 dB, and the loudest clean ending
    reaches -6.7. A clip cut during a quiet sound passes, as a word that ends
    in a stop does, so this is one check of two: the other is comparing a
    transcript's last word with the line's."""
    samples = array.array("f", pcm)
    if not samples:
        return False
    step = max(1, rate // 1000)
    window = min(max(1, rate // 100), len(samples))
    # Running sums of the squares: the power of any stretch is one subtraction.
    sums = list(itertools.accumulate((sample * sample for sample in samples), initial=0.0))
    whole = sums[-1] / len(samples)
    if whole <= 0.0:
        return False
    # The power of the 10 ms that end at each millisecond, against the whole clip's.
    levels = [
        (sums[end] - sums[end - window]) / (window * whole) for end in range(window, len(samples) + 1, step)
    ]
    speech = [at for at, level in enumerate(levels) if level > _power(SPEECH_ENDS_DB)]
    if not speech:
        return False
    end = speech[-1]
    return max(levels[max(0, end - CUT_OFF_MS) : end + 1]) >= _power(CUT_OFF_DB)


@functools.cache
def load_voxcpm() -> Synth:  # pragma: no cover - needs the 7.5 GB model and the render environment
    """The real model, loaded once and shared by both voices. Ported from the
    script that rendered the clips the owner approved (plan 015)."""
    import torch  # type: ignore[import-not-found]

    # torch 2.16 has no torch.jit.script, and voxcpm 2.0.3 decorates one pure
    # function with it when it is imported: a stand-in that does nothing is enough.
    if not hasattr(torch.jit, "script"):
        torch.jit.script = lambda fn=None, *args, **kwargs: fn

    from huggingface_hub import snapshot_download  # type: ignore[import-not-found]
    from voxcpm import VoxCPM  # type: ignore[import-not-found]

    # The model's own config asks for bfloat16 on cuda. A copy that says
    # float32 on cpu, beside links to the weights, runs without a GPU.
    snapshot = Path(snapshot_download(VOXCPM_REPO, revision=VOXCPM_REVISION))
    model_dir = Path.home() / ".cache" / "rizalai" / "voxcpm2-fp32"
    model_dir.mkdir(parents=True, exist_ok=True)
    for source in snapshot.iterdir():
        dest = model_dir / source.name
        if source.name == "config.json":
            config = json.loads(source.read_text())
            config["dtype"] = "float32"
            config["device"] = "cpu"
            dest.write_text(json.dumps(config, indent=2))
        elif not dest.exists():
            dest.symlink_to(source.resolve())
    model = VoxCPM.from_pretrained(str(model_dir), load_denoiser=False, optimize=False, device="cpu")

    class VoxCPM2:
        sample_rate = int(model.tts_model.sample_rate)

        def speak(self, text: str, clip: Path, seed: int) -> bytes:
            # generate() takes no seed: its noise comes from torch's global generator.
            torch.manual_seed(seed)
            wav = model.generate(
                text=text,
                reference_wav_path=str(clip),
                cfg_value=2.0,
                inference_timesteps=10,
                normalize=False,  # normalizing spells digits out in English
                retry_badcase=True,
            )
            return pcm_bytes(wav)

    return VoxCPM2()


class VoxCPMTTS:
    """One voice of VoxCPM2. Making one loads nothing and reads nothing, so
    keys can be computed on a machine that has no model."""

    name = "voxcpm"
    extension = "mp3"
    content_type = "audio/mpeg"

    def __init__(
        self,
        voice: str,
        clip: Path,
        sha256: str,
        synth: Callable[[], Synth] = load_voxcpm,
        encode: Callable[[bytes, int], bytes] = to_mp3,
    ) -> None:
        # The voice is hashed into every key, so a new reference clip gives new keys.
        self.voice = f"{voice}-{sha256[:8]}"
        self._clip = clip
        self._sha256 = sha256
        self._synth = synth
        self._encode = encode

    def synthesize(self, text: str, take: int = 1) -> bytes:
        if text.lstrip().startswith("("):
            raise TextRefusedError(
                "the text starts with a parenthesis, which the model reads as a description of the voice"
            )
        self._check_clip()
        model = self._synth()
        pcm = model.speak(text, self._clip, voxcpm_seed(text, take))
        if is_cut_off(pcm, model.sample_rate):
            raise CutOffError(
                f"take {take} is cut off at the end (the voice stops while it is still loud): "
                f"add `take: {take + 1}` for this line under `lines` in content/audio.yaml"
            )
        return self._encode(pcm, model.sample_rate)

    def _check_clip(self) -> None:
        try:
            found = hashlib.sha256(self._clip.read_bytes()).hexdigest()
        except OSError as error:
            raise ReferenceClipError(f"cannot read the reference clip {self._clip}: {error}") from error
        if found != self._sha256:
            raise ReferenceClipError(
                f"the reference clip {self._clip} has sha256 {found}, "
                f"not the {self._sha256} that content/audio.yaml names"
            )


class GoogleTTS:
    name = "google"
    voice = "fil-PH-Neural2-A"
    extension = "mp3"
    content_type = "audio/mpeg"

    def __init__(self, voice: str = "fil-PH-Neural2-A") -> None:
        from google.cloud import texttospeech  # type: ignore[import-not-found]

        self._tts: Any = texttospeech
        self._client = texttospeech.TextToSpeechClient()
        self.voice = voice

    def synthesize(self, text: str, take: int = 1) -> bytes:
        tts = self._tts
        response = self._client.synthesize_speech(
            input=tts.SynthesisInput(text=text),
            voice=tts.VoiceSelectionParams(language_code="fil-PH", name=self.voice),
            audio_config=tts.AudioConfig(audio_encoding=tts.AudioEncoding.MP3),
        )
        return bytes(response.audio_content)


def voice_engines(casting: Casting, content_dir: Path) -> dict[str, TTSEngine]:
    """One engine per voice of the casting file, by the voice's name."""
    if casting.engine == "fake":
        return {name: FakeTTS(voice=name) for name in casting.voices}
    if casting.engine != "voxcpm":
        raise CastingError(f"engine: {casting.engine!r} cannot render a casting file (use voxcpm or fake)")
    engines: dict[str, TTSEngine] = {}
    for name, voice in casting.voices.items():
        if voice.clip is None or voice.sha256 is None:
            raise CastingError(f"voices.{name}: a voxcpm voice needs clip and sha256")
        engines[name] = VoxCPMTTS(name, content_dir / voice.clip, voice.sha256)
    return engines


def available_engines(settings: Settings | None, casting: Casting, content_dir: Path) -> list[TTSEngine]:
    """Every engine the bake-off can use right now. Fake is always there. The
    casting's VoxCPM voices are there when the voxcpm package is installed
    (it is looked up, not imported, so listing loads nothing) and every
    reference clip is in place. Google is there when its credentials are
    configured. No engine reads the settings; the CLI still passes them."""
    engines: list[TTSEngine] = [FakeTTS()]
    if casting.engine == "voxcpm" and importlib.util.find_spec("voxcpm") is not None:
        clips = [voice.clip for voice in casting.voices.values()]
        if all(clip is not None and (content_dir / clip).is_file() for clip in clips):
            engines += voice_engines(casting, content_dir).values()
    if os.environ.get("GOOGLE_APPLICATION_CREDENTIALS"):
        try:
            engines.append(GoogleTTS())
        except Exception as exc:  # noqa: BLE001
            log.info("google engine unavailable: %s", exc)
    return engines
