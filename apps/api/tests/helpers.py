"""Test helpers: minting session tokens shaped like the API's own (D33)."""

import uuid
from datetime import UTC, datetime, timedelta

import jwt

TEST_JWT_SECRET = "test-secret-do-not-use-in-production"


def mint_token(
    user_id: uuid.UUID | None = None,
    *,
    secret: str = TEST_JWT_SECRET,
    expires_in: timedelta = timedelta(hours=1),
    audience: str = "authenticated",
) -> tuple[uuid.UUID, str]:
    uid = user_id or uuid.uuid4()
    now = datetime.now(UTC)
    claims = {
        "sub": str(uid),
        "aud": audience,
        "role": "authenticated",
        "is_anonymous": True,
        "iat": int(now.timestamp()),
        "exp": int((now + expires_in).timestamp()),
    }
    return uid, jwt.encode(claims, secret, algorithm="HS256")


class KeywordEmbedder:
    """An embedder for search tests: a text points along the axis of each
    keyword it holds, so a question and a passage that share a keyword are
    at distance 0 and everything else is at distance 1. No network."""

    model = "keyword-stub"

    def __init__(self, *keywords: str) -> None:
        self.keywords = [k.lower() for k in keywords]
        self.calls: list[list[str]] = []
        self.fail = False

    def embed(self, texts: list[str]):  # type: ignore[no-untyped-def]
        from rizalai.corpus.embeddings import Embedding
        from rizalai.db.models import EMBEDDING_DIMS

        if self.fail:
            raise RuntimeError("the embeddings service is down")
        self.calls.append(list(texts))
        out = []
        for text in texts:
            vec = [0.0] * EMBEDDING_DIMS
            hits = [i for i, k in enumerate(self.keywords) if k in text.lower()]
            for i in hits or [EMBEDDING_DIMS - 1]:
                vec[i] = 1.0
            norm = sum(v * v for v in vec) ** 0.5
            out.append(Embedding(dense=[v / norm for v in vec], sparse=None, model=self.model))
        return out
