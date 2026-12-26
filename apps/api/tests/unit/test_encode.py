"""Behaviors for leveling and encoding (plan 015, decision 4):

- the gain is the difference between the measured loudness and -16 LUFS
- the clip goes through one fixed chain: gain, a hard ceiling, a 10 ms fade
  at the end, 150 ms of silence, then mono 48 kHz MP3 at 128 kbit/s with no
  Xing frame and the AI label
- when the decoded MP3 would pass full scale, the ceiling is lowered a step
  and the clip encoded again; when the lowest ceiling is not enough, it is
  refused
- empty, ragged or silent input is refused, and so is an MP3 that lands more
  than 1.5 dB from the target, a failing ffmpeg, or output with no
  measurement in it
- with the real ffmpeg, a quiet tone comes out labeled, with no Xing or Info
  frame, at the target loudness and under full scale

ffmpeg is replaced by a fake `run` that records its calls and answers from a
list, so these run where ffmpeg is not installed (CI). What the fake answers
is real: the files under tests/fixtures/loudnorm are ffmpeg 7.0.2's stderr,
byte for byte, for

    ffmpeg -hide_banner -nostats <input args> -i pipe:0 -af loudnorm=print_format=json -f null -

fed with the signals built below: pcm-quiet-tone (quiet_tone() as float32
PCM), pcm-silence (one second of zeros), mp3-leveled (quiet_tone() through
the chain), mp3-too-quiet (quiet_tone() encoded with no gain) and
mp3-over-full-scale (spiky() through the chain at the first ceiling).
"""

import array
import math
import shutil
import subprocess
from pathlib import Path
from unittest.mock import Mock

import pytest

from rizalai.audio.encode import CEILINGS, LABEL, EncodeError, TTSError, measure, to_mp3

LOUDNORM = Path(__file__).resolve().parents[1] / "fixtures" / "loudnorm"
RATE = 48000
RAW = ["-f", "f32le", "-ar", "48000", "-ac", "1"]
MEASURE = ["-i", "pipe:0", "-af", "loudnorm=print_format=json", "-f", "null", "-"]

needs_ffmpeg = pytest.mark.skipif(
    shutil.which("ffmpeg") is None,
    reason="ffmpeg is not installed here (it is needed to render audio, not to serve it)",
)


def tone(amplitude: float, hertz: float, seconds: float, rate: int = RATE) -> array.array:
    return array.array(
        "f", (amplitude * math.sin(2 * math.pi * hertz * i / rate) for i in range(int(rate * seconds)))
    )


def quiet_tone() -> bytes:
    """One second of a 440 Hz tone that ffmpeg measures at -23.95 LUFS."""
    return tone(0.0972, 440, 1.0).tobytes()


