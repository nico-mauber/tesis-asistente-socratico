# Asistente Socrático de Estudio — Bases de Datos 2

## Descripción

Chatbot socrático para aprendizaje guiado. El agente clasifica la intención de cada mensaje y enruta: guía con preguntas en conceptos/problemas, responde directo en orientación/logística, y tiene una válvula de escape (si el alumno se traba o pide la respuesta tras varios intentos, la da con explicación y verifica comprensión).

## Estructura

```
backend/app/
  config.py          # Settings desde .env (pydantic-settings)
  main.py            # FastAPI entry point, CORS, routers
  api/
    auth.py          # /auth/register (con professor_code), /login, /me — JWT; require_professor
    topics.py        # GET /topics — lista de temas activos
    chat.py          # POST /chat (SSE) · GET /chat/progress (métricas de comprensión)
    admin.py         # Backoffice profesor — autorizado por rol (require_professor)
  agent/
    state.py         # SocraticState (TypedDict) — intent, covered_topics, stuck, wants_answer
    nodes.py         # retrieve, classify, respond_socratic, answer_oriented,
                     # propose_exercise, give_hint, reveal_answer, smalltalk, should_route
    graph.py         # LangGraph: retrieve→classify→routing por intención
    prompts.py       # BASE_RULES + CLASSIFY/SOCRATIC/ORIENTED/EXERCISE/HINT/REVEAL
  rag/
    retriever.py     # Qdrant search filtrado por topic_order ≤ N
    embeddings.py    # Embeddings locales (sentence-transformers, 384 dims, gratis)
    ingestion.py     # PDF → chunks → embed local → Qdrant upsert · delete_topic_vectors
  db/
    models.py        # User(role), Topic, Session, Message, UnderstandingLog (SQLAlchemy)
    database.py      # Engine SQLite, get_db, create_tables (+ migración mínima de columnas)

backend/scripts/
  ingest_pdfs.py     # CLI para indexar PDFs en Qdrant

frontend/src/
  App.tsx            # Auth, shell, vista por rol (Panel Profesor solo si professor)
  api/client.ts      # Fetch wrapper + SSE streaming
  hooks/useChat.ts   # Estado del chat, consume SSE
  components/
    TopicSelector.tsx  # Chips de temas
    ChatWindow.tsx     # Chat UI con streaming
    MessageBubble.tsx  # Burbuja de mensaje individual
    Backoffice.tsx     # Panel profesor (usa el JWT del usuario)
    ProgressView.tsx   # Modal "Mi progreso" — métricas de comprensión
```

## Stack

- Backend: FastAPI + Python 3.11
- Agente: LangGraph + LangChain (routing por intención)
- LLM: Groq — `llama-3.3-70b-versatile` (tutor) + `llama-3.1-8b-instant` (clasificador). Gratis, sin tarjeta.
- Embeddings: locales con sentence-transformers (`paraphrase-multilingual-MiniLM-L12-v2`, 384 dims). Gratis, corre en CPU.
- Vector DB: Qdrant (Docker) — filtro `topic_order <= N`
- Relacional: SQLite (SQLAlchemy, sin Alembic; migración mínima de columnas en `create_tables`)
- Frontend: React 18 + Vite + TypeScript + Tailwind

## Roles y métricas

- **Roles de usuario** (`User.role`): `student` (solo chat) y `professor` (chat + Panel Profesor).
  Se asigna en el registro si se ingresa el `professor_code` correcto (= `ADMIN_PASSWORD` del `.env`).
  El backoffice se autoriza por rol vía JWT (`require_professor`), no por password aparte.
- **Métricas de aprendizaje**: cada turno el clasificador estima un score 0–3 que se persiste en
  `understanding_log`. `GET /chat/progress` agrega esos datos (media global, por tema, línea de tiempo);
  el alumno los ve en el modal "Mi progreso".

## Decisión arquitectónica clave

El filtro de temas NO es prompting — es un filtro a nivel DB en Qdrant:
```python
Filter(must=[FieldCondition(key="topic_order", range=Range(lte=topic_order))])
```
Esto hace imposible que el LLM acceda a material de temas futuros.

## Comandos frecuentes

```bash
# Infraestructura
docker compose up -d

# Backend — IMPORTANTE: activar el venv primero 
cd backend
venv\Scripts\activate          # Windows; verás (venv) en el prompt
uvicorn app.main:app --reload
# Alternativa sin activar: venv\Scripts\python -m uvicorn app.main:app --reload

# Frontend
cd frontend && npm run dev

# Ingestar PDF
cd backend && python scripts/ingest_pdfs.py --topic-order 1 --topic-name "Nombre" --pdf archivo.pdf
```

## Variables de entorno requeridas

En `.env` (raíz del proyecto). Las críticas:
- `GROQ_API_KEY` — LLM (Groq). Único servicio externo. Gratis en console.groq.com.
- `JWT_SECRET` — firma de tokens.
- `ADMIN_PASSWORD` — código de profesor para registrar cuentas con rol `professor`.

No se usan ya `ANTHROPIC_API_KEY`, `OPENAI_API_KEY` ni `POSTGRES_URL`. SQLite es por defecto (archivo `socratic.db`); embeddings locales no requieren API key.
