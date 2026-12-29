"""Render the two novel synopses on the front page (plan 020).

The words are apps/web/brand/audio/synopsis.json, the same words the page
prints in Tagalog, with the year said in words. The voice is the lessons' narrator (content/audio.yaml),
through the API's own engine and encoder, so the clips are leveled and labeled
"AI-generated speech" exactly like the lesson clips (D44).

Run from the repo root with the render environment (apps/api/requirements-render.txt):

    PYTHONPATH=apps/api/src ~/.venvs/rizalai-render/bin/python apps/web/scripts/render-synopsis.py [noli=2 fili=1]

With no argument both are rendered at take 1; `noli=2` renders only the Noli, at take 2.

Writes apps/web/public/audio/synopsis-<novel>.mp3 and prints each file's sha256.
"""

import hashlib
import json
import sys
from pathlib import Path

import yaml

from rizalai.audio.engines import VoxCPMTTS

ROOT = Path(__file__).resolve().parents[3]
TEXTS = ROOT / "apps/web/brand/audio/synopsis.json"
OUT = ROOT / "apps/web/public/audio"


def main() -> None:
    takes = {pair.split("=")[0]: int(pair.split("=")[1]) for pair in sys.argv[1:]}
    casting = yaml.safe_load((ROOT / "content/audio.yaml").read_text())
    voice = casting["narrator"]
    spec = casting["voices"][voice]
    engine = VoxCPMTTS(voice, ROOT / "content" / spec["clip"], spec["sha256"])
    OUT.mkdir(parents=True, exist_ok=True)
    for novel, entry in json.loads(TEXTS.read_text()).items():
        if takes and novel not in takes:
            continue
        # The model reads digits badly (its normalizer spells them in English,
        # so it is off): the year is spoken from its Tagalog words.
        text = entry["text"].replace(entry["year"], entry["year_spoken"])
        mp3 = engine.synthesize(text, take=takes.get(novel, 1))
        path = OUT / f"synopsis-{novel}.mp3"
        path.write_bytes(mp3)
        print(f"{path.relative_to(ROOT)}  {len(mp3)} bytes  sha256 {hashlib.sha256(mp3).hexdigest()}")


if __name__ == "__main__":
    main()
