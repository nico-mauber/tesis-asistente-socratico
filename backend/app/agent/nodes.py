"""
Nodos del grafo LangGraph socrático.

  retrieve → classify → (según intención y estado del alumno):
    orientation / out_of_scope → answer_oriented
    exercise_request           → propose_exercise
    smalltalk                  → smalltalk
    concept / problem          → reveal_answer | give_hint | respond_socratic
"""

import json
import re

from langchain_groq import ChatGroq
from langchain_core.messages import HumanMessage, SystemMessage, AIMessage

from app.config import settings
from app.agent.state import SocraticState
from app.agent.prompts import (
    CLASSIFY_SYSTEM,
    SOCRATIC_SYSTEM,
    ORIENTED_SYSTEM,
    EXERCISE_SYSTEM,
    HINT_SYSTEM,
    REVEAL_SYSTEM,
)
from app.rag.retriever import get_relevant_chunks


def _get_llm(streaming: bool = False, tier: str = "smart") -> ChatGroq:
    """tier='smart' → modelo del tutor (70b); tier='fast' → clasificación/evaluación (8b)."""
    model = settings.llm_model if tier == "smart" else settings.llm_fast_model
    return ChatGroq(model=model, api_key=settings.groq_api_key, streaming=streaming)


def _last_user_message(state: SocraticState) -> str:
    for msg in reversed(state["messages"]):
        if isinstance(msg, HumanMessage):
            return msg.content
    return ""


def _build_context(chunks: list[dict]) -> str:
    """Pasajes planos. SIN índices [i] ni etiquetas (Tema: ...) que el modelo pueda copiar."""
    if not chunks:
        return "No hay información específica disponible sobre esta consulta."
    return "\n\n".join(c["text"] for c in chunks)


def _append_ai(state: SocraticState, content: str) -> SocraticState:
    new_messages = list(state["messages"]) + [AIMessage(content=content)]
    return {**state, "messages": new_messages, "turn_count": state["turn_count"] + 1}


def _covered(state: SocraticState) -> str:
    topics = state.get("covered_topics") or [state["topic_name"]]
    return ", ".join(topics)


# ── retrieve ────────────────────────────────────────────────────────────────────
def node_retrieve(state: SocraticState) -> SocraticState:
    chunks = get_relevant_chunks(
        query=_last_user_message(state),
        topic_order=state["topic_order"],
    )
    return {**state, "retrieved_chunks": chunks}


# ── classify (modelo rápido, devuelve JSON) ─────────────────────────────────────
def _parse_classification(raw: str) -> dict:
    fallback = {"intent": "concept", "understanding": 1, "stuck": False, "wants_answer": False}
    match = re.search(r"\{.*\}", raw, re.DOTALL)
    if not match:
        return fallback
    try:
        data = json.loads(match.group(0))
    except (ValueError, TypeError):
        return fallback

    valid_intents = {
        "orientation", "out_of_scope", "concept",
        "problem", "exercise_request", "smalltalk",
    }
    intent = data.get("intent")
    if intent not in valid_intents:
        intent = "concept"
    try:
        understanding = max(0, min(3, int(data.get("understanding", 1))))
    except (ValueError, TypeError):
        understanding = 1

    return {
        "intent": intent,
        "understanding": understanding,
        "stuck": bool(data.get("stuck", False)),
        "wants_answer": bool(data.get("wants_answer", False)),
    }


def node_classify(state: SocraticState) -> SocraticState:
    # Primer turno sin historia previa: nada que clasificar contra el pasado, pero igual
    # corremos el clasificador para detectar orientation/exercise/smalltalk desde el inicio.
    llm = _get_llm(tier="fast")
    response = llm.invoke([
        SystemMessage(content=CLASSIFY_SYSTEM),
        *state["messages"],
    ])
    c = _parse_classification(response.content)
    return {
        **state,
        "intent": c["intent"],
        "understanding_score": c["understanding"],
        "stuck": c["stuck"],
        "wants_answer": c["wants_answer"],
    }


# ── nodos de respuesta (modelo del tutor) ───────────────────────────────────────
def _respond(state: SocraticState, system_prompt: str) -> SocraticState:
    llm = _get_llm(streaming=True, tier="smart")
    response = llm.invoke([
        SystemMessage(content=system_prompt),
        *state["messages"],
    ])
    return _append_ai(state, response.content)


def node_respond_socratic(state: SocraticState) -> SocraticState:
    prompt = SOCRATIC_SYSTEM.format(
        topic_name=state["topic_name"],
        covered_topics=_covered(state),
        context=_build_context(state["retrieved_chunks"]),
    )
    return _respond(state, prompt)


def node_answer_oriented(state: SocraticState) -> SocraticState:
    prompt = ORIENTED_SYSTEM.format(
        topic_name=state["topic_name"],
        context=_build_context(state["retrieved_chunks"]),
    )
    return _respond(state, prompt)


def node_propose_exercise(state: SocraticState) -> SocraticState:
    prompt = EXERCISE_SYSTEM.format(
        topic_name=state["topic_name"],
        covered_topics=_covered(state),
        context=_build_context(state["retrieved_chunks"]),
    )
    return _respond(state, prompt)


def node_give_hint(state: SocraticState) -> SocraticState:
    prompt = HINT_SYSTEM.format(
        topic_name=state["topic_name"],
        context=_build_context(state["retrieved_chunks"]),
    )
    return _respond(state, prompt)


def node_reveal_answer(state: SocraticState) -> SocraticState:
    prompt = REVEAL_SYSTEM.format(
        topic_name=state["topic_name"],
        covered_topics=_covered(state),
        context=_build_context(state["retrieved_chunks"]),
    )
    return _respond(state, prompt)


def node_smalltalk(state: SocraticState) -> SocraticState:
    # Charla breve: tratamiento socrático suave, sin interrogar de más.
    prompt = SOCRATIC_SYSTEM.format(
        topic_name=state["topic_name"],
        covered_topics=_covered(state),
        context=_build_context(state["retrieved_chunks"]),
    )
    return _respond(state, prompt)


# ── routing determinista ────────────────────────────────────────────────────────
def should_route(state: SocraticState) -> str:
    intent = state.get("intent", "concept")

    if intent in ("orientation", "out_of_scope"):
        return "oriented"
    if intent == "exercise_request":
        return "exercise"
    if intent == "smalltalk":
        return "smalltalk"

    # concept / problem → escalera de soporte
    stuck = state.get("stuck", False)
    wants_answer = state.get("wants_answer", False)
    score = state.get("understanding_score", 1)
    turns = state.get("turn_count", 0)

    if wants_answer and (stuck or score <= 0):
        return "reveal"
    if stuck or (score == 0 and turns >= 3):
        return "hint"
    return "socratic"
