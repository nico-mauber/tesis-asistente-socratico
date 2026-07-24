# Asistente Socrático de Estudio — Bases de Datos 2

Chatbot de aprendizaje guiado por el método socrático. En lugar de dar respuestas,
el agente guía al alumno con preguntas hasta que llega al concepto por sí mismo.

El agente clasifica la intención de cada mensaje y enruta según corresponda:

- **Concepto / problema** → guía con preguntas socráticas.
- **Orientación / logística** → responde directo (fechas, bibliografía, etc.).
- **Válvula de escape** → si el alumno se traba o pide la respuesta tras varios
  intentos, la da con explicación y luego verifica comprensión.

## Decisión arquitectónica clave

El alumno solo puede acceder al material de los temas ya vistos. Ese límite **no
es prompting** — es un filtro a nivel de base de datos en Qdrant:

```python
Filter(must=[FieldCondition(key="topic_order", range=Range(lte=topic_order))])
```

El LLM nunca recibe material de temas futuros, así que no puede filtrarlo aunque
se lo pidan.

## Stack

| Capa | Tecnología |
|---|---|
| Backend | FastAPI + Python 3.11 |
| Agente | LangGraph + LangChain (routing por intención) |
| LLM | Groq — `llama-3.3-70b-versatile` (tutor) + `llama-3.1-8b-instant` (clasificador) |
| Embeddings | sentence-transformers `paraphrase-multilingual-MiniLM-L12-v2` (384 dims, local, CPU) |
| Vector DB | Qdrant (Docker) |
| Relacional | SQLite vía SQLAlchemy |
| Frontend | React 18 + Vite + TypeScript + Tailwind |

Groq es el único servicio externo, y tiene free tier sin tarjeta. Los embeddings
corren localmente en CPU.

## Requisitos

- Python 3.11+
- Node.js 18+
- Docker (solo para Qdrant)
- Una API key de Groq — gratis en [console.groq.com](https://console.groq.com)

## Puesta en marcha

### 1. Variables de entorno

Copiá `.env.example` a `.env` en la raíz del proyecto y completá las dos claves
obligatorias:

```bash
cp .env.example .env
```

| Variable | Obligatoria | Para qué |
|---|---|---|
| `GROQ_API_KEY` | sí | LLM (tutor y clasificador) |
| `JWT_SECRET` | sí | Firma de los tokens de sesión |
| `ADMIN_PASSWORD` | recomendada | Código de profesor para registrar cuentas con rol `professor` |
| `QDRANT_URL` | no | Default `http://localhost:6333` |
| `QDRANT_COLLECTION` | no | Default `bases_de_datos_2` |
| `DATABASE_URL` | no | Default SQLite en `socratic.db` |

### 2. Infraestructura

```bash
docker compose up -d      # levanta Qdrant en :6333
```

### 3. Backend

```bash
cd backend
python -m venv venv
venv\Scripts\activate                 # Windows — verás (venv) en el prompt
# source venv/bin/activate            # macOS / Linux
pip install -e .
uvicorn app.main:app --reload         # http://localhost:8000
```

La primera ejecución descarga el modelo de embeddings (~120 MB). Las tablas de
SQLite se crean solas al arrancar.

### 4. Frontend

```bash
cd frontend
npm install
npm run dev                           # http://localhost:5177
```

Vite proxea `/auth`, `/topics`, `/chat` y `/admin` a `localhost:8000`, así que
alcanza con abrir el frontend.

### 5. Cargar material

Sin material indexado el agente no tiene de dónde responder. Para cada tema:

```bash
cd backend
python scripts/ingest_pdfs.py --topic-order 1 --topic-name "Modelo Relacional" --pdf apunte.pdf
```

`--topic-order` es el número que define la progresión: un alumno en el tema 3 ve
material de los temas 1 a 3 y nada más. `--pdf` acepta varios archivos.

## Roles

| Rol | Acceso |
|---|---|
| `student` | Chat + su propio progreso |
| `professor` | Chat + Panel Profesor (gestión de temas e ingesta) |

El rol se asigna en el registro: quien ingresa el `professor_code` correcto (el
valor de `ADMIN_PASSWORD`) queda como `professor`. El backoffice se autoriza por
rol vía JWT, no con una contraseña aparte.

## Métricas de comprensión

En cada turno el clasificador estima un score de 0 a 3 sobre qué tan bien
entendió el alumno, y lo persiste en `understanding_log`. `GET /chat/progress`
agrega esos datos — media global, desglose por tema y línea de tiempo — que el
alumno ve en el modal "Mi progreso".

## Estructura

```
backend/app/
  config.py          # Settings desde .env (pydantic-settings)
  main.py            # FastAPI entry point, CORS, routers
  api/
    auth.py          # /auth/register (con professor_code), /login, /me — JWT
    topics.py        # GET /topics — temas activos
    chat.py          # POST /chat (SSE) · GET /chat/progress
    admin.py         # Backoffice profesor (require_professor)
  agent/
    state.py         # SocraticState — intent, covered_topics, stuck, wants_answer
    nodes.py         # retrieve, classify, respond_socratic, answer_oriented,
                     # propose_exercise, give_hint, reveal_answer, smalltalk
    graph.py         # LangGraph: retrieve → classify → routing por intención
    prompts.py       # BASE_RULES + CLASSIFY/SOCRATIC/ORIENTED/EXERCISE/HINT/REVEAL
  rag/
    retriever.py     # Búsqueda en Qdrant filtrada por topic_order ≤ N
    embeddings.py    # Embeddings locales (sentence-transformers)
    ingestion.py     # PDF → chunks → embed → Qdrant upsert
  db/
    models.py        # User(role), Topic, Session, Message, UnderstandingLog
    database.py      # Engine SQLite, get_db, create_tables

frontend/src/
  App.tsx            # Auth, shell, vista por rol
  api/client.ts      # Fetch wrapper + streaming SSE
  hooks/useChat.ts   # Estado del chat
  components/        # TopicSelector · ChatWindow · MessageBubble
                     # Backoffice · ProgressView
```

## Documentación

`docs/` contiene las notas de arquitectura, despliegue y diagramas del proyecto.
`sdd/` guarda las especificaciones por feature (spec → plan → tasks → progress).

## Contexto

Proyecto de tesis de grado. El dominio de aplicación es el curso de Bases de
Datos 2, pero la arquitectura es agnóstica de la materia: alcanza con indexar
otro corpus y redefinir los temas.
