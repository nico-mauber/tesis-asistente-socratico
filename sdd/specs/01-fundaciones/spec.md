# Spec — Fase 01: Fundaciones

## 1. Objetivo
Dejar el backend arrancable con su esqueleto: configuración desde `.env`, engine SQLite + modelos SQLAlchemy + creación/migración mínima de tablas, y app FastAPI con CORS, lifespan y routers montados — sin lógica de negocio (auth, RAG, agente, chat viven en fases 02–08). Al terminar, `uvicorn app.main:app` levanta, `/health` responde `{"status":"ok"}` y las tablas existen.

## 2. Fuentes (trazabilidad)
- `CLAUDE.md` §Estructura (`config.py`, `main.py`, `db/models.py`, `db/database.py`), §Stack, §Variables de entorno, §Decisión arquitectónica clave.
- `docs/BUILD.md` §1 (env), §3 (arranque backend, creación automática de tablas).
- Código contrato: `backend/app/config.py`, `backend/app/main.py`, `backend/app/db/database.py`, `backend/app/db/models.py`.
- `docs/docs_tesis/01 - Estandar de Codificacion y Documentacion.pdf`.

> Nota de alcance: esta fase construye el ANDAMIAJE de datos y app. La lógica de auth/roles (fase 02), RAG (03), agente (04), chat SSE (05), topics (06), métricas (07) y backoffice (08) se dan por montadas solo como routers importados; su comportamiento pertenece a esas fases.

## 3. Historias de usuario
- US-1: Como desarrollador, quiero cargar configuración tipada desde `.env` con defaults seguros, para arrancar sin hardcodear secretos.
- US-2: Como desarrollador, quiero que las tablas se creen solas al iniciar (incluida una migración mínima de columnas), para no correr SQL manual ni Alembic.
- US-3: Como desarrollador, quiero una app FastAPI con CORS al frontend y routers montados, para servir la API al cliente Vite.
- US-4: Como operador, quiero un endpoint `/health`, para verificar que el servicio está vivo.

## 4. Requisitos funcionales

- **RF-1** · El sistema DEBE exponer `settings` (pydantic-settings) leído de `.env` en la raíz del proyecto, con **prioridad de `.env` sobre variables del sistema**. Obligatorias: `groq_api_key`, `jwt_secret`. Con default: `llm_model=llama-3.3-70b-versatile`, `llm_fast_model=llama-3.1-8b-instant`, `database_url` (SQLite `socratic.db`), `qdrant_url=http://localhost:6333`, `qdrant_collection=bases_de_datos_2`, `jwt_algorithm=HS256`, `jwt_expire_minutes=10080`, `admin_password`. · (US-1, CLAUDE.md §Variables, config.py) · Regla: NINGUNA clave en el bundle ni commiteada.

- **RF-2** · El sistema DEBE crear un engine SQLAlchemy sobre `database_url`; si es SQLite, con `check_same_thread=False`. DEBE proveer `SessionLocal`, `Base` (DeclarativeBase) y un `get_db()` que abre/cierra sesión por request. · (US-2, CLAUDE.md §Stack, database.py)

- **RF-3** · El sistema DEBE definir los modelos: `User(id, email unique, hashed_password, name, role default 'student', created_at)`, `Topic(id, name, description, topic_order unique, is_active)`, `Session(id, user_id FK, current_topic_order, created_at, updated_at)`, `Message(id, session_id FK, role, content, created_at)`, `Document(id, vector_key unique, topic_id FK, topic_order, filename, chunk_count, created_at)`, `UnderstandingLog(id, session_id FK, user_id FK, topic_order, score 0..3, intent, created_at)`. · (US-2, models.py) · Regla: `role ∈ {student, professor}`; `score ∈ 0..3`; `vector_key` replicado en el payload Qdrant para borrar vectores exactos.

- **RF-4** · El sistema DEBE crear las tablas al iniciar (`create_all`) y aplicar una **migración mínima sin Alembic** que agregue columnas nuevas a tablas existentes (caso definido: `users.role` con default `'student'`). · (US-2, database.py `_ensure_columns`)

