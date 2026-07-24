# SDD — Spec-Driven Development para el Asistente Socrático (Tesis)

Pipeline de 4 pasos para desarrollar/evolucionar el chatbot socrático por fases. **Insumo único de verdad: `CLAUDE.md` (arquitectura) + `docs/docs_tesis/` (estándares de tesis) + el código existente como contrato.** Este directorio NO contiene código: contiene el proceso.

## Los 4 pasos

```
insumos ──► 1. SPECIFY ──► 2. PLAN ──► 3. TASKS ──► 4. IMPLEMENT
             spec.md        plan.md      tasks.md     código + progress.md
           (qué y por qué)  (cómo)       (en qué orden) (hecho y verificado)
```

| Paso | Instrucciones | Produce | Gate de salida |
|---|---|---|---|
| 1. Specify | `01-specify.md` | `sdd/specs/NN-<fase>/spec.md` | Requisitos trazables a insumos; 0 ambigüedades abiertas |
| 2. Plan | `02-plan.md` | `sdd/specs/NN-<fase>/plan.md` | Respeta Constitución y capas; no inventa endpoints/tablas |
| 3. Tasks | `03-tasks.md` | `sdd/specs/NN-<fase>/tasks.md` | Tareas atómicas, ordenadas, verificables |
| 4. Implement | `04-implement.md` | código + `sdd/specs/NN-<fase>/progress.md` | Criterios de aceptación ✅ + gates técnicos verdes |

## Insumos (fuente de verdad)

- `CLAUDE.md` (raíz) — arquitectura, stack, roles/métricas, decisión arquitectónica clave, comandos, env. **Fuente canónica** ante cualquier duda de diseño.
- `docs/docs_tesis/` — estándares de la tesis, obligatorios en cada gate:
  - `01 - Estandar de Codificacion y Documentacion.pdf`
  - `02 - Tipo y Estilo de Testing.pdf`
  - `03 - Plan de Calidad.pdf`
  - `04 - Control de Versiones - Sistema y Metodologia.pdf`
- `docs/BUILD.md` — instalación, env, flujo de uso, y la verificación del filtro por tema.
- Código existente (`backend/app/`, `frontend/src/`) — contrato: firmas de endpoints, modelos SQLAlchemy, estado del agente y componentes ya construidos se **reutilizan**, no se duplican.

## Fases (una pasada completa de los 4 pasos por fase)

Descomposición alineada con los módulos reales del código (`CLAUDE.md` §Estructura):

| # | Fase | Insumos principales |
|---|---|---|
| 01 | fundaciones | `config.py`, `main.py`, `db/database.py`, `db/models.py`, CORS, arranque |
| 02 | auth-roles | `api/auth.py` (register + `professor_code`, login, me, `require_professor`), JWT |
| 03 | rag-ingestion | `rag/embeddings.py`, `rag/ingestion.py`, `rag/retriever.py`, Qdrant (Docker) |
| 04 | agent-graph | `agent/state.py`, `nodes.py`, `graph.py`, `prompts.py` — routing por intención |
| 05 | chat-sse | `api/chat.py` (SSE), `hooks/useChat.ts`, `ChatWindow.tsx`, `MessageBubble.tsx` |
| 06 | topics | `api/topics.py`, `TopicSelector.tsx` |
| 07 | metrics-progress | `understanding_log`, `GET /chat/progress`, `ProgressView.tsx` |
| 08 | backoffice | `api/admin.py`, `Backoffice.tsx` (gestión de temas + ingesta en vivo) |

Insumos transversales a TODAS las fases: `CLAUDE.md`, los 4 estándares de `docs/docs_tesis/`, y el design de UI en español (es-UY) con Tailwind.

## Constitución (innegociable — se valida en cada gate)

1. **La fuente de verdad manda.** Ante conflicto código-vs-`CLAUDE.md`, gana `CLAUDE.md` (o el estándar de tesis aplicable). Ante vacío, se marca `[NEEDS CLARIFICATION]` en el spec — **nunca se inventa** un endpoint, columna, RPC ni regla.
2. **El filtro de temas es a nivel DB, no prompting.** El acceso al material se restringe con `Filter(must=[FieldCondition(key="topic_order", range=Range(lte=N))])` en Qdrant (`rag/retriever.py`). Ninguna fase puede degradar esto a una instrucción de prompt. Es la invariante central de la tesis.
3. **Separación de capas del agente.** El grafo LangGraph enruta por intención: `retrieve → classify → (respond_socratic | answer_oriented | propose_exercise | give_hint | reveal_answer | smalltalk)`. Los nodos no llaman a Qdrant directo: pasan por `retriever`. La métrica de comprensión (score 0–3) la estima el clasificador y se persiste en `understanding_log`; el cliente nunca la fabrica.
4. **Un solo servicio externo: Groq.** Prohibido introducir Anthropic, OpenAI, Gemini u otro LLM/embeddings de pago. Embeddings locales (sentence-transformers, 384 dims). Prohibido: claves en el bundle o commiteadas (`.env` fuera de git); PostgreSQL (la BD relacional es SQLite).
5. **Stack fijo.** Backend: FastAPI + Python 3.11 + LangGraph + LangChain + Groq (`llama-3.3-70b-versatile` tutor, `llama-3.1-8b-instant` clasificador) + Qdrant + SQLite (SQLAlchemy, **sin Alembic**; migración mínima de columnas en `create_tables`). Frontend: React 18 + Vite + TypeScript + Tailwind. El streaming del chat es **SSE**.
6. **UI en español (es-UY).** Autorización por rol vía JWT (`require_professor`), no por password aparte. Textos de UI copiados de los componentes/prompts existentes, no reinventados.
7. **Cada fase termina en verde con los gates técnicos** (ver §Gates técnicos abajo).
8. **Respetar los 4 estándares de tesis** (codificación/documentación, testing, plan de calidad, control de versiones) en todo código y commit.

## Gates técnicos (Constitución §7)

Backend:
- `python -m compileall app` sin errores (o import limpio de `app.main`).
- `pytest -q` en verde cuando la fase agregue/toque tests (estilo del estándar `02 - Tipo y Estilo de Testing`).
- El backend arranca: `uvicorn app.main:app` sin excepción al importar el router de la fase.

Frontend:
- `npm run build` en verde (ejecuta `tsc && vite build` — cubre chequeo de tipos + build).

> No hay linter/mypy/eslint configurados en el repo. Si una fase los agrega, actualizar esta lista y el estándar de codificación.

## Regla de flujo

- No se avanza de paso sin pasar el gate del paso anterior.
- Un cambio de alcance a mitad de fase → volver al Paso 1 de esa fase (actualizar spec), no parchar en caliente.
- `progress.md` de cada fase registra desviaciones y decisiones para las fases siguientes.
- Sobre proyecto ya construido: una fase puede ser **retro-spec** (formalizar lo existente y verificar que cumple la Constitución) o **evolución** (nueva capacidad). En ambos casos se pasa por los 4 pasos.
