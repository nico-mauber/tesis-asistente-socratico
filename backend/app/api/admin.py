"""
Backoffice para el profesor.
Autorización: por ROL del usuario (JWT). Solo usuarios con role='professor' acceden.
El profesor puede: gestionar temas y subir PDFs que se indexan en Qdrant.
"""

import os
import uuid
import tempfile
from typing import Annotated

from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form, BackgroundTasks
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.db.database import get_db, SessionLocal
from app.db.models import Topic, User, Document
from app.api.auth import require_professor
from app.rag.ingestion import ingest_pdf, delete_topic_vectors, delete_document_vectors

router = APIRouter()

# Estado de las ingestiones en curso (en memoria — suficiente para prototipo)
ingestion_jobs: dict[str, dict] = {}


# ── Schemas ───────────────────────────────────────────────────────────────────

class TopicCreate(BaseModel):
    name: str
    description: str = ""
    topic_order: int


class TopicResponse(BaseModel):
    id: int
    name: str
    description: str
    topic_order: int
    is_active: bool


class JobStatus(BaseModel):
    job_id: str
    status: str        # "processing" | "done" | "error"
    chunks: int = 0
    message: str = ""


class DocumentResponse(BaseModel):
    id: int
    filename: str
    topic_order: int
    topic_name: str
    chunk_count: int
    created_at: datetime


# ── Background task ───────────────────────────────────────────────────────────

def _run_ingestion(
    job_id: str, tmp_path: str, topic_order: int, topic_name: str, filename: str, vector_key: str
):
    ingestion_jobs[job_id] = {"status": "processing", "chunks": 0, "message": f"Procesando {filename}..."}
    try:
        count = ingest_pdf(
            pdf_path=tmp_path,
            topic_order=topic_order,
            topic_name=topic_name,
            source_name=filename,
            document_key=vector_key,
        )

        # Registrar el documento en SQLite (fuente de verdad para listar/borrar).
        # Es BackgroundTask: no hay db de request, abrimos una sesión propia.
        db = SessionLocal()
        try:
            topic = db.query(Topic).filter(Topic.topic_order == topic_order).first()
            db.add(Document(
                vector_key=vector_key,
                topic_id=topic.id if topic else None,
                topic_order=topic_order,
                filename=filename,
                chunk_count=count,
            ))
            db.commit()
        finally:
            db.close()

        ingestion_jobs[job_id] = {
            "status": "done",
            "chunks": count,
            "message": f"✓ {count} fragmentos indexados de {filename}",
        }
    except Exception as e:
        ingestion_jobs[job_id] = {"status": "error", "chunks": 0, "message": str(e)}
    finally:
        if os.path.exists(tmp_path):
            os.remove(tmp_path)


# ── Endpoints ─────────────────────────────────────────────────────────────────

@router.get("/topics", response_model=list[TopicResponse])
def list_topics(
    db: Session = Depends(get_db),
    _: User = Depends(require_professor),
):
    topics = db.query(Topic).order_by(Topic.topic_order).all()
    return [
        TopicResponse(
            id=t.id, name=t.name, description=t.description,
            topic_order=t.topic_order, is_active=t.is_active,
        )
        for t in topics
    ]


@router.post("/topics", response_model=TopicResponse, status_code=201)
def create_topic(
    body: TopicCreate,
    db: Session = Depends(get_db),
    _: User = Depends(require_professor),
):
    if db.query(Topic).filter(Topic.topic_order == body.topic_order).first():
        raise HTTPException(status_code=400, detail=f"Ya existe un tema con orden {body.topic_order}")

    topic = Topic(name=body.name, description=body.description, topic_order=body.topic_order)
    db.add(topic)
    db.commit()
    db.refresh(topic)
    return TopicResponse(
        id=topic.id, name=topic.name, description=topic.description,
        topic_order=topic.topic_order, is_active=topic.is_active,
    )