def spiky() -> bytes:
    """A 220 Hz tone with a 1 ms burst of full-scale samples twice a second.
    Clipped to the first ceiling and encoded, it decodes 1.28 dB over full
    scale; the second ceiling still leaves 0.30 dB, the third is under."""
    samples = tone(0.3, 220, 2.0)
    for start in range(RATE // 4, len(samples) - 48, RATE // 2):
        for k in range(48):
            samples[start + k] = (1.0, 1.0, -1.0)[k % 3]
    return samples.tobytes()


def measured(name: str) -> subprocess.CompletedProcess[bytes]:
    """What ffmpeg answered to a loudness measurement, from a captured file."""
    return subprocess.CompletedProcess([], 0, stdout=b"", stderr=(LOUDNORM / f"{name}.txt").read_bytes())


def encoded(mp3: bytes) -> subprocess.CompletedProcess[bytes]:
    return subprocess.CompletedProcess([], 0, stdout=mp3, stderr=b"")


def failed(code: int, stderr: bytes) -> subprocess.CompletedProcess[bytes]:
    return subprocess.CompletedProcess([], code, stdout=b"", stderr=stderr)


class FakeRun:
    """Stands in for subprocess.run: records each call, answers from a list."""

    def __init__(self, *answers: subprocess.CompletedProcess[bytes]) -> None:
        self.answers = list(answers)
        self.calls: list[list[str]] = []
        self.inputs: list[bytes] = []

    def __call__(self, args: list[str], *, input: bytes, capture_output: bool):
        assert capture_output is True
        self.calls.append(args)
        self.inputs.append(input)
        return self.answers.pop(0)

    def chains(self) -> list[str]:
        """The filter chain of every encoding call."""
        return [call[call.index("-af") + 1] for call in self.calls if "libmp3lame" in call]


def test_loudness_and_true_peak_are_read_from_ffmpegs_measurement():
    run = FakeRun(measured("pcm-quiet-tone"), measured("mp3-over-full-scale"))
    assert measure(b"pcm", RAW, run) == (-23.95, -20.25)
    assert measure(b"mp3", ["-f", "mp3"], run) == (-16.57, 1.28)
    assert run.calls == [
        ["ffmpeg", "-hide_banner", "-nostats", *RAW, *MEASURE],
        ["ffmpeg", "-hide_banner", "-nostats", "-f", "mp3", *MEASURE],
    ]
    assert run.inputs == [b"pcm", b"mp3"]


def test_the_measurement_is_the_last_block_ffmpeg_prints():
    capture = (LOUDNORM / "pcm-quiet-tone.txt").read_bytes()
    noisy = b"Metadata: title : {not the block}\n" + capture
    run = FakeRun(subprocess.CompletedProcess([], 0, stdout=b"", stderr=noisy))
    assert measure(b"pcm", RAW, run) == (-23.95, -20.25)


def test_silence_measures_as_minus_infinity():
    loudness, peak = measure(b"pcm", RAW, FakeRun(measured("pcm-silence")))
    assert loudness == -math.inf and peak == -math.inf


def test_the_gain_is_the_difference_to_minus_16_lufs():
    run = FakeRun(measured("pcm-quiet-tone"), encoded(b"ID3 the mp3"), measured("mp3-leveled"))
    assert to_mp3(quiet_tone(), RATE, run) == b"ID3 the mp3"
    # -16 - (-23.95) = 7.95
    assert run.chains()[0].startswith("volume=7.95dB,")


def test_the_clip_goes_through_one_fixed_chain():
    pcm = quiet_tone()
    run = FakeRun(measured("pcm-quiet-tone"), encoded(b"ID3 the mp3"), measured("mp3-leveled"))
    to_mp3(pcm, RATE, run)
    assert run.calls == [
        ["ffmpeg", "-hide_banner", "-nostats", *RAW, *MEASURE],
        [
            "ffmpeg",
            "-hide_banner",
            "-nostats",
            "-loglevel",
            "error",
            *RAW,
            "-i",
            "pipe:0",
            "-af",
            "volume=7.95dB,asoftclip=type=hard:threshold=0.708,afade=t=out:st=0.990:d=0.01,apad=pad_dur=0.15",
            "-ac",
            "1",
            "-ar",
            "48000",
            "-c:a",
            "libmp3lame",
            "-b:a",
            "128k",
            "-write_xing",
            "0",
            "-fflags",
            "+bitexact",
            "-flags:a",
            "+bitexact",
            "-metadata",
            "comment=AI-generated speech (VoxCPM2)",
            "-f",
            "mp3",
            "pipe:1",
        ],
        ["ffmpeg", "-hide_banner", "-nostats", "-f", "mp3", *MEASURE],
    ]
    assert run.inputs == [pcm, pcm, b"ID3 the mp3"]
    assert LABEL == "AI-generated speech (VoxCPM2)"


def test_the_fade_starts_10_ms_before_the_end_of_the_clip():
    run = FakeRun(measured("pcm-quiet-tone"), encoded(b"mp3"), measured("mp3-leveled"))
    to_mp3(tone(0.1, 440, 2.5, rate=24000).tobytes(), 24000, run)
    assert "afade=t=out:st=2.490:d=0.01," in run.chains()[0]
    # The clip's own rate goes in; 48 kHz comes out whatever it was.
    encode_call = run.calls[1]
    assert encode_call[5:11] == ["-f", "f32le", "-ar", "24000", "-ac", "1"]
    assert encode_call[encode_call.index("-c:a") - 2 : encode_call.index("-c:a")] == ["-ar", "48000"]


def test_a_clip_shorter_than_the_fade_fades_from_its_start():
    run = FakeRun(measured("pcm-quiet-tone"), encoded(b"mp3"), measured("mp3-leveled"))
    to_mp3(tone(0.1, 440, 0.005).tobytes(), RATE, run)
    assert "afade=t=out:st=0.000:d=0.01," in run.chains()[0]


def test_the_ceiling_is_lowered_when_the_decoded_mp3_would_pass_full_scale():
    run = FakeRun(
        measured("pcm-quiet-tone"),
        encoded(b"first"),
        measured("mp3-over-full-scale"),  # 1.28 dB over
        encoded(b"second"),
        measured("mp3-leveled"),
    )
    assert to_mp3(spiky(), RATE, run) == b"second"
    assert run.chains() == [
        "volume=7.95dB,asoftclip=type=hard:threshold=0.708,afade=t=out:st=1.990:d=0.01,apad=pad_dur=0.15",
        "volume=7.95dB,asoftclip=type=hard:threshold=0.631,afade=t=out:st=1.990:d=0.01,apad=pad_dur=0.15",
    ]
    assert run.inputs[3] == run.inputs[1] == spiky()  # encoded again from the same samples
    assert run.answers == []


def test_a_clip_that_passes_full_scale_at_the_lowest_ceiling_is_refused():
    answers = [measured("pcm-quiet-tone")]
    for _ in CEILINGS:
        answers += [encoded(b"mp3"), measured("mp3-over-full-scale")]
    run = FakeRun(*answers)
    with pytest.raises(EncodeError, match=r"\+1\.28 dBTP"):
        to_mp3(spiky(), RATE, run)
    assert [chain.split(",")[1] for chain in run.chains()] == [
        "asoftclip=type=hard:threshold=0.708",
        "asoftclip=type=hard:threshold=0.631",
        "asoftclip=type=hard:threshold=0.562",
    ]


@pytest.mark.parametrize("pcm", [b"", b"\x00\x00\x80", b"\x00" * 6])
def test_empty_or_ragged_input_is_refused_before_ffmpeg_runs(pcm: bytes):
    run = FakeRun()
    with pytest.raises(EncodeError, match="float32"):
        to_mp3(pcm, RATE, run)
    assert run.calls == []


def test_a_silent_clip_is_refused_and_not_encoded():
    run = FakeRun(measured("pcm-silence"))
    with pytest.raises(EncodeError, match="silent"):
        to_mp3(bytes(4 * RATE), RATE, run)
    assert len(run.calls) == 1


def test_an_mp3_that_lands_more_than_1_5_db_from_the_target_is_refused():
    run = FakeRun(measured("pcm-quiet-tone"), encoded(b"mp3"), measured("mp3-too-quiet"))
    with pytest.raises(EncodeError, match=r"-24\.6 LUFS"):
        to_mp3(quiet_tone(), RATE, run)


def test_a_failing_ffmpeg_is_an_error_with_the_end_of_what_it_printed():
    printed = b"x" * 2000 + b"\n[mp3 @ 0x1] Invalid data found\nwhen processing input\n"
    while_measuring = FakeRun(failed(1, printed))
    with pytest.raises(EncodeError) as caught:
        to_mp3(quiet_tone(), RATE, while_measuring)
    message = str(caught.value)
    assert "exit code 1" in message
    assert message.endswith("[mp3 @ 0x1] Invalid data found when processing input")
    assert len(message) < 800  # the end of stderr, on one line, not all of it

    while_encoding = FakeRun(measured("pcm-quiet-tone"), failed(234, b"Unknown encoder 'libmp3lame'\n"))
    with pytest.raises(EncodeError, match="exit code 234: Unknown encoder 'libmp3lame'"):
        to_mp3(quiet_tone(), RATE, while_encoding)


NO_MEASUREMENT = [b"", b"no block here", b"{not json}", b'{"input_tp" : "-1.0"}', b'{"input_i" : "x"}']


@pytest.mark.parametrize("stderr", NO_MEASUREMENT)
def test_output_without_a_measurement_is_an_error(stderr: bytes):
    run = FakeRun(subprocess.CompletedProcess([], 0, stdout=b"", stderr=stderr))
    with pytest.raises(EncodeError, match="no loudness measurement"):
        to_mp3(quiet_tone(), RATE, run)


def test_an_encoding_error_is_a_line_failure():
    assert issubclass(EncodeError, TTSError)


def test_ffmpeg_is_called_by_name_and_never_through_a_shell():
    run = FakeRun(measured("pcm-quiet-tone"), encoded(b"mp3"), measured("mp3-leveled"))
    to_mp3(quiet_tone(), RATE, run)
    assert len(run.calls) == 3
    assert all(isinstance(call, list) and call[0] == "ffmpeg" for call in run.calls)


@needs_ffmpeg
def test_the_real_ffmpeg_levels_and_labels_a_quiet_tone():
    mp3 = to_mp3(quiet_tone(), RATE)
    assert mp3.startswith(b"ID3")
    assert LABEL.encode() in mp3[:2000]
    assert b"Xing" not in mp3[:2000] and b"Info" not in mp3[:2000]
    loudness, peak = measure(mp3, ["-f", "mp3"])
    assert abs(loudness - (-16.0)) <= 1.5
    assert peak <= 0.0
    assert to_mp3(quiet_tone(), RATE) == mp3  # the same samples give the same bytes


@needs_ffmpeg
def test_the_real_ffmpeg_keeps_a_spiky_clip_under_full_scale():
    run = Mock(wraps=subprocess.run)  # the real ffmpeg, with a note of every command
    mp3 = to_mp3(spiky(), RATE, run)
    commands = [call.args[0] for call in run.call_args_list]
    thresholds = [args[args.index("-af") + 1].split(",")[1] for args in commands if "libmp3lame" in args]
    assert thresholds[0] == "asoftclip=type=hard:threshold=0.708"
    assert len(thresholds) > 1, "the first ceiling was enough, so this signal no longer tests the retry"
    loudness, peak = measure(mp3, ["-f", "mp3"])
    assert peak <= 0.0
    assert abs(loudness - (-16.0)) <= 1.5
