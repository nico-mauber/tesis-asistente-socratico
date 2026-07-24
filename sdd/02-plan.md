# Paso 2 — PLAN

> Objetivo: decidir el CÓMO técnico del spec. Arquitectura de código de la fase por capas: módulos backend (api/agent/rag/db), componentes/hooks frontend, contratos de datos. Aún no se escribe código de producción.

## Entrada
- `sdd/specs/NN-<fase>/spec.md` (con gate del Paso 1 pasado).
- `CLAUDE.md` §Estructura (mapa de módulos y capas) y §Decisión arquitectónica clave.
- El código existente del módulo y de sus dependencias (firmas a consumir/extender).
- `docs/docs_tesis/01 - Estandar de Codificacion y Documentacion.pdf` (estilo obligatorio).

## Salida
Archivo `sdd/specs/NN-<fase>/plan.md`:

```markdown
# Plan — Fase NN: <nombre>

## 1. Enfoque
Resumen de 3-5 líneas de la estrategia técnica.

## 2. Archivos (crear/editar)
Tabla: ruta | capa (api/agent/rag/db/config · component/hook/api-client) | responsabilidad | RF que cubre.
Rutas ALINEADAS con la estructura de CLAUDE.md §Estructura. Marcar [editar] vs [crear].

## 3. Estado
- Backend: forma del estado del agente que la fase toca (SocraticState — intent, covered_topics, stuck, wants_answer, score). Nuevos campos con justificación.
- Frontend: estado de React / hooks (useChat u otros). Reglas de streaming SSE, dedup, reintentos.
Reutilizar el estado existente — no crear stores paralelos.

## 4. Backend: endpoints / servicios / nodos
Por endpoint: método + ruta + auth (público / JWT / require_professor) + request/response.
Por servicio (rag/db): función, firma EXACTA (params, retorno), y si toca Qdrant o SQLite.
Por nodo del grafo: nombre, entrada de SocraticState, salida, y a qué se enruta (should_route).
Marcar qué operaciones aplican el filtro `topic_order ≤ N`.

## 5. Componentes / UI
Por componente: props, estados que renderiza (loading/vacío/error/streaming/éxito), clases Tailwind clave.
Reusar componentes existentes (ChatWindow, MessageBubble, TopicSelector, ProgressView, Backoffice). No reinventarlos.

## 6. Rutas / navegación
Endpoints nuevos del backend + su router. Vistas del frontend por rol (student vs professor).
Guards de autorización (público / JWT / require_professor).

## 7. Flujos compuestos
Diagrama de pasos para flujos multi-capa (ej. chat = POST /chat → retrieve(topic_order≤N) → classify(score) → nodo → SSE stream → persist Message + UnderstandingLog).
Copiar el orden real del grafo (agent/graph.py) cuando aplique.

## 8. Contratos de datos
Modelos SQLAlchemy (columnas + tipos), esquemas Pydantic de request/response, y tipos TS del frontend nuevos/tocados. Alinear nombres backend↔frontend.

## 9. Manejo de errores y streaming
Mapeo de errores (401/403 JWT, 404 tema, error de Groq/rate-limit, fallo de Qdrant) a copy del spec.
Comportamiento del SSE ante corte de conexión o error a mitad de stream.

## 10. Riesgos / decisiones
Trade-offs tomados. Desviaciones respecto a CLAUDE.md o al código existente (si las hay) con justificación → también van a progress.md.
```

## Reglas
1. **No inventar contrato**: todo endpoint, columna o consulta debe existir en el código o crearse explícitamente en esta fase. Si el plan necesita algo no previsto en el spec → parar, volver al Paso 1, marcar `[NEEDS CLARIFICATION]`.
2. **Respetar capas**: frontend → `api/client.ts` (fetch/SSE) → endpoint FastAPI → `agent`/`rag`/`db`. Componentes nunca hacen `fetch` directo; nodos del agente nunca llaman a Qdrant directo (pasan por `retriever`).
3. **Reusar antes de crear**: modelos, nodos, componentes y servicios ya definidos se reutilizan y extienden; solo se crea lo nuevo que la fase requiera.
4. **Filtro y métrica = backend**: el plan nunca mueve el filtro `topic_order` al prompt ni deja que el cliente escriba el score de comprensión.
5. **Un solo LLM**: cualquier llamada a modelo va a Groq (70b tutor / 8b clasificador). Embeddings locales.

## Gate de salida
- [ ] Cada RF del spec tiene ≥1 archivo en §2 que lo cubre (matriz RF→archivo completa).
- [ ] Cada endpoint/servicio/nodo coincide en firma con el contrato existente (o queda declarado como nuevo).
- [ ] El estado reusa SocraticState / hooks existentes; no duplica.
- [ ] Flujos compuestos replican el orden real del grafo.
- [ ] Cero endpoints/tablas/consultas fuera del spec. Filtro `topic_order` intacto en la capa DB.
- [ ] Cumple Constitución (stack, capas, un-solo-LLM, español, JWT por rol).

Al pasar el gate → avanzar a `03-tasks.md`.
