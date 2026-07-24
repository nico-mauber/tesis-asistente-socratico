import logging

from sqlalchemy import create_engine, inspect, text
from sqlalchemy.orm import sessionmaker, DeclarativeBase

from app.config import settings

logger = logging.getLogger(__name__)

print(f"[DB] Usando base de datos: {settings.database_url}")

# SQLite necesita check_same_thread=False para usarse con FastAPI (multi-hilo)
_connect_args = {"check_same_thread": False} if settings.database_url.startswith("sqlite") else {}

engine = create_engine(settings.database_url, connect_args=_connect_args)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


class Base(DeclarativeBase):
    pass


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def _ensure_columns():
    """
    Migración mínima para el prototipo (sin Alembic): agrega columnas nuevas a tablas
    que ya existían. create_all() crea tablas faltantes pero NO altera tablas existentes.
    """
    inspector = inspect(engine)
    if "users" not in inspector.get_table_names():
        return
    user_columns = {c["name"] for c in inspector.get_columns("users")}
    if "role" not in user_columns:
        with engine.begin() as conn:
            conn.execute(text("ALTER TABLE users ADD COLUMN role VARCHAR(20) NOT NULL DEFAULT 'student'"))
        logger.info("Migración: columna 'role' agregada a users")


def create_tables():
    from app.db import models  # noqa: F401 — registra los modelos
    Base.metadata.create_all(bind=engine)
    _ensure_columns()
