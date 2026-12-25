"""Level a rendered clip and encode it as MP3 (plan 015, decision 4).

Every clip goes through one fixed ffmpeg chain, so the two voices sound
equally loud and the same samples always give the same bytes:

- one gain that brings the clip to -16 LUFS
- a hard ceiling at -3 dBFS, which flattens the few spikes the gain pushes
  past it and leaves everything else as it was
- a 10 ms fade at the end and 150 ms of silence after it
- mono 48 kHz MP3 at 128 kbit/s, with no Xing frame (so a pipe and a file
  give the same bytes) and a comment that says the speech is AI-generated

MP3 encoding can lift a peak above the ceiling. When the decoded MP3 would
pass full scale, the clip is encoded again with the ceiling one step lower.

ffmpeg is needed to render audio and never to serve it, so the API does not
depend on it: it is looked up on PATH when a clip is encoded.
"""

import json
import math
import subprocess
from collections.abc import Callable

TARGET_LUFS = -16.0
TOLERANCE_DB = 1.5
# -3, -4 and -5 dBFS: the first that keeps the decoded MP3 under full scale is used.
CEILINGS = (0.708, 0.631, 0.562)
FADE_SECONDS = 0.010
PAD_SECONDS = 0.150
LABEL = "AI-generated speech (VoxCPM2)"

Run = Callable[..., subprocess.CompletedProcess[bytes]]


class TTSError(Exception):
    """Base of everything one line can fail with while it is rendered."""


class EncodeError(TTSError):
    """The clip could not be leveled and encoded."""


def _ffmpeg(args: list[str], data: bytes, run: Run) -> subprocess.CompletedProcess[bytes]:
    done = run(["ffmpeg", "-hide_banner", "-nostats", *args], input=data, capture_output=True)
    if done.returncode != 0:
        printed = " ".join(done.stderr.decode(errors="replace")[-600:].split())
        raise EncodeError(f"ffmpeg failed with exit code {done.returncode}: {printed}")
    return done


def _raw(rate: int) -> list[str]:
    """How to read the samples: mono float32, little-endian, at `rate`."""
    return ["-f", "f32le", "-ar", str(rate), "-ac", "1"]


def measure(data: bytes, input_args: list[str], run: Run = subprocess.run) -> tuple[float, float]:
    """Integrated loudness (LUFS) and true peak (dBTP) of `data`, as ffmpeg's
    loudnorm filter measures them. Silence measures as minus infinity."""
    measuring = [*input_args, "-i", "pipe:0", "-af", "loudnorm=print_format=json", "-f", "null", "-"]
    printed = _ffmpeg(measuring, data, run).stderr.decode(errors="replace")
    try:
        # The filter prints its numbers as one JSON block, after everything else.
        block = json.loads(printed[printed.rindex("{") : printed.rindex("}") + 1])
        return float(block["input_i"]), float(block["input_tp"])
    except (ValueError, KeyError, TypeError) as error:
        end = " ".join(printed[-300:].split())
        raise EncodeError(f"ffmpeg printed no loudness measurement: {end}") from error


def _encode(pcm: bytes, rate: int, gain: float, ceiling: float, run: Run) -> bytes:
    seconds = len(pcm) / 4 / rate
    chain = (
        f"volume={gain:.2f}dB,asoftclip=type=hard:threshold={ceiling},"
        f"afade=t=out:st={max(seconds - FADE_SECONDS, 0.0):.3f}:d={FADE_SECONDS},apad=pad_dur={PAD_SECONDS}"
    )
    encoding = ["-loglevel", "error", *_raw(rate), "-i", "pipe:0", "-af", chain]
    encoding += ["-ac", "1", "-ar", "48000", "-c:a", "libmp3lame", "-b:a", "128k", "-write_xing", "0"]
    # Bitexact leaves ffmpeg's version strings out of the file.
    encoding += ["-fflags", "+bitexact", "-flags:a", "+bitexact"]
    encoding += ["-metadata", f"comment={LABEL}", "-f", "mp3", "pipe:1"]
    return _ffmpeg(encoding, pcm, run).stdout


def to_mp3(pcm: bytes, rate: int, run: Run = subprocess.run) -> bytes:
    """Mono float32 little-endian PCM in, the leveled and labeled MP3 out."""
    if not pcm or len(pcm) % 4:
        raise EncodeError(f"expected mono float32 samples, got {len(pcm)} bytes")
    loudness, _ = measure(pcm, _raw(rate), run)
    if not math.isfinite(loudness):
        raise EncodeError("the clip is silent, so there is nothing to level")
    gain = TARGET_LUFS - loudness
    for ceiling in CEILINGS:
        mp3 = _encode(pcm, rate, gain, ceiling, run)
        loudness, peak = measure(mp3, ["-f", "mp3"], run)
        if peak <= 0.0:
            break
    else:
        raise EncodeError(f"the MP3 still peaks at {peak:+.2f} dBTP with the lowest ceiling ({ceiling})")
    # Written as "not within" so that a measurement that is not a number fails too.
    if not abs(loudness - TARGET_LUFS) <= TOLERANCE_DB:
        raise EncodeError(
            f"the MP3 measures {loudness:.1f} LUFS, more than {TOLERANCE_DB} dB "
            f"from the target ({TARGET_LUFS})"
        )
    return mp3
