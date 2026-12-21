from pathlib import Path
from typing import List
from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


BASE_DIR = Path(__file__).resolve().parents[2]


class Settings(BaseSettings):
    """Application settings loaded from environment variables or .env."""

    APP_NAME: str = "个人博客后台管理系统"
    DEBUG: bool = True
    ENABLE_DOCS: bool = True
    TIMEZONE: str = "Asia/Shanghai"

    DATABASE_URL: str = "sqlite:///./data/blog.db"

    JWT_SECRET_KEY: str = "dev-only-secret-key-please-change-in-production"
    JWT_ALGORITHM: str = "HS256"
    JWT_EXPIRE_MINUTES: int = 1440

    CORS_ORIGINS: List[str] = ["http://localhost:5173", "http://127.0.0.1:5173"]

    UPLOAD_DIR: str = "uploads"
    MAX_UPLOAD_MB: int = 5
    STATUS_WEBHOOK_KEY: str = ""
    AUTO_GIT_DEPLOY: bool = True

    DEFAULT_ADMIN_USERNAME: str = "whhyy7335"
    DEFAULT_ADMIN_EMAIL: str = "admin@example.com"
    DEFAULT_ADMIN_PASSWORD: str = "000000"
    DEFAULT_ADMIN_NICKNAME: str = "博主"

    model_config = SettingsConfigDict(
        env_file=str(BASE_DIR / ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @field_validator("CORS_ORIGINS", mode="before")
    @classmethod
    def parse_cors_origins(cls, v):
        if isinstance(v, str):
            v = v.strip()
            if v.startswith("["):
                import json

                return json.loads(v)
            return [item.strip() for item in v.split(",") if item.strip()]
        return v

    @property
    def resolved_database_url(self) -> str:
        """Resolve relative SQLite file paths against backend BASE_DIR."""
        prefix = "sqlite:///"
        if self.DATABASE_URL.startswith(prefix) and not self.DATABASE_URL.startswith("sqlite:///:memory:"):
            raw_path = self.DATABASE_URL[len(prefix):]
            p = Path(raw_path)
            if not p.is_absolute():
                p = (BASE_DIR / p).resolve()
            p.parent.mkdir(parents=True, exist_ok=True)
            return f"sqlite:///{p.as_posix()}"
        return self.DATABASE_URL

    @property
    def sqlite_file_path(self) -> Path | None:
        """Return local SQLite Path if using file-backed SQLite."""
        url = self.resolved_database_url
        prefix = "sqlite:///"
        if url.startswith(prefix) and not url.startswith("sqlite:///:memory:"):
            return Path(url[len(prefix):])
        return None

    @property
    def resolved_upload_dir(self) -> Path:
        """Resolve upload directory against backend BASE_DIR and ensure it exists."""
        p = Path(self.UPLOAD_DIR)
        if not p.is_absolute():
            p = (BASE_DIR / p).resolve()
        p.mkdir(parents=True, exist_ok=True)
        return p


settings = Settings()
