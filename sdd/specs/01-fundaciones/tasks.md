# Tasks — Fase 01: Fundaciones

> Retro-spec: el código ya existe; las tareas verifican y formalizan que cumple el spec. Marcar [x] tras verificar cada `Done:`.

## Orden de ejecución

### Grupo A — Config
- [ ] T-A1 · Verificar `Settings` con obligatorias (`groq_api_key`, `jwt_secret`) y defaults (modelos Groq, SQLite, Qdrant, JWT) · `config.py` · cubre RF-1 · Done: import de `app.config` OK con `.env` presente; `settings.llm_fast_model == "llama-3.1-8b-instant"`.
- [ ] T-A2 · Verificar prioridad `.env` > variables del sistema (`settings_customise_sources`) · `config.py` · cubre RF-1 · Done: un valor en `.env` gana sobre el mismo en env del sistema.

### Grupo B — Datos (engine + modelos + migración)
- [ ] T-B1 · Verificar engine SQLite con `check_same_thread=False`, `SessionLocal`, `Base`, `get_db` · `db/database.py` · cubre RF-2 · Done: `get_db()` cede y cierra una sesión.
- [ ] T-B2 [P] · Verificar los 6 modelos y sus columnas/constraints (unique en `email`, `topic_order`, `vector_key`; `role` default `student`; `score` 0..3) · `db/models.py` · cubre RF-3 · Done: `create_all` genera las 6 tablas con esas columnas.
- [ ] T-B3 · Verificar `create_tables()` + `_ensure_columns()` (migración `users.role`, idempotente) · `db/database.py` · cubre RF-4 · Done: sobre BD sin `role`, agrega la columna; segunda corrida no falla.

### Grupo C — App FastAPI
- [ ] T-C1 · Verificar `FastAPI(lifespan)` que llama `create_tables()`, título y versión · `main.py` · cubre RF-5 · Done: al arrancar se crean las tablas.
- [ ] T-C2 [P] · Verificar CORS a `localhost:5177`/`3000` con credenciales/métodos/headers · `main.py` · cubre RF-6 · Done: preflight OPTIONS responde con headers CORS.
- [ ] T-C3 [P] · Verificar montaje de routers `/auth`, `/topics`, `/chat`, `/admin` · `main.py` · cubre RF-7 · Done: las rutas aparecen en el esquema OpenAPI.
- [ ] T-C4 [P] · Verificar `GET /health` → `{"status":"ok"}` · `main.py` · cubre RF-8 · Done: `200` con ese cuerpo.

### Grupo D — Integración
- [ ] T-D1 · Arranque end-to-end: `uvicorn app.main:app` levanta con `.env` válido y `GET /health` responde · cubre RF-5..8 · Done: log `[DB] Usando base de datos: …` + `200` en `/health`.

### Grupo E — Errores
- [ ] T-E1 · Sin `groq_api_key`/`jwt_secret` → falla al importar config (no arranca con secretos vacíos) · cubre RF-1 · Done: `ValidationError`.

### Grupo F — Verificación de fase
- [ ] T-F1 · `python -m compileall app` sin errores + `uvicorn app.main:app` arranca
- [ ] T-F2 · `pytest -q` en verde (tests de config/DB/health si se agregan; si no, N/A justificado)
- [ ] T-F3 · frontend: N/A (fase de backend)
- [ ] T-F4 · Recorrer CA-1..CA-7 y marcar ✅

## Matriz de cobertura (CA → tareas)
| CA | Tareas |
|---|---|
| CA-1 | T-A1 |
| CA-2 | T-E1 |
| CA-3 | T-B1, T-B2, T-C1, T-D1, T-C4 |
| CA-4 | T-B3 |
| CA-5 | T-C2 |
| CA-6 | T-C3, T-C4 |
| CA-7 | T-F1 |

## Dependencias externas
- `.env` en la raíz con `GROQ_API_KEY`, `JWT_SECRET`, `ADMIN_PASSWORD`.
- Python 3.11 + venv con `pip install -e .` (backend).
- Qdrant NO es necesario para esta fase (no se consulta), pero sí para fases 03+.
