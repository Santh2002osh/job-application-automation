from functools import lru_cache
from pathlib import Path

from pydantic import SecretStr
from pydantic_settings import BaseSettings, SettingsConfigDict
from sqlalchemy.engine import URL


BASE_DIR = Path(__file__).resolve().parents[2]


class Settings(BaseSettings):

    # Application settings
    app_name: str = "Job Application Autopilot"
    app_env: str = "development"
    debug: bool = True

    # Supabase Cloud database settings
    supabase_db_host: str
    supabase_db_port: int = 5432
    supabase_db_name: str = "postgres"
    supabase_db_user: str
    supabase_db_password: SecretStr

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