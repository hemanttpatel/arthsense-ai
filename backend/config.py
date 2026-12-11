"""Application configuration for ArthSense AI Flask backend."""
import hashlib
import os
import tempfile
from pathlib import Path
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR / ".env")

_IS_SERVERLESS = bool(os.getenv("VERCEL") or os.getenv("VERCEL_ENV") or os.getenv("AWS_LAMBDA_FUNCTION_NAME"))


def _resolve_db_path() -> str:
    env_db = os.getenv("DATABASE_PATH", "").strip()
    if env_db:
        p = Path(env_db)
        return str(p if p.is_absolute() else (BASE_DIR / p))
    if _IS_SERVERLESS:
        return str(Path(tempfile.gettempdir()) / "arthsense.db")
    return str(BASE_DIR / "database" / "arthsense.db")


def _resolve_secret_key() -> str:
    env_secret = os.getenv("SECRET_KEY", "").strip()
    if env_secret:
        return env_secret
    seed = os.getenv("VERCEL_PROJECT_PRODUCTION_URL") or os.getenv("VERCEL_URL") or "arthsense-local-dev-session-key"
    return hashlib.sha256(seed.encode("utf-8")).hexdigest()


class Config:
    SECRET_KEY = _resolve_secret_key()
    DATABASE_PATH = _resolve_db_path()
    SESSION_COOKIE_NAME = "arthsense_session"
    SESSION_COOKIE_HTTPONLY = True
    SESSION_COOKIE_SAMESITE = "Lax"
    SESSION_COOKIE_SECURE = os.getenv("SESSION_COOKIE_SECURE", "true" if _IS_SERVERLESS else "false").lower() == "true"
    PERMANENT_SESSION_LIFETIME = 60 * 60 * 24 * 7  # 7 days
    GEMINI_API_KEY = os.getenv("GEMINI_API_KEY", "").strip()
    GEMINI_MODEL = os.getenv("GEMINI_MODEL", "gemini-2.0-flash").strip()
    CORS_ORIGINS = [o.strip() for o in os.getenv("CORS_ORIGINS", "").split(",") if o.strip()]
    DEMO_USER_EMAIL = "demo@arthsense.ai"
    DEMO_USER_PASSWORD = "DemoUser@2026"