- **RF-5** · El sistema DEBE instanciar `FastAPI` con `lifespan` que llama `create_tables()` al arrancar, título "Asistente Socrático — Bases de Datos 2" y versión. · (US-3, main.py)

- **RF-6** · El sistema DEBE aplicar CORS permitiendo el origen del frontend Vite (`http://localhost:5177`, `http://localhost:3000`), con credenciales, todos los métodos y headers. · (US-3, main.py)

- **RF-7** · El sistema DEBE montar los routers con sus prefijos: `auth`→`/auth`, `topics`→`/topics`, `chat`→`/chat`, `admin`→`/admin`. (El comportamiento de cada uno pertenece a su fase.) · (US-3, main.py)

- **RF-8** · El sistema DEBE exponer `GET /health` → `{"status":"ok"}`. · (US-4, main.py)

## 5. Requisitos de datos / API / agente
| Recurso | Tipo | Campos/params | Quién calcula |
|---|---|---|---|
| `settings` | config (pydantic-settings) | ver RF-1 | backend (lee `.env`) |
| Tablas users/topics/sessions/messages/documents/understanding_log | create_all + migración | ver RF-3 | backend (al arrancar) |
| `GET /health` | endpoint público | — | backend |
| routers auth/topics/chat/admin | montaje | prefijos RF-7 | backend |

Ninguna consulta a Qdrant ni llamada a Groq en esta fase (solo config las declara).

## 6. Estados de UI / respuesta
| Endpoint | loading | vacío | error | streaming | éxito |
|---|---|---|---|---|---|
| Arranque (`lifespan`/`create_tables`) | — | — | excepción al importar → uvicorn no levanta | — | tablas creadas + migración aplicada |
| `GET /health` | — | — | — | — | `200 {"status":"ok"}` |

Sin UI en esta fase (es andamiaje de backend). Log al arrancar: `[DB] Usando base de datos: <url>`.

## 7. Criterios de aceptación
- **CA-1** · Given `.env` con `GROQ_API_KEY` y `JWT_SECRET`, When importo `app.config`, Then `settings` carga sin error y `settings.llm_model == "llama-3.3-70b-versatile"`.
- **CA-2** · Given falta `GROQ_API_KEY` o `JWT_SECRET`, When importo `app.config`, Then falla con error de validación (no arranca con secretos vacíos).
- **CA-3** · Given un `socratic.db` inexistente, When arranco el backend, Then se crean las 6 tablas y `GET /health` responde `200 {"status":"ok"}`.
- **CA-4** · Given una BD vieja con `users` sin columna `role`, When arranco, Then `_ensure_columns` agrega `role` con default `'student'` sin borrar datos.
- **CA-5** · Given el frontend en `http://localhost:5177`, When hace una request con credenciales, Then CORS la permite (header `Access-Control-Allow-Origin`).
- **CA-6** · Given el backend levantado, When inspecciono las rutas, Then existen los prefijos `/auth`, `/topics`, `/chat`, `/admin` y `/health`.
- **CA-7** · Given `python -m compileall app`, When corre, Then no hay errores de compilación.

## 8. Fuera de alcance
- Lógica de auth/JWT/roles y `require_professor` (Fase 02).
- Embeddings, ingesta y retriever Qdrant (Fase 03).
- Grafo LangGraph, nodos, prompts (Fase 04).
- Endpoints de chat SSE, topics, progress, admin — su comportamiento (Fases 05–08). Aquí solo se montan.
- Cualquier UI del frontend.

## 9. Ambigüedades
- (Resuelta) BD relacional: SQLite, no PostgreSQL. Justificación: `CLAUDE.md` + memoria del proyecto (postgres fallaba por conflicto de puerto en Windows); `pyproject.toml` lista `psycopg2`/`alembic` como dependencias legacy no usadas — la fuente canónica es `CLAUDE.md`/`BUILD.md`.
- (Resuelta) Migraciones: sin Alembic; migración mínima de columnas en `create_tables`. Justificación: prototipo de tesis, RF-4.
- Sin ambigüedades abiertas → gate desbloqueado.
