# Paso 4 — IMPLEMENT

> Objetivo: ejecutar tasks.md hasta que todos los criterios de aceptación del spec pasen y los gates técnicos estén en verde. Único paso que escribe código de producción.

## Entrada
- `sdd/specs/NN-<fase>/tasks.md` (gate del Paso 3 pasado).
- spec.md y plan.md de la fase (referencia constante).
- `CLAUDE.md` y el código existente (fuente de reglas y contratos; consultar ante cualquier duda).
- `docs/docs_tesis/` (codificación, testing, calidad, versiones).

## Salida
- Código de producción en `backend/app/` y/o `frontend/src/` según el plan.
- `sdd/specs/NN-<fase>/progress.md` (bitácora de la fase).

```markdown
# Progress — Fase NN: <nombre>

## Estado de tareas
Copia del checklist de tasks.md con [x] los completados.

## Estado de CA (gate de aceptación)
Tabla: CA-n | ✅/❌ | evidencia (cómo se verificó).

## Gates técnicos
- backend compileall + arranque uvicorn: ✅/❌
- pytest -q: ✅/❌ (o N/A si la fase no agrega tests)
- frontend npm run build: ✅/❌

## Desviaciones respecto a CLAUDE.md / código / plan
Qué cambió, por qué, e impacto en fases siguientes. (Estas notas alimentan el spec de fases futuras.)

## Deuda / TODO
Pendientes conscientes (ej. cubrir con tests el nodo reveal_answer; endurecer rate-limit de Groq).
```

## Protocolo de ejecución
1. Ejecutar tareas en el orden de tasks.md; marcar cada una al terminar con su `Done:` verificado.
2. **Fidelidad al plan**: implementar lo que dice plan.md. Si el plan estaba mal → corregir el plan primero (breve), no divergir en silencio.
3. **Consultar la fuente para reglas exactas**: filtro `topic_order ≤ N`, modelos Groq (70b/8b), umbrales de score/`stuck`/`wants_answer`, `professor_code = ADMIN_PASSWORD`, copy de prompts. Se toman de `CLAUDE.md` y el código, no de memoria. Nunca inventar un endpoint ni introducir otro LLM.
4. **Capas y Constitución**: frontend→api-client→endpoint→agent/rag/db; el filtro y la métrica de comprensión viven en el backend; sin claves en el bundle; español; JWT por rol.
5. **Reusar** componentes, nodos y servicios ya construidos en fases previas (revisar progress.md de fases anteriores).
6. Commits pequeños, uno por tarea o grupo lógico, según el estándar de control de versiones (`docs/docs_tesis/04`). Mensajes en imperativo.

## Gate de salida de fase (todos en verde para cerrar)
- [ ] Todas las tareas de tasks.md completadas.
- [ ] **Cada CA del spec verificado ✅** (evidencia en progress.md) — este es el gate duro.
- [ ] Backend: `python -m compileall app` sin errores y `uvicorn app.main:app` arranca.
- [ ] `pytest -q` en verde (o justificado N/A si la fase no toca lógica testeable).
- [ ] Frontend: `npm run build` exitoso (tsc + vite build).
- [ ] Estados loading/vacío/error/streaming implementados con el copy literal del spec.
- [ ] Sin endpoints/tablas/consultas fuera del spec; filtro `topic_order` intacto en la capa DB; sin claves privadas en el bundle; un solo LLM (Groq).
- [ ] Desviaciones registradas en progress.md.

Al cerrar la fase → volver al Paso 1 con la fase siguiente (ver tabla en `sdd/README.md`).

## Verificación de CA (cómo)
- Preferir prueba real de comportamiento sobre "el código parece correcto".
- Para flujos de usuario: correr backend (`uvicorn app.main:app --reload`) + frontend (`npm run dev`), recorrer la ruta y observar el resultado que el CA describe.
- Para el filtro por tema (clave de la tesis): cargar solo el Tema 1, seleccionarlo y preguntar algo del Tema 2 → el bot no tiene ese material (ver `docs/BUILD.md` §"Verificar que el filtro por tema funciona"). Inspeccionable en el dashboard de Qdrant (`:6333/dashboard`).
- Para reglas del agente (routing, score, escalera de pistas): probar el caso borde exacto del spec (ej. concepto → preguntas socráticas; "dame la respuesta" tras N intentos → reveal_answer con verificación; mensaje de logística → answer_oriented directo).
- Para endpoints: `curl`/httpx contra la ruta con y sin JWT / con y sin rol professor, y verificar 200/401/403 según corresponda.
