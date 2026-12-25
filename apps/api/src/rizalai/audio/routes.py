"""GET /audio/{key}: rendered audio from whichever store is configured.
No auth, because audio elements cannot send headers. Keys are content
hashes, so the response is immutable and cached for a year.

One byte range is honored: Safari on iPhone asks for the first two bytes
of a clip before it plays it, and plays nothing when the answer to that
is a plain 200."""

import asyncio
import re
from functools import lru_cache
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, Header, HTTPException, Response, status

from rizalai.audio.store import CONTENT_TYPES, AudioStore, LocalAudioStore, s3_store_from_settings
from rizalai.config import get_settings

router = APIRouter(tags=["audio"])

KEY = re.compile(r"^[a-f0-9]{16}\.(wav|mp3)$")

# One range of bytes as RFC 9110 writes it: first-last, first- or -suffix,
# with the unit in any case. Twenty digits hold any 64-bit offset. A longer
# number counts as malformed, since int() raises on one past 4300 digits.
RANGE = re.compile(r"bytes=(?:(\d{1,20})-(\d{0,20})|-(\d{1,20}))", re.ASCII | re.IGNORECASE)


@lru_cache
def _store() -> AudioStore:
    settings = get_settings()
    if settings.audio_store == "s3":
        return s3_store_from_settings(
            endpoint_url=settings.s3_endpoint_url,
            bucket=settings.s3_bucket,
            access_key_id=settings.s3_access_key_id,
            secret_access_key=settings.s3_secret_access_key,
            region=settings.s3_region,
            base_url=settings.audio_base_url,
        )
    return LocalAudioStore(settings.audio_local_dir, settings.audio_base_url)


def get_audio_store() -> AudioStore:
    """FastAPI dependency and the CLI's store. Overridden in tests."""
    return _store()


def parse_range(header: str | None, length: int) -> tuple[int, int] | Literal["unsatisfiable"] | None:
    """What a Range header asks of a clip of this many bytes: the first and
    the last byte to send, "unsatisfiable" when it names no byte of the clip,
    or None when it is absent or is not one well-formed range of bytes. RFC
    9110 lets a server ignore such a header and send the whole clip."""
    match = RANGE.fullmatch(header or "")
    if match is None:
        return None
    first, last, suffix = match.groups()
    if suffix:
        # The last bytes of the clip, or all of it when it is shorter.
        start, end = max(length - int(suffix), 0), length - 1
    elif last and int(last) < int(first):
        # An end before the start is no range at all.
        return None
    else:
        start = int(first)
        end = min(int(last), length - 1) if last else length - 1
    return (start, end) if start < length else "unsatisfiable"


@router.get("/audio/{key}")
async def get_audio(
    key: str,
    store: Annotated[AudioStore, Depends(get_audio_store)],
    range_header: Annotated[str | None, Header(alias="range")] = None,
    if_range: Annotated[str | None, Header()] = None,
) -> Response:
    # fullmatch: "$" alone lets a final newline through, and the key goes into a header below.
    match = KEY.fullmatch(key)
    if match is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="not found")
    # In a thread: a slow store must not stall every other request.
    found = await asyncio.to_thread(store.get, key)
    if found is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="not found")
    data, _ = found
    # A strong validator, since the key is a content hash. Chrome caches no 206 without one.
    etag = f'"{key}"'
    # If-Range names the clip the range was cut for. When that is not this clip, send it whole.
    wanted = parse_range(range_header, len(data)) if if_range in (None, etag) else None
    if wanted == "unsatisfiable":
        raise HTTPException(
            status_code=status.HTTP_416_RANGE_NOT_SATISFIABLE,
            detail="range not satisfiable",
            headers={"Accept-Ranges": "bytes", "Content-Range": f"bytes */{len(data)}"},
        )
    headers = {
        "Accept-Ranges": "bytes",
        "Cache-Control": "public, max-age=31536000, immutable",
        "ETag": etag,
    }
    # The type goes by the key's extension, whatever the store kept beside the bytes.
    media_type = CONTENT_TYPES[f".{match.group(1)}"]
    if wanted is None:
        return Response(content=data, media_type=media_type, headers=headers)
    start, end = wanted
    headers["Content-Range"] = f"bytes {start}-{end}/{len(data)}"
    return Response(
        content=data[start : end + 1],
        status_code=status.HTTP_206_PARTIAL_CONTENT,
        media_type=media_type,
        headers=headers,
    )
