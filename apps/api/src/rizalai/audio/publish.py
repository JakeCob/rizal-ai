"""Publishing the approved clips (plan 015, decision 6).

The clips are content: they are committed under <content dir>/audio, named
by key, after the owner has heard them. `rizalai bootstrap --audio` plans
here before it touches the database. For every cast line the plan works out
the key, checks that its clip is in that folder, asks the configured store
whether it holds the clip already, and notes the URL the line will get.
Anything wrong is a problem that names the line, and a plan with a problem
writes nothing anywhere. For a database that is not local, a local store in
another folder than the clips folder and a URL the API would not serve are
problems too.

Planning only reads. The store is asked here, before the bootstrap takes
its lock or opens a transaction; the seed then gets a plain lookup, url_for.
"""

from dataclasses import dataclass, field
from pathlib import Path
from urllib.parse import urlsplit

from rizalai.audio.casting import CastLine
from rizalai.audio.engines import TTSEngine
from rizalai.audio.render import key_for
from rizalai.audio.store import CONTENT_TYPES, AudioStore, LocalAudioStore
from rizalai.config import is_local_host, serves_audio


@dataclass
class AudioPlan:
    """What publishing would do. A line is named by its lesson slug and its
    line id (a beat's line_id or a listen_tap's exercise key)."""

    urls: dict[tuple[str, str], str] = field(default_factory=dict)  # line -> the URL it gets
    texts: dict[tuple[str, str], str] = field(default_factory=dict)  # line -> the text that URL speaks
    copy: list[str] = field(default_factory=list)  # keys the store does not hold yet
    problems: list[str] = field(default_factory=list)

    def url_for(self, lesson: str, ref: str, text: str) -> str | None:
        """The seed's audio source: the planned URL of a line, or None for a
        line the plan does not know. The plan and the seed must have read
        the same content, so another text than the planned one is an error:
        the clip would speak words the learner does not see."""
        url = self.urls.get((lesson, ref))
        if url is None:
            return None
        planned = self.texts[(lesson, ref)]
        if planned != text:
            raise ValueError(
                f"{lesson}/{ref}: the audio was planned for {planned!r} but the seed read {text!r}; "
                "the content changed between the two, run the bootstrap again"
            )
        return url


def plan_audio(
    cast: list[CastLine],
    engines: dict[str, TTSEngine],
    clips_dir: Path,
    store: AudioStore,
    *,
    database_is_local: bool,
) -> AudioPlan:
    """Plan the audio of every cast line against the clips in `clips_dir`
    and what `store` holds. Reads only.

    A database that is not local is production, and more is asked there:
    the URLs must be public and end in /audio/<key>, and a local store must
    be the clips folder itself, which ships in the image. Any other folder
    is in the container, and what is copied there is gone at the next deploy."""
    plan = AudioPlan()
    if (
        not database_is_local
        and isinstance(store, LocalAudioStore)
        and store.directory.resolve() != clips_dir.resolve()
    ):
        plan.problems.append(
            f"the audio store is the local folder {store.directory}, not the clips folder {clips_dir}, "
            "and the database is not local: clips copied there are lost at the next deploy; unset "
            "AUDIO_LOCAL_DIR so the committed clips are served, or set AUDIO_STORE=s3"
        )
    # What is wrong with the clip of each key seen so far, None when it is
    # fine. Lines that share a key share its clip, and the store is asked once.
    faults: dict[str, str | None] = {}
    for cast_line in cast:
        line = cast_line.line
        key = key_for(engines[cast_line.voice], line.text, cast_line.take)
        if key not in faults:
            clip = clips_dir / key
            if not clip.is_file():
                faults[key] = (
                    f"clip {key} is not in {clips_dir}; render it with `rizalai render-audio`, "
                    "listen to it and commit it"
                )
            else:
                try:
                    held = store.get(key)
                except Exception as error:
                    # A bucket that refuses (wrong keys, no network) refuses every clip the same way.
                    plan.problems.append(
                        f"the audio store could not be read: {type(error).__name__}: {error}"
                    )
                    return plan
                if held is None:
                    plan.copy.append(key)
                    faults[key] = None
                elif held[0] == clip.read_bytes():
                    faults[key] = None
                else:
                    faults[key] = (
                        f"the audio store already holds other bytes under {key}; a clip is never "
                        "overwritten, so add a take for this line under `lines` in content/audio.yaml"
                    )
        fault = faults[key]
        if fault is not None:
            plan.problems.append(f"{line.lesson}/{line.ref}: {fault}")
            continue
        plan.urls[(line.lesson, line.ref)] = store.url(key)
        plan.texts[(line.lesson, line.ref)] = line.text

    # Every URL has the store's base, so the first one speaks for them all.
    first = next(iter(plan.urls.values()), None)
    if first is None or database_is_local:
        return plan
    if is_local_host(urlsplit(first).hostname):
        plan.problems.append(
            f"the audio URLs are local ({first}) and the database is not: set AUDIO_BASE_URL to the "
            "API's public address followed by /audio"
        )
    elif not serves_audio(first.rsplit("/", 1)[0]):
        plan.problems.append(
            f"the audio URLs ({first}) are not under /audio, where the API serves clips: set "
            "AUDIO_BASE_URL to the API's public address followed by /audio"
        )
    return plan


def copy_clips(plan: AudioPlan, clips_dir: Path, store: AudioStore) -> int:
    """Put every clip the plan lists into the store, and say how many. A plan
    with a problem copies nothing: the bootstrap it belongs to refuses."""
    if plan.problems:
        return 0
    for key in plan.copy:
        content_type = CONTENT_TYPES.get(Path(key).suffix, "application/octet-stream")
        store.put(key, (clips_dir / key).read_bytes(), content_type)
    return len(plan.copy)
