# Paso 1 — SPECIFY

> Objetivo: convertir la fase (un módulo del sistema) en un **spec ejecutable**: qué se construye/formaliza y por qué, sin decir cómo. Cero código de producción, cero nombres de librería salvo los ya fijados por la Constitución.

## Entrada
- La fase a especificar (ver tabla de fases en `sdd/README.md`).
- Los insumos de esa fase (columna "Insumos principales").
- Siempre: `CLAUDE.md` (arquitectura, roles, decisión clave) y los estándares de `docs/docs_tesis/`.
- El código existente del módulo, si ya existe (retro-spec): sus firmas y comportamiento son el contrato a formalizar.

## Salida
Archivo `sdd/specs/NN-<fase>/spec.md` con esta estructura EXACTA:

```markdown
# Spec — Fase NN: <nombre>

## 1. Objetivo
Una frase: qué capacidad entrega esta fase (a alumno, profesor, o al sistema).

## 2. Fuentes (trazabilidad)
Lista de insumos consumidos, con las secciones/archivos concretos usados
(CLAUDE.md §…, docs/docs_tesis/… , backend/app/… , frontend/src/…).

## 3. Historias de usuario
US-1 … US-n. Formato: "Como <rol>, quiero <acción>, para <valor>."
Roles: alumno (student), profesor (professor), usuario anónimo, o desarrollador/sistema.

## 4. Requisitos funcionales
RF-1 … RF-n. Cada uno:
- Enunciado imperativo y verificable ("El sistema DEBE…").
- Trazado: (US-x) + (fuente §y).
- Reglas exactas (límites de intentos, umbrales de score, filtro topic_order, modelos Groq) copiadas del insumo, no reinterpretadas.

## 5. Requisitos de datos / API / agente
Endpoints, operaciones SQLAlchemy, consultas Qdrant y llamadas a Groq que la fase consume/expone.
Por cada operación: entidad/recurso, tipo (endpoint HTTP · select/insert/update · qdrant-search · groq-call · nodo del grafo), campos/params, y quién calcula qué (cliente vs backend vs clasificador).
Solo lo que existe en el contrato (código actual) o lo que la fase crea explícitamente.

## 6. Estados de UI / respuesta
Por cada pantalla o endpoint de la fase: loading, vacío, error, streaming (SSE), éxito.
Textos en español COPIADOS literal de los componentes/prompts existentes (no inventar copy).
Para endpoints sin UI: forma de la respuesta (200 / 4xx / evento SSE) y su cuerpo.

## 7. Criterios de aceptación
CA-1 … CA-n. Verificables por observación del comportamiento (no por implementación).
Formato Given/When/Then. Estos son el gate del Paso 4.

## 8. Fuera de alcance
Qué NO entra en esta fase (responsabilidades de otras fases, mejoras futuras).

## 9. Ambigüedades
[NEEDS CLARIFICATION: …] por cada punto que los insumos no resuelven.
Si la lista NO está vacía, el spec NO pasa el gate hasta resolverla (preguntar al humano o decidir con fundamento y registrar la decisión aquí).
```

## Reglas
1. **Trazabilidad total**: cada RF y CA apunta a una historia y a una fuente (CLAUDE.md §, estándar de tesis, o firma del código). Si algo no tiene fuente → va a §9, no al cuerpo.
2. **Prohibido diseñar**: nada de nombres de funciones nuevas, módulos, o estructura de código. Eso es Paso 2. (Sí se puede citar firmas existentes como contrato en §5.)
3. **Copiar, no parafrasear**, las reglas duras: filtro `topic_order ≤ N`, modelos Groq (70b tutor / 8b clasificador), score de comprensión 0–3, umbral de "trabado"/`wants_answer`, `professor_code = ADMIN_PASSWORD`, formatos de chunk/embeddings (384 dims). Fuente canónica: `CLAUDE.md` + el código del módulo.
4. **Reusar la Constitución**: no re-especificar stack ni invariantes; darlos por dados.

## Gate de salida (todos deben cumplirse)
- [ ] Cada RF es verificable y trazable (US + fuente§).
- [ ] §5 solo referencia endpoints/tablas/nodos/consultas que existen en el contrato o que la fase crea explícitamente. Cero endpoints inventados.
- [ ] Reglas de negocio idénticas a la fuente (filtro topic_order, modelos, umbrales, límites).
- [ ] Estados cubren loading/vacío/error/streaming con copy literal (o forma de respuesta para endpoints).
- [ ] §9 vacía (o cada ambigüedad tiene decisión registrada con justificación).
- [ ] Fuera de alcance explícito para no arrastrar scope de otras fases.

Al pasar el gate → avanzar a `02-plan.md`.
