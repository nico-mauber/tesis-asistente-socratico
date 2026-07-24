"""
Genera los documentos de gestión del proyecto S.I.A.S. en PDF.

Replica el estilo del Anteproyecto.pdf (docs/docs_tesis): A4, tipografía Arial,
cuerpo negro 11pt, encabezados gris #434343, acentos azul #1155cc, encabezado
corrido "S.I.A.S." y número de página al pie.

Uso:
    venv\\Scripts\\python scripts/gen_gestion_docs.py
"""

from pathlib import Path

from reportlab.lib.pagesizes import A4
from reportlab.lib.units import cm
from reportlab.lib.colors import HexColor, black
from reportlab.lib.enums import TA_JUSTIFY, TA_LEFT
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.lib.styles import ParagraphStyle
from reportlab.platypus import (
    BaseDocTemplate, PageTemplate, Frame, Paragraph, Spacer, ListFlowable,
    ListItem, HRFlowable,
)

# ── Paleta y tipografía (idénticas al Anteproyecto) ──────────────────────────
AZUL = HexColor("#1155cc")
GRIS_TIT = HexColor("#434343")
GRIS_SUAVE = HexColor("#666666")
GRIS_LINEA = HexColor("#cccccc")

FONTS = Path("C:/Windows/Fonts")
pdfmetrics.registerFont(TTFont("Arial", str(FONTS / "arial.ttf")))
pdfmetrics.registerFont(TTFont("Arial-Bold", str(FONTS / "arialbd.ttf")))
pdfmetrics.registerFont(TTFont("Arial-Italic", str(FONTS / "ariali.ttf")))
pdfmetrics.registerFontFamily("Arial", normal="Arial", bold="Arial-Bold", italic="Arial-Italic")

OUT = Path(__file__).resolve().parents[2] / "docs" / "docs_tesis"

# ── Estilos de párrafo ───────────────────────────────────────────────────────
st_kicker = ParagraphStyle("kicker", fontName="Arial-Bold", fontSize=9.5,
                           textColor=AZUL, spaceAfter=2, leading=12)
st_title = ParagraphStyle("title", fontName="Arial-Bold", fontSize=20,
                          textColor=black, spaceAfter=2, leading=24)
st_subtitle = ParagraphStyle("subtitle", fontName="Arial-Italic", fontSize=11,
                             textColor=GRIS_SUAVE, spaceAfter=10, leading=14)
st_h = ParagraphStyle("h", fontName="Arial-Bold", fontSize=13, textColor=GRIS_TIT,
                      spaceBefore=12, spaceAfter=5, leading=16)
st_body = ParagraphStyle("body", fontName="Arial", fontSize=11, textColor=black,
                         alignment=TA_JUSTIFY, leading=15, spaceAfter=6)
st_li = ParagraphStyle("li", fontName="Arial", fontSize=11, textColor=black,
                       alignment=TA_LEFT, leading=14.5, spaceAfter=2)


def H(text):
    return Paragraph(text, st_h)


def P(text):
    return Paragraph(text, st_body)


def UL(items):
    return ListFlowable(
        [ListItem(Paragraph(t, st_li), leftIndent=14, value="•") for t in items],
        bulletType="bullet", bulletFontName="Arial", bulletFontSize=11,
        bulletColor=AZUL, leftIndent=8, spaceBefore=2, spaceAfter=6,
    )


def rule():
    return HRFlowable(width="100%", thickness=1.2, color=AZUL,
                      spaceBefore=4, spaceAfter=10, lineCap="round")


def _decorate(canvas, doc):
    """Encabezado corrido 'S.I.A.S.' + número de página, en cada hoja."""
    canvas.saveState()
    w, h = A4
    canvas.setFont("Arial-Bold", 9)
    canvas.setFillColor(GRIS_SUAVE)
    canvas.drawString(2.3 * cm, h - 1.25 * cm, "S.I.A.S.")
    canvas.setFont("Arial", 8)
    canvas.drawRightString(w - 2.3 * cm, h - 1.25 * cm,
                           "Sistema Inteligente de Apoyo Supervisado")
    canvas.setStrokeColor(GRIS_LINEA)
    canvas.setLineWidth(0.6)
    canvas.line(2.3 * cm, h - 1.4 * cm, w - 2.3 * cm, h - 1.4 * cm)
    canvas.setFont("Arial", 9)
    canvas.setFillColor(GRIS_SUAVE)
    canvas.drawCentredString(w / 2, 1.2 * cm, str(doc.page))
    canvas.restoreState()


