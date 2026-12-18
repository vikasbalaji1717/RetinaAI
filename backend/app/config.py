"""Application configuration for RetinaAI backend."""

from __future__ import annotations

import os
from pathlib import Path

from pydantic import BaseModel


BACKEND_ROOT = Path(__file__).resolve().parent.parent


def _load_dotenv_file(env_path: Path) -> None:
    """Load key=value pairs from .env if present without overriding process env."""
    if not env_path.exists():
        return
    for raw_line in env_path.read_text(encoding="utf-8").splitlines():
        line = raw_line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        os.environ.setdefault(key.strip(), value.strip())


_load_dotenv_file(BACKEND_ROOT / ".env")


class Settings(BaseModel):
    """Runtime settings loaded from environment variables or defaults."""

    host: str = os.getenv("RETINAAI_HOST", "127.0.0.1")
    port: int = int(os.getenv("RETINAAI_PORT", "8000"))
    model_path: str = os.getenv(
        "RETINAAI_MODEL_PATH",
        str(BACKEND_ROOT / "models" / "resnet50_dr_final.pth"),
    )
    db_path: str = os.getenv(
        "RETINAAI_DB_PATH",
        str(BACKEND_ROOT / "data" / "retinaai.db"),
    )
    thumbnails_dir: str = os.getenv(
        "RETINAAI_THUMBNAILS_DIR",
        str(BACKEND_ROOT / "data" / "thumbnails"),
    )
    max_upload_mb: int = int(os.getenv("RETINAAI_MAX_UPLOAD_MB", "20"))
    cors_origins: str = os.getenv(
        "RETINAAI_CORS_ORIGINS",
        "http://localhost:5173,http://127.0.0.1:5173",
    )

    @property
    def resolved_model_path(self) -> Path:
        p = Path(self.model_path)
        return p if p.is_absolute() else (BACKEND_ROOT / p).resolve()

    @property
    def resolved_db_path(self) -> Path:
        p = Path(self.db_path)
        return p if p.is_absolute() else (BACKEND_ROOT / p).resolve()

    @property
    def resolved_thumbnails_dir(self) -> Path:
        p = Path(self.thumbnails_dir)
        return p if p.is_absolute() else (BACKEND_ROOT / p).resolve()

    @property
    def max_upload_bytes(self) -> int:
        return self.max_upload_mb * 1024 * 1024

    @property
    def cors_origin_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]


settings = Settings()

ALLOWED_EXTENSIONS = {".png", ".jpg", ".jpeg", ".webp"}
ALLOWED_PIL_FORMATS = {"PNG", "JPEG", "WEBP"}
