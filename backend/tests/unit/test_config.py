from pydantic import ValidationError
import pytest

from app.core.config import Settings


def _set_base_db_env(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("SUPABASE_DB_HOST", "db.example.supabase.co")
    monkeypatch.setenv("SUPABASE_DB_USER", "postgres")
    monkeypatch.setenv("SUPABASE_DB_PASSWORD", "test-secret-password")


def test_cors_origins_parses_json_array_from_env(monkeypatch: pytest.MonkeyPatch):
    _set_base_db_env(monkeypatch)
    monkeypatch.setenv(
        "CORS_ORIGINS",
        '["http://localhost:5173", "https://app.example.com"]',
    )

    loaded = Settings(_env_file=None)
    assert loaded.cors_origins == ["http://localhost:5173", "https://app.example.com"]


def test_cors_origins_parses_comma_separated_from_env(monkeypatch: pytest.MonkeyPatch):
    _set_base_db_env(monkeypatch)
    monkeypatch.setenv(
        "CORS_ORIGINS",
        "http://localhost:5173, https://app.example.com",
    )

    loaded = Settings(_env_file=None)
    assert loaded.cors_origins == ["http://localhost:5173", "https://app.example.com"]


@pytest.mark.parametrize("bad_timeout", ["0", "-5", "-0.1"])
def test_n8n_request_timeout_must_be_positive(
    monkeypatch: pytest.MonkeyPatch, bad_timeout: str
):
    _set_base_db_env(monkeypatch)
    monkeypatch.setenv("N8N_REQUEST_TIMEOUT_SECONDS", bad_timeout)

    with pytest.raises(ValidationError):
        Settings(_env_file=None)


@pytest.mark.parametrize("bad_ttl", ["0", "-1", "-3600"])
def test_supabase_signed_url_ttl_must_be_positive(
    monkeypatch: pytest.MonkeyPatch, bad_ttl: str
):
    _set_base_db_env(monkeypatch)
    monkeypatch.setenv("SUPABASE_SIGNED_URL_TTL_SECONDS", bad_ttl)

    with pytest.raises(ValidationError):
        Settings(_env_file=None)
