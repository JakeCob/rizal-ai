"""Application settings, loaded from the environment or a .env file."""

from functools import lru_cache
from pathlib import Path
from typing import Literal
from urllib.parse import urlsplit

from pydantic import Field, field_validator, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class ProductionConfigError(RuntimeError):
    """A setting the API needs in production is missing. Raised at app
    creation so a deploy fails its healthcheck instead of serving and then
    failing on the first request that needs the setting (D37)."""


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    env: Literal["local", "test", "ci", "production"] = "local"
    # Injected by Railway into every service. With ENV unset it means
    # production; with ENV set to anything else the API refuses to start (D37).
    railway_environment: str | None = None

    database_url: str = "postgresql+asyncpg://postgres:postgres@localhost:5432/rizalai"
    test_database_url: str = "postgresql+asyncpg://postgres:postgres@localhost:5432/rizalai_test"

    # Sessions (D33): the API issues and verifies HS256 tokens with this secret.
    # AUTH_JWKS_URL is the hook for a future identity provider.
    session_jwt_secret: str = ""
    auth_jwks_url: str = ""

    # CORS (tech debt 24, D36): comma-separated web origins allowed to call the API
    # from a browser. Production: the Vercel URL. CORS_ORIGIN_REGEX optionally admits
    # Vercel preview hostnames. Bearer tokens only, so no credentials. A string, not a
    # list: pydantic-settings would JSON-decode a list from the environment.
    cors_origins: str = "http://localhost:3000,http://127.0.0.1:3000"
    cors_origin_regex: str | None = None

    content_dir: Path = Path("../../content")

    # Logging (tech debt 29): level for the rizalai loggers, applied at app creation.
    log_level: str = "INFO"

    # deepinfra needs EMBEDDINGS_API_KEY; openrouter uses OPENROUTER_API_KEY (D59).
    embeddings_provider: Literal["fake", "deepinfra", "openrouter"] = "fake"
    embeddings_api_key: str = ""
    embeddings_model: str = "BAAI/bge-m3"

    # Audio (D12, D33, plan 015): a local directory or an S3-compatible bucket
    # (Railway buckets). The local directory defaults to the audio folder of
    # the content directory, where the approved clips are committed, so the
    # API serves them from its image with nothing else set. No setting names
    # a TTS engine: content/audio.yaml does.
    audio_store: Literal["local", "s3"] = "local"
    audio_local_dir: Path = Field(default_factory=lambda data: data["content_dir"] / "audio")
    audio_base_url: str = "http://localhost:8000/audio"
    s3_endpoint_url: str = ""
    s3_bucket: str = ""  # a Railway bucket's real name is its display name plus a hash
    s3_access_key_id: str = ""
    s3_secret_access_key: str = ""
    s3_region: str = "auto"

    # LLM (D09, D32). openrouter is production; the model default depends on the provider.
    llm_provider: Literal["fake", "openrouter", "anthropic"] = "fake"
    llm_model: str = ""
    openrouter_api_key: str = ""
    anthropic_api_key: str = ""

    # The chat with Piso (plan 033, SPEC.md 4.2). Off until the owner opens it:
    # with TALK_ENABLED unset, POST /talk answers 404 and no key is needed.
    # TALK_MODEL names the chat's own model, which is not the reflection's:
    # the chat is paid per message, out of a monthly budget. The limits are
    # the spec's starting numbers. A school shares one network address, so
    # the address's limit is several learners' worth.
    talk_enabled: bool = False
    talk_model: str = ""
    # The chat's own provider. Empty: the same as LLM_PROVIDER. It has its own
    # so that opening the chat does not change who writes the lesson
    # reflections, which read LLM_PROVIDER and stay on the fake in production.
    talk_provider: Literal["", "fake", "openrouter", "anthropic"] = ""
    # Room for the answer and a little reasoning. With 700 and no effort set,
    # two of three models tried spent it all on reasoning (plan 033, D60).
    talk_max_answer_tokens: int = 1000
    # OpenRouter's reasoning effort for the chat's model: low, medium or high.
    # Empty leaves the model's own default. Medium since D62: at low,
    # gpt-6-luna spent no reasoning at all and counted 1887 to 1891 as three,
    # four or five years; at medium it was right six times of six. A model
    # that reasons at length (D60 saw two) may need low to finish in time.
    talk_reasoning_effort: str = "medium"
    talk_daily_per_learner: int = 10
    talk_daily_per_address: int = 50
    talk_daily_app: int = 1000
    talk_monthly_budget_usd: float = 10.0
    talk_cost_fallback_usd: float = 0.01

    @model_validator(mode="after")
    def _railway_means_production(self) -> "Settings":
        if self.railway_environment and "env" not in self.model_fields_set:
            self.env = "production"
        return self

    @field_validator("database_url", "test_database_url")
    @classmethod
    def _asyncpg_scheme(cls, value: str) -> str:
        # Railway hands out postgresql:// (and some tools postgres://); asyncpg
        # is the only driver installed, so rewrite the scheme rather than fail.
        for prefix in ("postgresql://", "postgres://"):
            if value.startswith(prefix):
                return "postgresql+asyncpg://" + value[len(prefix) :]
        return value

    @field_validator("cors_origin_regex")
    @classmethod
    def _blank_regex_is_none(cls, value: str | None) -> str | None:
        # The .env examples ship CORS_ORIGIN_REGEX= (blank), which must mean no regex.
        return value if value and value.strip() else None

    @property
    def active_database_url(self) -> str:
        return self.test_database_url if self.env == "test" else self.database_url

    @property
    def database_is_local(self) -> bool:
        """True when the database in use is on this machine. Audio URLs are
        written into the database, so a local one must never reach another."""
        return is_local_host(_database_host(self.active_database_url))

    @property
    def cors_origin_list(self) -> list[str]:
        return [o.strip().rstrip("/") for o in self.cors_origins.split(",") if o.strip()]

    @property
    def talk_llm_provider(self) -> Literal["fake", "openrouter", "anthropic"]:
        """Who writes the chat's answers: TALK_PROVIDER, or LLM_PROVIDER when it is not set."""
        return self.talk_provider or self.llm_provider

    def validate_for_production(self) -> None:
        """Refuse to start in production without the settings the API needs,
        naming each one. A local default counts as missing: an origin list
        that is only localhost, a database or audio URL on localhost, an
        LLM_PROVIDER left to its default. The audio URL is needed with either
        store, because it is written into every lesson: it must be https and
        end in /audio, where the API serves the clips. A no-op outside
        production, except that Railway with a non-production ENV is refused
        outright."""
        if self.railway_environment and self.env != "production":
            raise ProductionConfigError(
                f"RAILWAY_ENVIRONMENT is set ({self.railway_environment}) but ENV={self.env}: "
                "set ENV=production on the service, or unset ENV"
            )
        if self.env != "production":
            return
        missing = []
        if not self.session_jwt_secret.strip():
            missing.append("SESSION_JWT_SECRET")
        if not [o for o in self.cors_origin_list if not is_local_host(urlsplit(o).hostname)]:
            missing.append("CORS_ORIGINS")
        if is_local_host(_database_host(self.database_url)):
            missing.append("DATABASE_URL")
        if self.audio_store == "s3":
            s3 = {
                "S3_ENDPOINT_URL": self.s3_endpoint_url,
                "S3_BUCKET": self.s3_bucket,
                "S3_ACCESS_KEY_ID": self.s3_access_key_id,
                "S3_SECRET_ACCESS_KEY": self.s3_secret_access_key,
            }
            missing += [name for name, value in s3.items() if not value.strip()]
        audio = self.audio_base_url.strip()
        if not audio or is_local_host(urlsplit(audio).hostname):
            missing.append("AUDIO_BASE_URL")
        elif urlsplit(audio).scheme != "https" or not serves_audio(audio):
            missing.append("AUDIO_BASE_URL (https, the API's public address followed by /audio)")
        if "llm_provider" not in self.model_fields_set:
            missing.append("LLM_PROVIDER (write it out; fake is allowed)")
        elif self.llm_provider == "openrouter" and not self.openrouter_api_key.strip():
            missing.append("OPENROUTER_API_KEY")
        elif self.llm_provider == "anthropic" and not self.anthropic_api_key.strip():
            missing.append("ANTHROPIC_API_KEY")
        if self.talk_enabled:
            # The chat calls a model and an embeddings service on every message:
            # a fake of either answers nothing a reader can use.
            chat_key = {"openrouter": "OPENROUTER_API_KEY", "anthropic": "ANTHROPIC_API_KEY"}
            chat_keys = {"openrouter": self.openrouter_api_key, "anthropic": self.anthropic_api_key}
            if self.talk_llm_provider == "fake":
                missing.append("TALK_PROVIDER or LLM_PROVIDER (TALK_ENABLED needs a real one)")
            elif not chat_keys[self.talk_llm_provider].strip():
                missing.append(chat_key[self.talk_llm_provider])
            if not self.talk_model.strip():
                missing.append("TALK_MODEL")
            if self.embeddings_provider == "fake":
                missing.append("EMBEDDINGS_PROVIDER (TALK_ENABLED needs a real one)")
            elif self.embeddings_provider == "deepinfra" and not self.embeddings_api_key.strip():
                missing.append("EMBEDDINGS_API_KEY")
            elif self.embeddings_provider == "openrouter" and not self.openrouter_api_key.strip():
                missing.append("OPENROUTER_API_KEY")
        missing = list(dict.fromkeys(missing))
        if missing:
            raise ProductionConfigError(
                f"ENV=production but these settings are unset, blank or local: {', '.join(missing)}"
            )


LOCAL_HOSTS = frozenset({"localhost", "127.0.0.1", "::1", "0.0.0.0"})  # noqa: S104, a list of hosts to refuse


def is_local_host(host: str | None) -> bool:
    """True for this machine, and for no host at all (a relative URL, a socket)."""
    return host is None or host.lower() in LOCAL_HOSTS


def serves_audio(base_url: str) -> bool:
    """True when the path of an audio base URL ends in /audio. The API
    serves clips at /audio/{key} and nowhere else, so any other base is
    written into every lesson and plays nothing."""
    return urlsplit(base_url).path.rstrip("/").endswith("/audio")


def _database_host(url: str) -> str | None:
    from sqlalchemy.engine import make_url
    from sqlalchemy.exc import ArgumentError

    try:
        return make_url(url).host
    except ArgumentError:
        return None


@lru_cache
def get_settings() -> Settings:
    return Settings()
