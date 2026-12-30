"""Behaviors for the CORS settings (tech debt 24, DECISIONS.md D36):
- Given CORS_ORIGINS unset, then the allowed origins are the two local web
  origins.
- Given a comma-separated CORS_ORIGINS with spaces, a trailing slash and a
  trailing comma, then the list holds the trimmed origins only.
- Given CORS_ORIGIN_REGEX unset or blank (as the .env examples ship it), then
  no regex applies.
- Given DATABASE_URL in Railway's postgresql:// or postgres:// form, then it
  becomes postgresql+asyncpg:// (the only driver installed); an asyncpg URL is
  left alone (plan 007, D37).
- Given ENV=production, when a setting the API needs is unset, blank, or still
  its local default, then startup is refused with a message naming the
  variable: SESSION_JWT_SECRET, CORS_ORIGINS (localhost-only counts as
  missing), DATABASE_URL (localhost counts as missing), LLM_PROVIDER (must be
  written out; fake is allowed), AUDIO_BASE_URL with either audio store
  (localhost counts as missing: the URL is written into every lesson; so
  does a URL that is not https or whose path does not end in /audio), the
  four S3 settings under AUDIO_STORE=s3, and the key of the chosen LLM
  provider. Given ENV=local, the same settings load and start fine.
- Given Railway's RAILWAY_ENVIRONMENT with ENV unset, then the API runs as
  production; with ENV set to anything else, it refuses to start.
- Given AUDIO_LOCAL_DIR unset, then the local audio store is the audio folder
  of the content directory, where the committed clips are (plan 015); given
  it set, then that folder.
- Given the database the API would use, then the settings say whether it is
  on this machine, so a local audio URL is never published into another.
- Given a settings file from before plan 015 that still names a TTS engine,
  then it loads, and no setting names an engine: content/audio.yaml does.
"""

from pathlib import Path

import pytest

from rizalai.config import LOCAL_HOSTS, ProductionConfigError, Settings, get_settings, is_local_host


def _settings(monkeypatch, **env: str) -> Settings:
    for name in ("CORS_ORIGINS", "CORS_ORIGIN_REGEX"):
        monkeypatch.delenv(name, raising=False)
    for name, value in env.items():
        monkeypatch.setenv(name, value)
    return Settings(_env_file=None)  # type: ignore[call-arg]


def test_default_origins_are_the_local_web_app(monkeypatch):
    assert _settings(monkeypatch).cors_origin_list == ["http://localhost:3000", "http://127.0.0.1:3000"]


def test_origins_are_trimmed_and_empty_entries_dropped(monkeypatch):
    settings = _settings(monkeypatch, CORS_ORIGINS=" https://rizal.vercel.app/ ,https://b.example,")
    assert settings.cors_origin_list == ["https://rizal.vercel.app", "https://b.example"]


def test_origin_regex_is_off_by_default(monkeypatch):
    assert _settings(monkeypatch).cors_origin_regex is None


def test_origin_regex_is_read_from_the_environment(monkeypatch):
    pattern = r"https://rizal-ai-[a-z0-9-]+\.vercel\.app"
    assert _settings(monkeypatch, CORS_ORIGIN_REGEX=pattern).cors_origin_regex == pattern


def test_blank_origin_regex_means_none(monkeypatch):
    assert _settings(monkeypatch, CORS_ORIGIN_REGEX="").cors_origin_regex is None
    assert _settings(monkeypatch, CORS_ORIGIN_REGEX="   ").cors_origin_regex is None


PRODUCTION = {
    "ENV": "production",
    "DATABASE_URL": "postgresql+asyncpg://u:p@db.internal:5432/rizalai",
    "SESSION_JWT_SECRET": "a" * 64,
    "CORS_ORIGINS": "https://rizal-ai.vercel.app",
    "AUDIO_STORE": "s3",
    "S3_ENDPOINT_URL": "https://storage.example",
    "S3_BUCKET": "audio-abc123",
    "S3_ACCESS_KEY_ID": "key",
    "S3_SECRET_ACCESS_KEY": "secret",
    "AUDIO_BASE_URL": "https://api.example/audio",
    "LLM_PROVIDER": "openrouter",
    "OPENROUTER_API_KEY": "sk-test",
}


