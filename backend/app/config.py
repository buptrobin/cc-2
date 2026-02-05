import os
from dataclasses import dataclass


@dataclass(frozen=True)
class Settings:
    bridge_url: str
    cors_origins: list[str]


def _split_csv(value: str) -> list[str]:
    parts = [item.strip() for item in value.split(",")]
    return [item for item in parts if item]


def load_settings() -> Settings:
    bridge_url = os.getenv("BRIDGE_URL", "http://localhost:3001")
    cors_env = os.getenv("CORS_ORIGINS", "http://localhost:5173")
    cors_origins = _split_csv(cors_env)
    return Settings(bridge_url=bridge_url, cors_origins=cors_origins)