@router.delete("/topics/{topic_id}", status_code=204)
def delete_topic(
    topic_id: int,
    db: Session = Depends(get_db),
    _: User = Depends(require_professor),
):
    topic = db.query(Topic).filter(Topic.id == topic_id).first()
    if not topic:
        raise HTTPException(status_code=404, detail="Tema no encontrado")

    # Borra primero los vectores en Qdrant (PDFs indexados de este tema).
    # Si Qdrant no responde, fallamos limpio SIN borrar el tema (evita vectores huérfanos).
    try:
        delete_topic_vectors(topic.topic_order)
    except Exception:
        raise HTTPException(
            status_code=503,
            detail="No se pudo conectar a Qdrant para borrar los documentos. "
                   "¿Está corriendo? Levantalo con: docker compose up -d",
        )

    # Borra el registro de documentos de este tema (los vectores ya se borraron arriba)
    db.query(Document).filter(Document.topic_id == topic.id).delete()
    db.delete(topic)
    db.commit()


@router.post("/upload", response_model=JobStatus)
async def upload_pdf(
    background_tasks: BackgroundTasks,
    topic_order: Annotated[int, Form()],
    topic_name: Annotated[str, Form()],
    file: UploadFile = File(...),
    _: User = Depends(require_professor),
):
    allowed = (".pdf", ".docx", ".txt", ".md")
    ext = "." + file.filename.lower().rsplit(".", 1)[-1] if file.filename and "." in file.filename else ""
    if ext not in allowed:
        raise HTTPException(
            status_code=400,
            detail="Formato no soportado. Aceptados: PDF, Word (.docx), texto (.txt, .md).",
        )

    content = await file.read()
    if len(content) == 0:
        raise HTTPException(status_code=400, detail="El archivo está vacío")

    # Guardar en temp file conservando la extensión real (la usa el extractor)
    tmp = tempfile.NamedTemporaryFile(delete=False, suffix=ext)
    tmp.write(content)
    tmp.close()

    job_id = str(uuid.uuid4())
    vector_key = uuid.uuid4().hex
    ingestion_jobs[job_id] = {"status": "processing", "chunks": 0, "message": "En cola..."}

    background_tasks.add_task(
        _run_ingestion, job_id, tmp.name, topic_order, topic_name, file.filename, vector_key
    )

    return JobStatus(job_id=job_id, status="processing", message=f"Procesando {file.filename}...")


@router.get("/jobs/{job_id}", response_model=JobStatus)
def get_job_status(job_id: str, _: User = Depends(require_professor)):
    job = ingestion_jobs.get(job_id)
    if not job:
        raise HTTPException(status_code=404, detail="Job no encontrado")
    return JobStatus(
        job_id=job_id,
        status=job["status"],
        chunks=job["chunks"],
        message=job["message"],
    )


# ── Documentos ────────────────────────────────────────────────────────────────

@router.get("/documents", response_model=list[DocumentResponse])
def list_documents(
    topic_order: int,
    db: Session = Depends(get_db),
    _: User = Depends(require_professor),
):
    """Documentos visibles desde un tema: acumulativo (topic_order <= N)."""
    topic_names = {t.topic_order: t.name for t in db.query(Topic).all()}
    docs = (
        db.query(Document)
        .filter(Document.topic_order <= topic_order)
        .order_by(Document.topic_order, Document.created_at)
        .all()
    )
    return [
        DocumentResponse(
            id=d.id,
            filename=d.filename,
            topic_order=d.topic_order,
            topic_name=topic_names.get(d.topic_order, f"Tema {d.topic_order}"),
            chunk_count=d.chunk_count,
            created_at=d.created_at,
        )
        for d in docs
    ]


@router.delete("/documents/{document_id}", status_code=204)
def delete_document(
    document_id: int,
    db: Session = Depends(get_db),
    _: User = Depends(require_professor),
):
    doc = db.query(Document).filter(Document.id == document_id).first()
    if not doc:
        raise HTTPException(status_code=404, detail="Documento no encontrado")

    # Borra primero los vectores en Qdrant; si no responde, no borra la fila (sin huérfanos)
    try:
        delete_document_vectors(doc.vector_key)
    except Exception:
        raise HTTPException(
            status_code=503,
            detail="No se pudo conectar a Qdrant para borrar el documento. "
                   "¿Está corriendo? Levantalo con: docker compose up -d",
        )

    db.delete(doc)
    db.commit()
