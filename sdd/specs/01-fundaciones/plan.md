# Plan — Fase 01: Fundaciones

## 1. Enfoque
Retro-spec del andamiaje ya existente: formalizar y verificar `config.py`, `db/database.py`, `db/models.py` y `main.py` contra la Constitución. Tres capas: config (pydantic-settings) → datos (engine SQLite + Base + modelos + create_tables/migración) → app (FastAPI + lifespan + CORS + routers + /health). No introduce features; deja el terreno para las fases 02–08.

## 2. Archivos (crear/editar)
| Ruta | Capa | Responsabilidad | RF |
|---|---|---|---|
| `backend/app/config.py` | config | `Settings` desde `.env`, prioridad `.env`>sistema, defaults | RF-1 |
| `backend/app/db/database.py` | db | engine, `SessionLocal`, `Base`, `get_db`, `create_tables`, `_ensure_columns` | RF-2, RF-4 |
| `backend/app/db/models.py` | db | modelos User/Topic/Session/Message/Document/UnderstandingLog | RF-3 |
| `backend/app/main.py` | api | app FastAPI, lifespan, CORS, routers, `/health` | RF-5, RF-6, RF-7, RF-8 |
| `backend/pyproject.toml` | config | deps del stack (validar que reflejan el stack real) | RF-1 |

Todos [editar] (ya existen). Rutas alineadas con `CLAUDE.md` §Estructura.

## 3. Estado
- Backend (SocraticState): no aplica en esta fase (el estado del agente se define en Fase 04).
- Frontend: no aplica (fase de backend).
- Estado de datos: sesión SQLAlchemy por request vía `get_db()` (dependencia de FastAPI), abierta/cerrada por request.

## 4. Backend: endpoints / servicios / nodos
| Recurso | Firma / método+ruta+auth | Toca Qdrant/SQLite/Groq | Filtro topic_order |
|---|---|---|---|
| `settings` | `Settings()` (pydantic-settings) | — | — |
| `get_db()` | `() -> Iterator[Session]` | SQLite | — |
| `create_tables()` | `() -> None` (create_all + `_ensure_columns`) | SQLite | — |
| `GET /health` | público → `{"status":"ok"}` | — | — |
| routers | `include_router(..., prefix=...)` para auth/topics/chat/admin | — | — |

## 5. Componentes / UI
No aplica — andamiaje de backend, sin UI.

## 6. Rutas / navegación
- Backend: `/health` (público) + montaje de `/auth`, `/topics`, `/chat`, `/admin` (comportamiento en sus fases).
- Sin guards de autorización propios aquí (los aporta Fase 02).

## 7. Flujos compuestos
Arranque: `uvicorn` importa `app.main` → construye `FastAPI(lifespan)` → aplica CORS → monta routers → al iniciar, `lifespan` llama `create_tables()` → `Base.metadata.create_all` + `_ensure_columns()` (agrega `users.role` si falta) → app lista → `/health` responde.

## 8. Contratos de datos (SQLAlchemy / Pydantic / tipos TS)
- `Base(DeclarativeBase)`; 6 modelos con las columnas de RF-3 (tipos `Mapped[...]`).
- `Settings` (Pydantic): campos de RF-1 con tipos y defaults.
- Sin esquemas de request/response nuevos (solo `/health` retorna dict literal).

## 9. Manejo de errores y streaming
- Falta de secreto obligatorio (`groq_api_key`/`jwt_secret`) → `ValidationError` al importar config → uvicorn no levanta (falla ruidosa, deseada).
- BD bloqueada / ruta inválida → excepción de SQLAlchemy al `create_all`.
- Migración: `_ensure_columns` es idempotente (chequea `inspect` antes de `ALTER TABLE`).
- Sin SSE en esta fase.

## 10. Riesgos / decisiones
- `pyproject.toml` lista `psycopg2-binary` y `alembic` (legacy) que el stack real NO usa (SQLite, sin Alembic). Decisión: mantener por ahora para no romper instalaciones; documentar en progress.md que la fuente de verdad es `CLAUDE.md` (SQLite/sin Alembic). Riesgo bajo: no se importan.
- Origen CORS hardcodeado a puertos de dev (5177/3000). Aceptable para prototipo de tesis; parametrizar por env queda como deuda.
