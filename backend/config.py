from pathlib import Path
from typing import Literal

from pydantic_settings import BaseSettings, SettingsConfigDict

backend_dir = Path(__file__).resolve().parent

class Settings(BaseSettings):
    database_url : str = f"sqlite:///{(backend_dir / 'techbridge.db').as_posix()}"
    cookie_secure : bool = False
    cookie_samesite : Literal["lax", "strict", "none"] = "lax"
    cors_origins : str = ""

    @property
    def allowed_origins(self) -> list[str]:
        return [
            origin.strip().rstrip("/")
            for origin in self.cors_origins.split(",")
            if origin.strip()
        ]

    model_config = SettingsConfigDict(
        env_file= backend_dir / ".env",
        extra= 'ignore',
    )

settings = Settings() 