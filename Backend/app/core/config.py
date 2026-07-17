from functools import lru_cache
from pathlib import Path
from typing import Literal

from pydantic import model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

BASE_DIR = Path(__file__).resolve().parents[2]
DATA_DIR = BASE_DIR / "data"

Task = Literal["generate", "judge", "fast", "tutor"]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    app_name: str = "Bhasha AI"
    environment: Literal["dev", "test", "prod"] = "dev"
    api_prefix: str = "/api/v1"
    app_timezone: str = "Asia/Kolkata"
    cors_origins: str = "http://localhost:5173,http://127.0.0.1:5173"

    database_url: str = f"sqlite:///{BASE_DIR / 'var' / 'app.db'}"

    jwt_secret: str = "dev-insecure-secret-change-me-in-production-please"
    jwt_algorithm: str = "HS256"
    jwt_expire_minutes: int = 60 * 24 * 7

    # LLM: "mock" works offline; "gemini" covers Gemini + Gemma; "openai_compat" covers vLLM/any OpenAI-style server.
    llm_provider: Literal["mock", "gemini", "openai_compat"] = "mock"
    gemini_api_key: str | None = None
    openai_compat_base_url: str = "http://localhost:8001/v1"
    openai_compat_api_key: str = "EMPTY"
    llm_model_generate: str = "gemini-2.5-flash"
    llm_model_judge: str = "gemini-2.5-pro"
    llm_model_fast: str = "gemma-3-27b-it"
    llm_model_tutor: str = "gemini-2.5-flash"
    llm_embed_model: str = "gemini-embedding-001"
    llm_timeout_s: float = 60.0

    vector_backend: Literal["memory", "chroma"] = "memory"
    chroma_host: str | None = None
    chroma_port: int = 8000
    chroma_path: str = str(BASE_DIR / "var" / "chroma")

    judge_threshold: float = 0.75
    max_generation_attempts: int = 3
    use_crewai: bool = False

    @model_validator(mode="after")
    def _check_prod(self) -> "Settings":
        if self.environment == "prod" and self.jwt_secret.startswith("dev-"):
            raise ValueError("JWT_SECRET must be set in production")
        return self

    @property
    def cors_origin_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]

    def model_for(self, task: Task) -> str:
        return {
            "generate": self.llm_model_generate,
            "judge": self.llm_model_judge,
            "fast": self.llm_model_fast,
            "tutor": self.llm_model_tutor,
        }[task]


@lru_cache
def get_settings() -> Settings:
    return Settings()
