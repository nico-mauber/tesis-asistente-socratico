# Paso 3 — TASKS

> Objetivo: descomponer el plan en tareas atómicas, ordenadas y verificables. Cada tarea es un commit pequeño con criterio de "hecho" objetivo.

## Entrada
- `sdd/specs/NN-<fase>/plan.md` (gate del Paso 2 pasado).
- `sdd/specs/NN-<fase>/spec.md` (para trazar CA).
- `docs/docs_tesis/04 - Control de Versiones - Sistema y Metodologia.pdf` (política de commits/ramas).

## Salida
Archivo `sdd/specs/NN-<fase>/tasks.md`:

```markdown
# Tasks — Fase NN: <nombre>

## Orden de ejecución
Grupos en secuencia (un grupo depende del anterior). Dentro de un grupo, tareas paralelizables marcadas [P].

### Grupo A — Andamiaje (modelos, esquemas, config)
- [ ] T-A1 · <acción concreta> · archivo(s) · cubre RF-x · Done: <verificación>
- [ ] T-A2 [P] · …

### Grupo B — Backend (servicios rag/db, nodos del agente, endpoints)
- [ ] T-B1 · …

### Grupo C — Frontend (api-client, hooks, componentes)
- [ ] T-C1 · …

### Grupo D — Integración y flujos compuestos
- [ ] T-D1 · …

### Grupo E — Errores, estados vacíos, streaming
- [ ] T-E1 · …

### Grupo F — Verificación de fase
- [ ] T-F1 · backend: `python -m compileall app` sin errores + `uvicorn app.main:app` arranca
- [ ] T-F2 · `pytest -q` en verde (tests de la fase, estilo estándar 02)
- [ ] T-F3 · frontend: `npm run build` en verde (tsc + vite build)
- [ ] T-F4 · Recorrer cada CA del spec manualmente/e2e y marcar ✅

## Matriz de cobertura
Tabla: CA del spec → tareas que lo satisfacen. Toda CA debe tener ≥1 tarea.

## Dependencias externas
Precondiciones fuera de la fase (ej: Qdrant levantado `docker compose up -d`; `.env` con `GROQ_API_KEY`/`JWT_SECRET`/`ADMIN_PASSWORD`; modelo de embeddings descargado; temas con documentos ingestados antes de probar el chat).
```

## Reglas de granularidad
1. **Atómica**: una tarea = un cambio coherente y testeable en aislamiento. Si necesita "y" para describirse, probablemente son dos.
2. **Verificable**: cada tarea tiene un `Done:` observable (compila, endpoint devuelve X, render Y aparece, CA-n pasa).
3. **Ordenada por dependencia**: modelos/esquemas antes que servicios; servicios/nodos antes que endpoints; endpoints antes que UI; UI antes que flujos; flujos antes que pulido de errores/streaming.
4. **Trazable**: cada tarea cita el/los RF que ayuda a cumplir; el grupo F traza los CA.
5. **[P] solo si independiente**: sin estado compartido ni dependencia de orden.

## Reglas de contenido
- Ninguna tarea introduce endpoints/tablas/consultas fuera del spec (heredado del gate del Paso 2), ni mueve el filtro `topic_order` fuera de la capa DB.
- El grupo F es obligatorio y cierra la fase con los gates técnicos de la Constitución + verificación de CA.
- Si una tarea revela un hueco en el plan → no improvisar: anotar y, si es de alcance, volver al Paso 1/2.
- Commits según el estándar de control de versiones (`docs/docs_tesis/04`).

## Gate de salida
- [ ] Matriz CA→tareas completa (0 CA sin cubrir).
- [ ] Toda tarea tiene `Done:` objetivo.
- [ ] Orden respeta dependencias (andamiaje → backend → frontend → flujos → pulido → verificación).
- [ ] Grupo F presente con los 4 checks (compile+arranque, pytest, build frontend, CA).
- [ ] Dependencias externas listadas y agendadas antes de las tareas que las necesitan.

Al pasar el gate → avanzar a `04-implement.md`.
