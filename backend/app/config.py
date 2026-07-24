from pathlib import Path
from pydantic_settings import BaseSettings, SettingsConfigDict, PydanticBaseSettingsSource, DotEnvSettingsSource, EnvSettingsSource

# Sube dos niveles desde backend/app/config.py → backend/ → Tesis/.env
_ENV_FILE = Path(__file__).resolve().parent.parent.parent / ".env"


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=str(_ENV_FILE), extra="ignore")

    @classmethod
    def settings_customise_sources(cls, settings_cls, init_settings, env_settings, dotenv_settings, **kwargs):
        # .env tiene prioridad sobre variables del sistema
        return (init_settings, dotenv_settings, env_settings)

    # LLM (Groq — free tier, no credit card)
    groq_api_key: str
    llm_model: str = "llama-3.3-70b-versatile"      # tutor (razonamiento pedagógico)
    llm_fast_model: str = "llama-3.1-8b-instant"    # clasificación/evaluación (barato y rápido)

    # Embeddings — locales (sentence-transformers), no requieren API key

    # Base de datos relacional (SQLite — archivo local, sin servidor ni contraseñas)
    database_url: str = f"sqlite:///{(_ENV_FILE.parent / 'socratic.db').as_posix()}"

    # Qdrant
    qdrant_url: str = "http://localhost:6333"
    qdrant_collection: str = "bases_de_datos_2"

    # JWT
    jwt_secret: str
    jwt_algorithm: str = "HS256"
    jwt_expire_minutes: int = 10080  # 7 días

    # Admin backoffice
    admin_password: str = "admin"

    # LangSmith (opcional)
    langchain_tracing_v2: bool = False
    langsmith_api_key: str = ""
    langsmith_project: str = "socratic-agent"


settings = Settings()
