from functools import lru_cache
import json
from pathlib import Path
from typing import Annotated

from pydantic import Field, SecretStr, field_validator
from pydantic_settings import BaseSettings, NoDecode, SettingsConfigDict
from sqlalchemy.engine import URL


BASE_DIR = Path(__file__).resolve().parents[2]


class Settings(BaseSettings):

    # Application settings
    app_name: str = "Job Application Autopilot"
    app_env: str = "development"
    debug: bool = True
    cors_origins: Annotated[list[str], NoDecode] = ["http://localhost:5173"]

    # Supabase Cloud database settings
    supabase_db_host: str
    supabase_db_port: int = 5432
    supabase_db_name: str = "postgres"
    supabase_db_user: str
    supabase_db_password: SecretStr

    # Supabase Storage settings (private bucket)
    supabase_url: str | None = None
    supabase_secret_key: SecretStr | None = None
    supabase_service_role_key: SecretStr | None = None
    supabase_resume_bucket: str = "resumes"
    supabase_signed_url_ttl_seconds: int = Field(default=3600, gt=0)

    # n8n Webhook & Callback security settings
    n8n_webhook_url: str | None = None
    n8n_api_key: SecretStr | None = None
    n8n_callback_secret: SecretStr | None = None
    n8n_request_timeout_seconds: float = Field(default=15.0, gt=0)

    @field_validator("cors_origins", mode="before")
    @classmethod
    def parse_cors_origins(cls, value: object) -> list[str]:
        if isinstance(value, str):
            stripped = value.strip()
            if not stripped:
                return ["http://localhost:5173"]
            if stripped.startswith("["):
                parsed = json.loads(stripped)
                return [str(origin).strip() for origin in parsed if str(origin).strip()]
            return [origin.strip() for origin in stripped.split(",") if origin.strip()]
        if isinstance(value, list):
            return [str(origin).strip() for origin in value if str(origin).strip()]
        return ["http://localhost:5173"]

    @field_validator("n8n_webhook_url", "supabase_url", mode="before")
    @classmethod
    def validate_optional_http_url(cls, value: object) -> str | None:
        if value is None:
            return None
        text = str(value).strip()
        if not text:
            return None
        if not (text.startswith("http://") or text.startswith("https://")):
            raise ValueError("URL must start with http:// or https://")
        return text.rstrip("/")

    model_config = SettingsConfigDict(
        env_file=BASE_DIR / ".env",
        env_file_encoding="utf-8",
        extra="ignore"
    )

    @property
    def database_url(self) -> URL:

        return URL.create(
            drivername="postgresql+asyncpg",
            username=self.supabase_db_user,
            password=self.supabase_db_password.get_secret_value(),
            host=self.supabase_db_host,
            port=self.supabase_db_port,
            database=self.supabase_db_name
        )


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()