def build(filename, kicker, title, subtitle, blocks):
    path = OUT / filename
    doc = BaseDocTemplate(
        str(path), pagesize=A4,
        leftMargin=2.3 * cm, rightMargin=2.3 * cm,
        topMargin=2.0 * cm, bottomMargin=1.8 * cm,
        title=title, author="Equipo S.I.A.S.",
    )
    frame = Frame(doc.leftMargin, doc.bottomMargin,
                  doc.width, doc.height, id="body")
    doc.addPageTemplates([PageTemplate(id="main", frames=[frame], onPage=_decorate)])

    story = [
        Paragraph(kicker, st_kicker),
        Paragraph(title, st_title),
        Paragraph(subtitle, st_subtitle),
        rule(),
    ]
    story += blocks
    doc.build(story)
    print("OK", path.name)


KICKER = "S.I.A.S. — Documento de Gestión del Proyecto"

# ═══════════════════════════════════════════════════════════════════════════
# 1 — Estándar de Codificación y Documentación
# ═══════════════════════════════════════════════════════════════════════════
build(
    "01 - Estandar de Codificacion y Documentacion.pdf",
    KICKER,
    "Estándar de Codificación y Documentación",
    "Reglas mínimas para un código uniforme, legible y mantenible por el equipo.",
    [
        H("1. Objetivo"),
        P("Definir las convenciones de escritura de código y documentación que todos "
          "los integrantes aplicarán durante el desarrollo del prototipo, de modo que "
          "cualquiera pueda leer, entender y modificar el trabajo de otro sin fricción. "
          "El estándar se apoya en herramientas automáticas: el cumplimiento se verifica "
          "con un comando, no con la memoria de cada persona."),

        H("2. Backend — Python"),
        UL([
            "<b>Guía base:</b> PEP 8. Identificadores en inglés; <i>snake_case</i> para "
            "funciones y variables, <i>PascalCase</i> para clases, <i>MAYÚSCULAS</i> para constantes.",
            "<b>Type hints</b> obligatorios en las firmas de funciones públicas y modelos de datos.",
            "<b>Formato y linting automáticos:</b> <font color='#1155cc'>black</font> (formato) y "
            "<font color='#1155cc'>ruff</font> (linter). Longitud de línea ~100 caracteres.",
            "<b>Imports</b> ordenados en tres bloques: librería estándar, terceros, módulos locales.",
            "<b>Configuración y secretos</b> siempre desde <font color='#1155cc'>.env</font> "
            "(pydantic-settings); nunca credenciales escritas en el código.",
        ]),

        H("3. Frontend — TypeScript / React"),
        UL([
            "<b>ESLint + Prettier</b> como formateador y linter; el código debe compilar con "
            "<font color='#1155cc'>tsc</font> sin errores (ese es el control de estilo de tipos).",
            "Componentes funcionales en <i>PascalCase</i>; hooks con prefijo <i>use</i>; props tipadas.",
            "Estilos con Tailwind; clases utilitarias en vez de CSS suelto.",
        ]),

        H("4. Arquitectura y organización"),
        P("El proyecto se organiza por capas con una responsabilidad por módulo "
          "(<i>api</i>, <i>agent</i>, <i>rag</i>, <i>db</i> en el backend; componentes, hooks y "
          "cliente de API en el frontend). Un archivo no mezcla acceso a datos, lógica de "
          "negocio y presentación."),

        H("5. Documentación"),
        UL([
            "<b>Docstrings</b> de módulo y de función pública: describen <i>qué</i> hace y por qué, "
            "no el detalle línea por línea. Redactados en español.",
            "<b>CLAUDE.md</b> como mapa vivo del proyecto; carpeta <font color='#1155cc'>docs/</font> "
            "con la arquitectura y la guía de instalación/uso.",
            "<b>Comentarios</b> solo para explicar el <i>porqué</i> de una decisión no evidente, "
            "no para repetir lo que el código ya dice.",
            "Idioma consistente: identificadores en inglés, comentarios y documentación en español.",
        ]),
    ],
)

