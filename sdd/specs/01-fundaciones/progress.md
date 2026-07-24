# Progress — Fase 01: Fundaciones

> Retro-spec del andamiaje existente. Completar al ejecutar la verificación.

## Estado de tareas
- [x] T-A1, T-A2 (config: obligatorias + defaults + prioridad `.env`)
- [x] T-B1, T-B2, T-B3 (engine, 6 modelos, migración idempotente)
- [x] T-C1, T-C2, T-C3, T-C4 (app, CORS, routers, `/health`)
- [x] T-D1 (arranque end-to-end)
- [x] T-E1 (secretos requeridos)
- [x] T-F1 · [ ] T-F2 (sin tests aún → N/A) · T-F3 N/A · [x] T-F4

## Estado de CA (gate de aceptación)
Verificado 2026-07-11 con `venv/Scripts/python.exe` + `TestClient` (dispara `lifespan`→`create_tables`).

| CA | Estado | Evidencia |
|---|---|---|
| CA-1 | ✅ | import `app.config` OK; `llm_model=llama-3.3-70b-versatile`, `llm_fast_model=llama-3.1-8b-instant`, db=`socratic.db` |
| CA-2 | ✅ | `Settings.model_fields` requeridos = `{groq_api_key, jwt_secret}` (sin default → no arranca con secretos vacíos) |
| CA-3 | ✅ | boot vía TestClient crea 6 tablas `[documents, messages, sessions, topics, understanding_log, users]`; `GET /health` → `200 {"status":"ok"}` |
| CA-4 | ✅ | `_ensure_columns()` corrido 2× sin error; `users.role` presente |
| CA-5 | ✅ | preflight OPTIONS con Origin `localhost:5177` → `200`, `access-control-allow-origin: http://localhost:5177` |
| CA-6 | ✅ | prefijos OpenAPI = `/admin, /auth, /chat, /health, /topics` |
| CA-7 | ✅ | `python -m compileall app` → `COMPILEALL_OK` |

## Gates técnicos
- backend compileall + arranque uvicorn: ✅ (compileall limpio; app importa y sirve `/health` vía TestClient)
- pytest -q: N/A — la fase no agrega tests todavía (ver Deuda). Verificación hecha con scripts ad-hoc.
- frontend npm run build: N/A (fase de backend)

## Desviaciones respecto a CLAUDE.md / código / plan
- `pyproject.toml` incluye `psycopg2-binary`, `alembic` y `openai` como dependencias legacy no usadas. La fuente de verdad (`CLAUDE.md`/`BUILD.md`) fija SQLite (sin Alembic) y embeddings locales + Groq. No se importan en runtime → sin impacto funcional; deuda de limpieza.

## Deuda / TODO
- Limpiar dependencias legacy de `pyproject.toml` (psycopg2/alembic/openai) o documentarlas explícitamente como opcionales.
- Parametrizar orígenes CORS por variable de entorno (hoy hardcodeados a puertos de dev).
- Agregar tests de la fase: carga de `settings`, creación de tablas, idempotencia de `_ensure_columns`, `GET /health`.
