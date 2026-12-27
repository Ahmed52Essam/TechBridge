from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

backend_dir = Path(__file__).resolve().parent

class Settings(BaseSettings):
    database_url : str = f"sqlite:///{(backend_dir / 'techbridge.db').as_posix()}"
    cookie_secure : bool = False

    model_config = SettingsConfigDict(
        env_file= backend_dir / ".env",
        extra= 'ignore',
    )

settings = Settings() 