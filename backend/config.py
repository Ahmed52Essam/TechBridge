from pathlib import Path
from typing import Literal

from pydantic_settings import BaseSettings, SettingsConfigDict

backend_dir = Path(__file__).resolve().parent

class Settings(BaseSettings):
    database_url : str = f"sqlite:///{(backend_dir / 'techbridge.db').as_posix()}"
    cookie_secure : bool = False
    cookie_samesite : Literal["lax", "strict", "none"] = "lax"
    cors_origins : str = ""
    admin_emails : str = ""
    gemini_api_key : str = ""
    gemini_model : str = "gemini-3.5-flash-lite"

    @property
    def allowed_origins(self) -> list[str]:
        return [
            origin.strip().rstrip("/")
            for origin in self.cors_origins.split(",")
            if origin.strip()
        ]

    @property
    def admin_email_set(self) -> set[str]:
        return {
            email.strip().lower()
            for email in self.admin_emails.split(",")
            if email.strip()
        }

    model_config = SettingsConfigDict(
        env_file= backend_dir / ".env",
        extra= 'ignore',
    )

settings = Settings() 