# Tasks — Fase NN: <nombre>

> Plantilla. Reglas: `sdd/03-tasks.md`.

## Orden de ejecución

### Grupo A — Andamiaje (modelos, esquemas, config)
- [ ] T-A1 · <acción> · <archivo> · cubre RF-x · Done: <verificación>

### Grupo B — Backend (rag/db, nodos, endpoints)
- [ ] T-B1 ·

### Grupo C — Frontend (api-client, hooks, componentes)
- [ ] T-C1 ·

### Grupo D — Integración y flujos compuestos
- [ ] T-D1 ·

### Grupo E — Errores, estados vacíos, streaming
- [ ] T-E1 ·

### Grupo F — Verificación de fase
- [ ] T-F1 · backend: `python -m compileall app` + `uvicorn app.main:app` arranca
- [ ] T-F2 · `pytest -q` en verde (o N/A)
- [ ] T-F3 · frontend: `npm run build` en verde
- [ ] T-F4 · Recorrer cada CA del spec y marcar ✅

## Matriz de cobertura (CA → tareas)
| CA | Tareas |
|---|---|

## Dependencias externas
