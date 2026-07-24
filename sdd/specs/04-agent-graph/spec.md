# Spec — Fase 04: Agent-Graph

## 1. Objetivo
Enrutar cada mensaje del alumno a su tratamiento pedagógico mediante un grafo LangGraph: recuperar contexto filtrado por tema, clasificar la intención y el nivel de comprensión, y responder con el modo correcto (socrático, orientación, ejercicio, pista, revelación o charla). Es el núcleo pedagógico de la tesis: el que decide **cuándo guiar con preguntas y cuándo dar la respuesta**.

## 2. Fuentes (trazabilidad)
- `CLAUDE.md` §Descripción (clasifica intención y enruta; válvula de escape), §Stack (Groq 70b tutor / 8b clasificador), §agent/* (state, nodes, graph, prompts).
- Código contrato: `backend/app/agent/state.py`, `graph.py`, `nodes.py`, `prompts.py`.
- Dependencia de Fase 03: `app/rag/retriever.py::get_relevant_chunks(query, topic_order)` (aplica el filtro `topic_order ≤ N`).
- `docs/docs_tesis/01 - Estandar de Codificacion y Documentacion.pdf`.

> Nota de alcance: esta fase define el grafo y sus nodos como función pura sobre `SocraticState`. La invocación por HTTP/SSE, la persistencia de `Message` y `UnderstandingLog`, y la construcción del estado inicial pertenecen a la Fase 05 (chat-sse). La recuperación de chunks pertenece a la Fase 03 (rag-ingestion); aquí se consume su firma.

## 3. Historias de usuario
- US-1: Como alumno, quiero que cuando pregunto un concepto me guíen con preguntas en vez de darme la definición, para razonar y aprender.
- US-2: Como alumno, quiero que cuando pido logística/orientación (objetivos, temario) me respondan directo, para no perder tiempo.
- US-3: Como alumno trabado, quiero recibir una pista más fuerte antes de la respuesta completa, para no frustrarme.
- US-4: Como alumno que pide explícitamente la respuesta tras trabarme, quiero que me la den con explicación y una verificación, para destrabarme sin quedar perdido (válvula de escape).
- US-5: Como alumno, quiero pedir un ejercicio calibrado a lo que ya vi, para practicar.
- US-6: Como sistema, quiero estimar un score de comprensión 0–3 por turno, para alimentar las métricas de aprendizaje (Fase 07).

## 4. Requisitos funcionales

- **RF-1** · El sistema DEBE definir `SocraticState` (TypedDict) con: `messages`, `topic_order`, `topic_name`, `covered_topics`, `retrieved_chunks`, `understanding_score` (0..3), `turn_count`, `intent`, `stuck`, `wants_answer`. · (US-1..6, state.py)

- **RF-2** · El sistema DEBE compilar un grafo con entrada `retrieve` → `classify` → aristas condicionales `should_route` hacia 6 nodos terminales (`respond_socratic`, `answer_oriented`, `propose_exercise`, `give_hint`, `reveal_answer`, `smalltalk`), cada uno → `END`. · (US-1..5, graph.py)

- **RF-3** · `node_retrieve` DEBE obtener chunks vía `get_relevant_chunks(query=<último mensaje del alumno>, topic_order=state["topic_order"])` y guardarlos en `retrieved_chunks`, SIN llamar a Qdrant directo. · (US-1, nodes.py, Constitución §2) · Regla: el filtro `topic_order ≤ N` vive en el retriever, no en el prompt.

- **RF-4** · `node_classify` DEBE usar el modelo **rápido** (`llm_fast_model`, 8b) con `CLASSIFY_SYSTEM` y devolver JSON `{intent, understanding, stuck, wants_answer}`. El parseo DEBE ser tolerante: extraer el primer `{...}`, validar `intent` contra el conjunto permitido (fallback `"concept"`), acotar `understanding` a 0..3 (fallback 1), y `stuck`/`wants_answer` a bool (fallback false). · (US-6, nodes.py `_parse_classification`) · `intent ∈ {orientation, out_of_scope, concept, problem, exercise_request, smalltalk}`.

- **RF-5** · `should_route` (routing determinista) DEBE mapear:
  - `orientation | out_of_scope` → `oriented`
  - `exercise_request` → `exercise`
  - `smalltalk` → `smalltalk`
  - `concept | problem` → **escalera de soporte**: `reveal` si `wants_answer and (stuck or score<=0)`; si no, `hint` si `stuck or (score==0 and turn_count>=3)`; si no, `socratic`.
  · (US-1,3,4, nodes.py `should_route`) · Reglas copiadas literal — no reinterpretar los umbrales.

- **RF-6** · Los nodos de respuesta DEBEN usar el modelo del **tutor** (`llm_model`, 70b) con su prompt especializado (`SOCRATIC/ORIENTED/EXERCISE/HINT/REVEAL_SYSTEM`), formateado con `topic_name`, `covered_topics` (los ya vistos) y `context` (chunks). Cada nodo DEBE anexar un `AIMessage` e incrementar `turn_count`. · (US-1..5, nodes.py) · `smalltalk` reutiliza `SOCRATIC_SYSTEM` (charla socrática suave).

- **RF-7** · El contexto pasado al tutor DEBE ser texto plano (pasajes unidos), **sin** índices `[i]` ni etiquetas de tema; si no hay chunks → "No hay información específica disponible sobre esta consulta." · (US-1, nodes.py `_build_context`)

- **RF-8** · Todos los prompts del tutor DEBEN respetar `BASE_RULES` (regla de oro): **nunca** mencionar PDF/material/documento/contexto/apuntes ni citar `[n]`; nunca hacer preguntas meta sobre el acto de aprender; español rioplatense, conciso; no inventar. · (US-1, prompts.py) · Copy de prompts tomado literal de `prompts.py`.

- **RF-9** · `node_reveal_answer` (válvula de escape) DEBE explicar la respuesta con el porqué y cerrar con **una** pregunta de verificación de comprensión. · (US-4, REVEAL_SYSTEM)

## 5. Requisitos de datos / API / agente
| Recurso | Tipo | Campos/params | Quién calcula |
|---|---|---|---|
| `socratic_graph` | grafo compilado LangGraph | in/out: `SocraticState` | backend |
| `node_retrieve` | nodo | usa `get_relevant_chunks(query, topic_order)` | retriever (Fase 03) aplica filtro |
| `node_classify` | nodo · groq-call (8b) | `messages` → `{intent, understanding, stuck, wants_answer}` | clasificador (LLM) |
| nodos de respuesta | nodo · groq-call (70b, streaming) | `SocraticState` → `+AIMessage` | tutor (LLM) |
| `should_route` | routing puro | lee `intent, stuck, wants_answer, understanding_score, turn_count` | backend (determinista) |

Sin acceso a SQLite en esta fase (la persistencia es Fase 05). Sin llamada directa a Qdrant (va por retriever).

## 6. Estados de UI / respuesta
Fase de backend/agente, sin UI. Forma de salida por nodo terminal: `SocraticState` con un `AIMessage` nuevo (el texto que la Fase 05 streamea por SSE).

| Situación | Comportamiento |
|---|---|
| Sin chunks recuperados | context = "No hay información específica disponible…"; el tutor responde sin inventar |
| JSON del clasificador inválido/ausente | fallback `{intent:"concept", understanding:1, stuck:false, wants_answer:false}` |
| Confirmación ("sí", "dale") dentro de un tema en curso | NO es smalltalk ni wants_answer → sigue como concept/problem, guía con la siguiente pregunta |

## 7. Criterios de aceptación
- **CA-1** · Given `intent="orientation"`, When corre `should_route`, Then devuelve `"oriented"` (respuesta directa, no interrogatorio).
- **CA-2** · Given `intent="concept"`, `wants_answer=false`, `stuck=false`, `score=1`, When `should_route`, Then `"socratic"`.
- **CA-3** · Given `intent="problem"`, `wants_answer=true`, `stuck=true`, When `should_route`, Then `"reveal"`.
- **CA-4** · Given `intent="concept"`, `stuck=false`, `score=0`, `turn_count=3`, When `should_route`, Then `"hint"`.
- **CA-5** · Given `wants_answer=true` pero `stuck=false` y `score=2`, When `should_route`, Then NO `"reveal"` (sigue `"socratic"`) — aceptar guía ≠ pedir la respuesta.
- **CA-6** · Given un JSON de clasificación malformado, When `_parse_classification`, Then devuelve el fallback sin excepción.
- **CA-7** · Given `understanding=7` en el JSON, When `_parse_classification`, Then se acota a `3`.
- **CA-8** · Given cualquier nodo terminal ejecutado, When retorna, Then `turn_count` incrementó en 1 y hay un `AIMessage` nuevo al final de `messages`.
- **CA-9** · Given chunks recuperados, When se arma el context, Then el texto NO contiene `[0]`/`[1]` ni la etiqueta "Tema:".
- **CA-10** · Given `build_graph()`, When se compila, Then el grafo tiene entrada `retrieve`, arista `retrieve→classify`, y las 6 ramas de `should_route` mapean a los 6 nodos terminales.

## 8. Fuera de alcance
- Endpoint `POST /chat`, streaming SSE, y construcción del estado inicial desde la sesión (Fase 05).
- Persistencia de `Message` y de `UnderstandingLog` con el score (Fases 05/07).
- Recuperación/embeddings/filtro en Qdrant — su implementación (Fase 03); aquí solo se consume la firma.
- Agregación de métricas `GET /chat/progress` (Fase 07).

## 9. Ambigüedades
- (Resuelta) `smalltalk` reutiliza `SOCRATIC_SYSTEM` en vez de un prompt propio. Justificación: charla breve con tratamiento socrático suave; evita un prompt extra (nodes.py `node_smalltalk`).
- (Resuelta) Streaming del tutor: `_get_llm(streaming=True)` se configura pero el nodo hace `invoke` (no `stream`); el streaming real al cliente lo maneja la Fase 05. Justificación: separación de capas — el grafo produce estado, la API decide el transporte.
- Sin ambigüedades abiertas → gate desbloqueado.