def _env(monkeypatch, drop: tuple[str, ...] = (), **overrides: str) -> Settings:
    """Settings from exactly these variables: every setting's variable and
    RAILWAY_ENVIRONMENT are cleared first, no .env file is read, and names in
    `drop` are left unset."""
    for name in [*(f.upper() for f in Settings.model_fields), "RAILWAY_ENVIRONMENT"]:
        monkeypatch.delenv(name, raising=False)
    for name, value in {**PRODUCTION, **overrides}.items():
        if name not in drop:
            monkeypatch.setenv(name, value)
    return Settings(_env_file=None)  # type: ignore[call-arg]


@pytest.mark.parametrize(
    "given",
    ["postgresql://u:p@h:5432/db", "postgres://u:p@h:5432/db", "postgresql+asyncpg://u:p@h:5432/db"],
    ids=["postgresql", "postgres", "asyncpg"],
)
def test_database_url_is_rewritten_to_asyncpg(monkeypatch, given):
    settings = _env(monkeypatch, DATABASE_URL=given, TEST_DATABASE_URL=given)
    assert settings.database_url == "postgresql+asyncpg://u:p@h:5432/db"
    assert settings.test_database_url == "postgresql+asyncpg://u:p@h:5432/db"


def test_complete_production_settings_pass(monkeypatch):
    _env(monkeypatch).validate_for_production()


REQUIRED = [
    "SESSION_JWT_SECRET",
    "CORS_ORIGINS",
    "DATABASE_URL",
    "S3_ENDPOINT_URL",
    "S3_BUCKET",
    "S3_ACCESS_KEY_ID",
    "S3_SECRET_ACCESS_KEY",
    "AUDIO_BASE_URL",
    "OPENROUTER_API_KEY",
    "LLM_PROVIDER",
]


@pytest.mark.parametrize("variable", REQUIRED)
def test_production_refuses_an_unset_setting(monkeypatch, variable):
    settings = _env(monkeypatch, drop=(variable,))
    with pytest.raises(ProductionConfigError, match=variable):
        settings.validate_for_production()


@pytest.mark.parametrize("variable", [v for v in REQUIRED if v not in ("LLM_PROVIDER", "DATABASE_URL")])
def test_production_refuses_a_blank_setting(monkeypatch, variable):
    settings = _env(monkeypatch, **{variable: ""})
    with pytest.raises(ProductionConfigError, match=variable):
        settings.validate_for_production()


@pytest.mark.parametrize(
    ("variable", "local_value"),
    [
        ("CORS_ORIGINS", "http://localhost:3000,http://127.0.0.1:3000"),
        ("DATABASE_URL", "postgresql+asyncpg://postgres:postgres@localhost:5432/rizalai"),
        ("DATABASE_URL", "postgresql://postgres:postgres@127.0.0.1/rizalai"),
        ("AUDIO_BASE_URL", "http://localhost:8000/audio"),
    ],
)
def test_production_refuses_local_values(monkeypatch, variable, local_value):
    settings = _env(monkeypatch, **{variable: local_value})
    with pytest.raises(ProductionConfigError, match=variable):
        settings.validate_for_production()


def test_production_accepts_the_fake_llm_when_written_out(monkeypatch):
    """The first deploy runs without an OpenRouter key (docs/deploy.md)."""
    _env(monkeypatch, drop=("OPENROUTER_API_KEY",), LLM_PROVIDER="fake").validate_for_production()


def test_anthropic_needs_its_key(monkeypatch):
    settings = _env(monkeypatch, LLM_PROVIDER="anthropic")
    with pytest.raises(ProductionConfigError, match="ANTHROPIC_API_KEY"):
        settings.validate_for_production()
    _env(monkeypatch, LLM_PROVIDER="anthropic", ANTHROPIC_API_KEY="sk-ant").validate_for_production()


def test_embeddings_are_not_checked(monkeypatch):
    """Embeddings are CLI only, so the API does not require their key."""
    _env(monkeypatch, EMBEDDINGS_PROVIDER="deepinfra").validate_for_production()


def test_s3_and_openrouter_settings_are_needed_only_when_chosen(monkeypatch):
    s3 = ("S3_ENDPOINT_URL", "S3_BUCKET", "S3_ACCESS_KEY_ID", "S3_SECRET_ACCESS_KEY")
    settings = _env(monkeypatch, drop=(*s3, "OPENROUTER_API_KEY"), AUDIO_STORE="local", LLM_PROVIDER="fake")
    settings.validate_for_production()


