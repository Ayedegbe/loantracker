import os
from datetime import timedelta


def _normalize_db_url(url):
    # Render (and Heroku) hand out "postgres://", but SQLAlchemy 1.4+/2.0 only
    # accepts "postgresql://" — rewrite it so pasting their connection string
    # straight into DATABASE_URL just works.
    if url and url.startswith("postgres://"):
        return url.replace("postgres://", "postgresql://", 1)
    return url


class Config:
    BASE_DIR = os.path.abspath(os.path.dirname(__file__))
    SQLALCHEMY_DATABASE_URI = _normalize_db_url(os.getenv('DATABASE_URL')) or f"sqlite:///{os.path.join(BASE_DIR, 'loans.db')}"
    SQLALCHEMY_TRACK_MODIFICATIONS = False
    SECRET_KEY = os.environ.get("SECRET_KEY") or "your-secret-key"
    JWT_SECRET_KEY = os.environ.get("JWT_SECRET_KEY") or "your-jwt-secret-key"
    JWT_ACCESS_TOKEN_EXPIRES = timedelta(days=7)