# ═══════════════════════════════════════════════════════════════════════════
# 2 — Tipo y Estilo de Testing
# ═══════════════════════════════════════════════════════════════════════════
build(
    "02 - Tipo y Estilo de Testing.pdf",
    KICKER,
    "Tipo y Estilo de Testing",
    "Qué se prueba y cómo, sin sobre-ingeniería, para un prototipo de investigación.",
    [
        H("1. Objetivo y enfoque"),
        P("Establecer una estrategia de pruebas suficiente para confiar en el prototipo "
          "sin convertir el testing en un fin en sí mismo. Se adopta una pirámide ligera: "
          "muchas pruebas unitarias sobre la lógica determinista, algunas de integración "
          "sobre los endpoints, y validación manual del comportamiento del agente, que por "
          "depender de un LLM no es determinista."),

        H("2. Pruebas unitarias (pytest)"),
        P("Son las de mayor valor porque cubren la lógica que <b>no</b> depende del LLM y por "
          "lo tanto es repetible:"),
        UL([
            "Detectores y funciones puras del agente (detección de SQL, firma del problema, "
            "parseo de la clasificación).",
            "El ruteo por intención (<font color='#1155cc'>should_route</font>): dada una entrada, "
            "verifica que se elija el nodo correcto.",
            "El filtro de temario por <font color='#1155cc'>topic_order</font>: garantiza que no se "
            "acceda a material de temas futuros.",
        ]),

        H("3. Pruebas de integración"),
        P("Con <font color='#1155cc'>pytest</font> + cliente HTTP de prueba se ejercitan los "
          "endpoints principales (autenticación, temas, chat, administración) usando una base "
          "SQLite temporal y Qdrant simulado, sin tocar datos reales."),

        H("4. Componente no determinista (LLM)"),
        P("No se asercionan respuestas textuales exactas del tutor. Se evalúa con un conjunto "
          "de casos guía revisados manualmente y con las trazas de "
          "<font color='#1155cc'>LangSmith</font>. Criterios de aceptación cualitativos:"),
        UL([
            "No entrega la respuesta directa cuando corresponde guiar.",
            "No filtra material de temas aún no habilitados.",
            "Responde en español y mantiene el rol socrático.",
        ]),

        H("5. Convenciones y ejecución"),
        UL([
            "Archivos <font color='#1155cc'>test_*.py</font>; un test verifica un comportamiento; "
            "estructura Arrange–Act–Assert; nombres descriptivos.",
            "<i>Fixtures</i> y base de datos temporal; las pruebas no dependen del entorno productivo.",
            "Se ejecutan localmente antes de cada <i>push</i> y al cierre de cada iteración Kanban.",
            "Cobertura pragmática: foco en la lógica del agente y los endpoints críticos; no se "
            "persigue el 100%.",
        ]),
    ],
)

# ═══════════════════════════════════════════════════════════════════════════
# 3 — Plan de Calidad
# ═══════════════════════════════════════════════════════════════════════════
build(
    "03 - Plan de Calidad.pdf",
    KICKER,
    "Plan de Calidad",
    "Cómo aseguramos que el prototipo cumpla los requisitos con calidad defendible.",
    [
        H("1. Objetivo"),
        P("Garantizar que el prototipo cumpla los requisitos del anteproyecto con un nivel de "
          "calidad adecuado para su uso y su defensa académica, integrando los demás documentos "
          "de gestión (codificación, testing y control de versiones) en un único marco."),

        H("2. Atributos de calidad priorizados"),
        UL([
            "<b>Correctitud pedagógica:</b> el agente guía con preguntas y no filtra temas futuros "
            "(es el aporte central del proyecto).",
            "<b>Confiabilidad:</b> respuestas basadas exclusivamente en el material del docente.",
            "<b>Usabilidad:</b> interfaz en español, responsiva y compatible con los navegadores objetivo.",
            "<b>Mantenibilidad:</b> arquitectura por capas y estándar de codificación.",
            "<b>Seguridad básica:</b> autenticación JWT, roles y secretos fuera del código.",
        ]),

        H("3. Mecanismos de aseguramiento"),
        UL([
            "Estándar de codificación y documentación aplicado con herramientas automáticas.",
            "Estrategia de testing definida y ejecutada por iteración.",
            "<b>Revisión de código entre pares</b>: todo cambio se integra mediante Pull Request "
            "revisado por otro integrante.",
            "<b>Definición de Hecho (DoD):</b> código revisado, pruebas en verde, sin secretos "
            "expuestos, documentación actualizada y requisito trazado.",
            "<b>Trazabilidad</b> requisito → implementación → prueba.",
        ]),

        H("4. Roles, métricas y gestión de defectos"),
        UL([
            "Cada integrante revisa el trabajo de otro; el tutor valida los hitos de cada fase.",
            "Métricas de seguimiento: requisitos cumplidos vs. pendientes y defectos por iteración. "
            "Las métricas de comprensión del agente (<font color='#1155cc'>understanding_log</font>) "
            "sirven como validación funcional del enfoque socrático.",
            "Los defectos se registran en el tablero Kanban (Trello), se priorizan y se resuelven "
            "dentro de la iteración o pasan al <i>backlog</i>.",
        ]),

        H("5. Validación"),
        P("Durante la fase de experimentación y evaluación se prueba el prototipo con casos reales "
          "y se ajustan los modelos y prompts. La validación final contrasta el comportamiento del "
          "agente contra los requisitos funcionales y no funcionales del anteproyecto."),
    ],
)