@pytest.mark.parametrize("store", ["local", "s3"])
@pytest.mark.parametrize(
    "value", [None, "", "  ", "http://localhost:8000/audio", "http://127.0.0.1:8000/audio"]
)
def test_production_needs_a_public_audio_base_url_with_either_store(monkeypatch, store, value):
    """The clips are served from the image under AUDIO_STORE=local (plan 015),
    and the base URL is written into every lesson whichever store holds them."""
    if value is None:
        settings = _env(monkeypatch, drop=("AUDIO_BASE_URL",), AUDIO_STORE=store)
    else:
        settings = _env(monkeypatch, AUDIO_STORE=store, AUDIO_BASE_URL=value)
    with pytest.raises(ProductionConfigError, match="AUDIO_BASE_URL"):
        settings.validate_for_production()


@pytest.mark.parametrize("store", ["local", "s3"])
@pytest.mark.parametrize(
    "value",
    [
        "http://api.example/audio",
        "https://api.example",
        "https://api.example/",
        "https://api.example/clips",
        "https://api.example/audio/v2",
        "api.example/audio",
    ],
    ids=["http", "no-path", "slash", "other-path", "past-audio", "no-scheme"],
)
def test_production_needs_an_https_audio_base_url_that_ends_in_audio(monkeypatch, store, value):
    """The route is /audio/{key} and the web app is served over https: any
    other base URL would be written into every lesson and play nothing."""
    settings = _env(monkeypatch, AUDIO_STORE=store, AUDIO_BASE_URL=value)
    with pytest.raises(ProductionConfigError, match="AUDIO_BASE_URL"):
        settings.validate_for_production()


@pytest.mark.parametrize(
    "value", ["https://api.example/audio", "https://api.example/audio/", "https://example.com/api/audio"]
)
def test_production_accepts_an_https_audio_base_url_that_ends_in_audio(monkeypatch, value):
    _env(monkeypatch, AUDIO_BASE_URL=value).validate_for_production()


def test_local_development_asks_nothing_of_the_audio_base_url(monkeypatch):
    _env(monkeypatch, ENV="local", AUDIO_BASE_URL="http://192.168.1.20:8000/clips").validate_for_production()


def test_the_local_audio_folder_is_the_audio_folder_of_the_content_directory(monkeypatch):
    default = _env(monkeypatch)  # neither CONTENT_DIR nor AUDIO_LOCAL_DIR is set
    assert default.audio_local_dir == default.content_dir / "audio" == Path("../../content/audio")
    # It follows CONTENT_DIR, which is how the API image finds the clips baked into it.
    assert _env(monkeypatch, CONTENT_DIR="/app/content").audio_local_dir == Path("/app/content/audio")


def test_an_explicit_local_audio_folder_is_used_as_given(monkeypatch):
    settings = _env(monkeypatch, CONTENT_DIR="/app/content", AUDIO_LOCAL_DIR="/srv/audio")
    assert settings.audio_local_dir == Path("/srv/audio")
    assert settings.content_dir == Path("/app/content")


@pytest.mark.parametrize("host", [None, "localhost", "LocalHost", "127.0.0.1", "::1"])
def test_these_hosts_are_this_machine(host):
    assert is_local_host(host) is True


def test_every_listed_local_host_is_this_machine():
    assert len(LOCAL_HOSTS) == 4 and all(is_local_host(host) for host in LOCAL_HOSTS)


@pytest.mark.parametrize("host", ["rizal-ai.up.railway.app", "db.internal", "10.0.0.5", "localhost.example"])
def test_these_hosts_are_not(host):
    assert is_local_host(host) is False


@pytest.mark.parametrize(
    ("url", "local"),
    [
        ("postgresql+asyncpg://postgres:postgres@localhost:5432/rizalai", True),
        ("postgresql://postgres:postgres@127.0.0.1/rizalai", True),
        ("postgresql+asyncpg:///rizalai", True),  # a socket on this machine
        ("postgresql+asyncpg://u:p@db.internal:5432/rizalai", False),
        ("postgresql://u:p@shuttle.proxy.rlwy.net:34659/rizalai", False),
    ],
)
def test_the_settings_say_whether_the_database_is_on_this_machine(monkeypatch, url, local):
    assert _env(monkeypatch, DATABASE_URL=url).database_is_local is local


