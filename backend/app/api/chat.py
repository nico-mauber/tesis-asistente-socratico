"""
Endpoint /chat: recibe mensaje del estudiante, invoca el agente socrático,
y hace streaming de la respuesta via Server-Sent Events (SSE).
"""

import json
from datetime import datetime
from typing import AsyncGenerator

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import StreamingResponse
from langchain_core.messages import HumanMessage, AIMessage
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.api.auth import get_current_user
from app.db.database import get_db
from app.db.models import User, Session as DBSession, Message, Topic, UnderstandingLog
from app.agent.graph import socratic_graph
from app.agent.state import SocraticState

router = APIRouter()


class ChatRequest(BaseModel):
    message: str
    topic_order: int
    session_id: int | None = None  # None = nueva sesión


def _load_history(db_session: DBSession) -> list:
    messages = []
    for msg in db_session.messages:
        if msg.role == "user":
            messages.append(HumanMessage(content=msg.content))
        else:
            messages.append(AIMessage(content=msg.content))
    return messages


def _build_state(db: Session, db_session: DBSession, topic: Topic, history: list) -> SocraticState:
    covered_topics = [
        t.name
        for t in db.query(Topic)
        .filter(Topic.topic_order <= topic.topic_order, Topic.is_active == True)
        .order_by(Topic.topic_order)
        .all()
    ]
    return {
        "messages": history,
        "topic_order": topic.topic_order,
        "topic_name": topic.name,
        "covered_topics": covered_topics,
        "retrieved_chunks": [],
        "understanding_score": 0,
        "turn_count": len([m for m in db_session.messages if m.role == "user"]),
        "intent": "",
        "stuck": False,
        "wants_answer": False,
    }


async def _stream_response(
    state: SocraticState,
    db: Session,
    db_session: DBSession,
    persist_user: str | None,
) -> AsyncGenerator[str, None]:
    """
    Corre el agente y hace streaming de la respuesta del tutor.
    persist_user: texto del mensaje del alumno a persistir (None = regenerar, no agrega
    mensaje del alumno porque ya existe en la historia).
    """
    result = socratic_graph.invoke(state)

    # El último mensaje en result["messages"] es la respuesta del asistente
    last_ai_message = ""
    for msg in reversed(result["messages"]):
        if isinstance(msg, AIMessage):
            last_ai_message = msg.content
            break

    # Persistir mensajes en DB
    if persist_user is not None:
        db.add(Message(session_id=db_session.id, role="user", content=persist_user))
    db.add(Message(session_id=db_session.id, role="assistant", content=last_ai_message))

    # Registrar la comprensión estimada de este turno (métricas de aprendizaje)
    db.add(UnderstandingLog(
        session_id=db_session.id,
        user_id=db_session.user_id,
        topic_order=state["topic_order"],
        score=int(result.get("understanding_score", 0)),
        intent=str(result.get("intent", "")),
    ))
    db.commit()

    # Simular streaming: enviar de a chunks para que el frontend vea efecto de escritura
    chunk_size = 4
    for i in range(0, len(last_ai_message), chunk_size):
        chunk = last_ai_message[i:i + chunk_size]
        yield f"data: {json.dumps({'token': chunk})}\n\n"

    yield f"data: {json.dumps({'done': True, 'session_id': db_session.id})}\n\n"