# ═══════════════════════════════════════════════════════════════════════════
# 4 — Control de Versiones
# ═══════════════════════════════════════════════════════════════════════════
build(
    "04 - Control de Versiones - Sistema y Metodologia.pdf",
    KICKER,
    "Control de Versiones: Sistema y Metodología",
    "Sistema, estrategia de ramas y flujo de trabajo para el código del proyecto.",
    [
        H("1. Sistema"),
        P("El control de versiones se realiza con <b>Git</b>, alojando el repositorio remoto en "
          "<b>GitHub</b>. Como cliente se usa GitHub Desktop o la línea de comandos. El repositorio "
          "remoto es la fuente de verdad del código; la documentación se respalda además en Google Drive."),

        H("2. Estrategia de ramas"),
        P("Se adopta un flujo simple basado en tronco (<i>GitHub Flow</i>):"),
        UL([
            "<font color='#1155cc'>main</font> siempre se mantiene en un estado desplegable.",
            "Cada tarea se desarrolla en una rama corta con prefijo según su tipo: "
            "<font color='#1155cc'>feat/</font>, <font color='#1155cc'>fix/</font>, "
            "<font color='#1155cc'>docs/</font>, <font color='#1155cc'>refactor/</font>.",
            "La integración a <font color='#1155cc'>main</font> es siempre por Pull Request con al "
            "menos una revisión de otro integrante.",
        ]),

        H("3. Convención de commits"),
        P("Se usan <b>Conventional Commits</b>: un prefijo de tipo seguido de una descripción breve "
          "en imperativo y en español."),
        UL([
            "<font color='#1155cc'>feat:</font> nueva funcionalidad &nbsp;·&nbsp; "
            "<font color='#1155cc'>fix:</font> corrección de error.",
            "<font color='#1155cc'>docs:</font> documentación &nbsp;·&nbsp; "
            "<font color='#1155cc'>refactor:</font> reestructura sin cambio funcional.",
            "<font color='#1155cc'>test:</font> pruebas &nbsp;·&nbsp; "
            "<font color='#1155cc'>chore:</font> tareas de mantenimiento.",
        ]),

        H("4. Flujo de trabajo"),
        P("Crear rama desde <font color='#1155cc'>main</font> → commits pequeños y frecuentes → "
          "<i>push</i> → abrir Pull Request → revisión → <i>merge</i> (squash) → borrar la rama. "
          "Cada tarjeta del tablero Kanban se corresponde con una rama y su Pull Request, que la referencia."),

        H("5. Versionado y exclusiones"),
        UL([
            "<b>Versionado semántico</b> (SemVer) para los hitos del prototipo (v0.x durante el "
            "desarrollo); se etiquetan (<i>tags</i>) las entregas de cada iteración.",
            "<b>No se versionan:</b> <font color='#1155cc'>.env</font>, "
            "<font color='#1155cc'>venv/</font>, <font color='#1155cc'>node_modules/</font>, "
            "archivos <font color='#1155cc'>*.db</font> ni artefactos generados (definidos en "
            "<font color='#1155cc'>.gitignore</font>).",
        ]),
    ],
)

print("\nGenerados en:", OUT)