def test_under_test_it_is_the_test_database_that_counts(monkeypatch):
    here = "postgresql+asyncpg://postgres:postgres@localhost:5432/rizalai_test"
    there = "postgresql+asyncpg://u:p@db.internal:5432/rizalai"
    test_is_here = _env(monkeypatch, ENV="test", DATABASE_URL=there, TEST_DATABASE_URL=here)
    assert test_is_here.database_is_local is True
    test_is_there = _env(monkeypatch, ENV="test", DATABASE_URL=here, TEST_DATABASE_URL=there)
    assert test_is_there.database_is_local is False


def test_an_old_settings_file_that_names_a_tts_engine_still_loads(monkeypatch, tmp_path):
    _env(monkeypatch)  # nothing in the environment decides the three settings below
    for name in ("LOG_LEVEL", "TTS_ENGINE", "XTTS_SPEAKER_WAV"):
        monkeypatch.delenv(name, raising=False)
    old = tmp_path / "settings-from-before-plan-015.txt"
    old.write_text(
        "LOG_LEVEL=WARNING\nTTS_ENGINE=xtts\nXTTS_SPEAKER_WAV=/srv/speaker.wav\n", encoding="utf-8"
    )

    settings = Settings(_env_file=old)

    assert settings.log_level == "WARNING"  # the file was read
    assert not hasattr(settings, "tts_engine") and not hasattr(settings, "xtts_speaker_wav")


def test_local_loads_with_the_same_gaps(monkeypatch):
    settings = _env(
        monkeypatch, drop=("SESSION_JWT_SECRET", "CORS_ORIGINS", "DATABASE_URL", "LLM_PROVIDER"), ENV="local"
    )
    settings.validate_for_production()  # a no-op outside production


def test_railway_without_env_runs_as_production(monkeypatch):
    settings = _env(monkeypatch, drop=("ENV",), RAILWAY_ENVIRONMENT="production")
    assert settings.env == "production"
    settings.validate_for_production()

    missing = _env(monkeypatch, drop=("ENV", "SESSION_JWT_SECRET"), RAILWAY_ENVIRONMENT="production")
    with pytest.raises(ProductionConfigError, match="SESSION_JWT_SECRET"):
        missing.validate_for_production()


@pytest.mark.parametrize("env", ["local", "test", "ci"])
def test_railway_with_a_non_production_env_refuses_to_start(monkeypatch, env):
    settings = _env(monkeypatch, ENV=env, RAILWAY_ENVIRONMENT="production")
    with pytest.raises(ProductionConfigError, match="RAILWAY_ENVIRONMENT"):
        settings.validate_for_production()


def test_s3_bucket_has_no_default(monkeypatch):
    monkeypatch.delenv("S3_BUCKET", raising=False)
    assert Settings(_env_file=None).s3_bucket == ""  # type: ignore[call-arg]


def test_create_app_refuses_to_start_in_production_without_a_secret(monkeypatch):
    from rizalai.main import create_app

    _env(monkeypatch, drop=("SESSION_JWT_SECRET",))
    get_settings.cache_clear()
    try:
        with pytest.raises(ProductionConfigError, match="SESSION_JWT_SECRET"):
            create_app()
    finally:
        monkeypatch.undo()
        get_settings.cache_clear()


def test_the_supabase_secret_setting_is_gone():
    """Tech debt 16: the SUPABASE_JWT_SECRET fallback was removed after the first deploy."""
    assert "supabase_jwt_secret" not in Settings.model_fields


# The chat (plan 033): off by default, and when on in production it needs a real model and real embeddings.


def test_the_chat_is_off_by_default_with_the_specs_limits(monkeypatch):
    settings = _env(monkeypatch)
    assert settings.talk_enabled is False
    assert (settings.talk_daily_per_learner, settings.talk_daily_app, settings.talk_monthly_budget_usd) == (
        10,
        1000,
        10.0,
    )
    settings.validate_for_production()


def test_the_chat_on_in_production_needs_its_model_and_embeddings(monkeypatch):
    with pytest.raises(ProductionConfigError) as refused:
        _env(monkeypatch, TALK_ENABLED="true").validate_for_production()
    assert "TALK_MODEL" in str(refused.value) and "EMBEDDINGS_PROVIDER" in str(refused.value)

    with pytest.raises(ProductionConfigError, match="EMBEDDINGS_API_KEY"):
        _env(
            monkeypatch, TALK_ENABLED="true", TALK_MODEL="some/model", EMBEDDINGS_PROVIDER="deepinfra"
        ).validate_for_production()

    _env(
        monkeypatch, TALK_ENABLED="true", TALK_MODEL="some/model", EMBEDDINGS_PROVIDER="openrouter"
    ).validate_for_production()
    _env(
        monkeypatch,
        TALK_ENABLED="true",
        TALK_MODEL="some/model",
        EMBEDDINGS_PROVIDER="deepinfra",
        EMBEDDINGS_API_KEY="k",
    ).validate_for_production()