@router.post("")
def chat(
    body: ChatRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    # Validar que el tema existe
    topic = db.query(Topic).filter(Topic.topic_order == body.topic_order, Topic.is_active == True).first()
    if not topic:
        raise HTTPException(status_code=404, detail=f"Tema con order={body.topic_order} no encontrado")

    # Obtener o crear sesión
    if body.session_id:
        db_session = db.query(DBSession).filter(
            DBSession.id == body.session_id,
            DBSession.user_id == current_user.id,
        ).first()
        if not db_session:
            raise HTTPException(status_code=404, detail="Sesión no encontrada")
    else:
        db_session = DBSession(
            user_id=current_user.id,
            current_topic_order=body.topic_order,
        )
        db.add(db_session)
        db.commit()
        db.refresh(db_session)

    history = _load_history(db_session)
    history.append(HumanMessage(content=body.message))

    initial_state = _build_state(db, db_session, topic, history)

    return StreamingResponse(
        _stream_response(initial_state, db, db_session, persist_user=body.message),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )


# ── Historial de sesiones ───────────────────────────────────────────────────────

class SessionSummary(BaseModel):
    id: int
    topic_order: int
    topic_name: str
    preview: str
    message_count: int
    last_activity: datetime | None


class SessionMessage(BaseModel):
    id: int
    role: str
    content: str
    created_at: datetime


class RewindRequest(BaseModel):
    session_id: int
    message_id: int


class RegenerateRequest(BaseModel):
    session_id: int


@router.get("/sessions", response_model=list[SessionSummary])
def list_sessions(
    topic_order: int | None = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    q = db.query(DBSession).filter(DBSession.user_id == current_user.id)
    if topic_order is not None:
        q = q.filter(DBSession.current_topic_order == topic_order)

    topic_names = {t.topic_order: t.name for t in db.query(Topic).all()}

    out: list[SessionSummary] = []
    for s in q.all():
        msgs = s.messages  # ordenados por created_at (ver modelo)
        if not msgs:
            continue  # no listar sesiones vacías
        first_user = next((m.content for m in msgs if m.role == "user"), "")
        preview = (first_user[:80] + "…") if len(first_user) > 80 else first_user
        out.append(SessionSummary(
            id=s.id,
            topic_order=s.current_topic_order,
            topic_name=topic_names.get(s.current_topic_order, f"Tema {s.current_topic_order}"),
            preview=preview or "(sin texto)",
            message_count=len(msgs),
            last_activity=msgs[-1].created_at,
        ))

    out.sort(key=lambda x: x.last_activity or datetime.min, reverse=True)
    return out


@router.get("/sessions/{session_id}/messages", response_model=list[SessionMessage])
def session_messages(
    session_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    s = db.query(DBSession).filter(
        DBSession.id == session_id, DBSession.user_id == current_user.id
    ).first()
    if not s:
        raise HTTPException(status_code=404, detail="Sesión no encontrada")
    return [
        SessionMessage(id=m.id, role=m.role, content=m.content, created_at=m.created_at)
        for m in s.messages
    ]


@router.delete("/sessions/{session_id}", status_code=204)
def delete_session(
    session_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    s = db.query(DBSession).filter(
        DBSession.id == session_id, DBSession.user_id == current_user.id
    ).first()
    if not s:
        raise HTTPException(status_code=404, detail="Sesión no encontrada")
    db.query(Message).filter(Message.session_id == s.id).delete()
    db.query(UnderstandingLog).filter(UnderstandingLog.session_id == s.id).delete()
    db.delete(s)
    db.commit()


@router.post("/rewind", status_code=204)
def rewind(
    body: RewindRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    s = db.query(DBSession).filter(
        DBSession.id == body.session_id, DBSession.user_id == current_user.id
    ).first()
    if not s:
        raise HTTPException(status_code=404, detail="Sesión no encontrada")

    msg = db.query(Message).filter(
        Message.id == body.message_id, Message.session_id == s.id
    ).first()
    if not msg:
        raise HTTPException(status_code=404, detail="Mensaje no encontrado")
    if msg.role != "user":
        raise HTTPException(status_code=400, detail="Solo se puede retomar desde un mensaje del alumno")

    # Conserva X, borra todo lo posterior (su respuesta y lo que siga) + sus logs
    db.query(Message).filter(
        Message.session_id == s.id, Message.id > msg.id
    ).delete()
    db.query(UnderstandingLog).filter(
        UnderstandingLog.session_id == s.id,
        UnderstandingLog.created_at >= msg.created_at,
    ).delete()
    db.commit()


@router.post("/regenerate")
def regenerate(
    body: RegenerateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    s = db.query(DBSession).filter(
        DBSession.id == body.session_id, DBSession.user_id == current_user.id
    ).first()
    if not s:
        raise HTTPException(status_code=404, detail="Sesión no encontrada")
    if not s.messages or s.messages[-1].role != "user":
        raise HTTPException(status_code=400, detail="No hay un mensaje del alumno para responder")

    topic = db.query(Topic).filter(
        Topic.topic_order == s.current_topic_order, Topic.is_active == True
    ).first()
    if not topic:
        raise HTTPException(status_code=404, detail="Tema no encontrado")

    history = _load_history(s)  # termina en el mensaje colgado del alumno
    state = _build_state(db, s, topic, history)

    return StreamingResponse(
        _stream_response(state, db, s, persist_user=None),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )


# ── Métricas de aprendizaje ─────────────────────────────────────────────────────

class TopicProgress(BaseModel):
    topic_order: int
    topic_name: str
    turns: int
    avg_score: float       # 0..3 promedio de comprensión
    last_score: int        # comprensión en el último turno de ese tema


class ProgressResponse(BaseModel):
    total_turns: int
    overall_avg: float
    per_topic: list[TopicProgress]
    timeline: list[int]    # secuencia cronológica de scores (para graficar evolución)


@router.get("/progress", response_model=ProgressResponse)
def progress(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    logs = (
        db.query(UnderstandingLog)
        .filter(UnderstandingLog.user_id == current_user.id)
        .order_by(UnderstandingLog.created_at)
        .all()
    )

    # Nombres de temas para mostrar en lugar del número
    topic_names = {t.topic_order: t.name for t in db.query(Topic).all()}

    by_topic: dict[int, list[int]] = {}
    for log in logs:
        by_topic.setdefault(log.topic_order, []).append(log.score)

    per_topic = [
        TopicProgress(
            topic_order=order,
            topic_name=topic_names.get(order, f"Tema {order}"),
            turns=len(scores),
            avg_score=round(sum(scores) / len(scores), 2),
            last_score=scores[-1],
        )
        for order, scores in sorted(by_topic.items())
    ]

    all_scores = [log.score for log in logs]
    overall_avg = round(sum(all_scores) / len(all_scores), 2) if all_scores else 0.0

    return ProgressResponse(
        total_turns=len(all_scores),
        overall_avg=overall_avg,
        per_topic=per_topic,
        timeline=all_scores,
    )