def test_the_chat_on_in_production_refuses_the_fake_model(monkeypatch):
    with pytest.raises(ProductionConfigError, match="LLM_PROVIDER"):
        _env(
            monkeypatch,
            TALK_ENABLED="true",
            TALK_MODEL="m",
            EMBEDDINGS_PROVIDER="openrouter",
            LLM_PROVIDER="fake",
        ).validate_for_production()


def test_the_chats_clients_are_made_only_when_it_is_on(monkeypatch):
    from rizalai.talk.router import build_talk_deps

    off = build_talk_deps(_env(monkeypatch))
    assert off.enabled is False and off.embedder is None and off.llm is None
    on = build_talk_deps(
        _env(monkeypatch, TALK_ENABLED="true", TALK_MODEL="some/model", EMBEDDINGS_PROVIDER="openrouter")
    )
    assert on.enabled and on.llm.model == "some/model" and on.embedder.model == "baai/bge-m3"
    assert on.limits.per_learner == 10 and on.limits.per_address == 50
    # Some reasoning and room to finish, unless the owner sets otherwise. Medium since the
    # third run: at low, the model recommended did not reason at all and miscounted years (D62).
    assert on.llm._reasoning_effort == "medium" and on.llm._max_tokens == 1000
    other = build_talk_deps(
        _env(
            monkeypatch,
            TALK_ENABLED="true",
            TALK_MODEL="some/model",
            EMBEDDINGS_PROVIDER="openrouter",
            TALK_REASONING_EFFORT="",
        )
    )
    assert other.llm._reasoning_effort is None


# The chat's own provider (plan 033, the second round): LLM_PROVIDER is also the
# lesson reflections', which stay on the fake in production. Opening the chat
# must not start writing reflections with a real model.


def test_the_chat_takes_its_own_provider_and_leaves_the_reflections_alone(monkeypatch):
    from rizalai.generation.llm import FakeLLMClient, OpenRouterLLMClient, build_llm_client
    from rizalai.talk.router import build_talk_deps

    settings = _env(
        monkeypatch,
        LLM_PROVIDER="fake",
        TALK_PROVIDER="openrouter",
        TALK_ENABLED="true",
        TALK_MODEL="some/model",
        EMBEDDINGS_PROVIDER="openrouter",
    )
    settings.validate_for_production()
    assert settings.talk_llm_provider == "openrouter"
    assert isinstance(build_talk_deps(settings).llm, OpenRouterLLMClient)
    assert isinstance(build_llm_client(settings), FakeLLMClient)


def test_with_no_provider_of_its_own_the_chat_follows_the_reflections(monkeypatch):
    assert _env(monkeypatch).talk_llm_provider == "openrouter"
    assert _env(monkeypatch, LLM_PROVIDER="fake").talk_llm_provider == "fake"


def test_the_chats_own_provider_needs_its_key_and_may_not_be_the_fake(monkeypatch):
    chat = {"TALK_ENABLED": "true", "TALK_MODEL": "m", "EMBEDDINGS_PROVIDER": "openrouter"}
    with pytest.raises(ProductionConfigError, match="ANTHROPIC_API_KEY"):
        _env(monkeypatch, TALK_PROVIDER="anthropic", **chat).validate_for_production()
    with pytest.raises(ProductionConfigError, match="TALK_PROVIDER"):
        _env(monkeypatch, TALK_PROVIDER="fake", **chat).validate_for_production()
    with pytest.raises(ProductionConfigError, match="OPENROUTER_API_KEY"):
        _env(
            monkeypatch,
            drop=("OPENROUTER_API_KEY",),
            LLM_PROVIDER="fake",
            TALK_PROVIDER="openrouter",
            TALK_ENABLED="true",
            TALK_MODEL="m",
            EMBEDDINGS_PROVIDER="deepinfra",
            EMBEDDINGS_API_KEY="k",
        ).validate_for_production()
