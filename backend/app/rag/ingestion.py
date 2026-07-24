"""
Pipeline de ingestión: PDF → chunks → embeddings → Qdrant.
Cada chunk lleva metadata con topic_order para filtrado por tema.
"""

import uuid
import pymupdf
from langchain_text_splitters import RecursiveCharacterTextSplitter
from qdrant_client import QdrantClient
from qdrant_client.models import (
    Distance,
    VectorParams,
    PointStruct,
    Filter,
    FieldCondition,
    MatchValue,
    FilterSelector,
)

from app.config import settings
from app.rag import embeddings

CHUNK_SIZE = 800
CHUNK_OVERLAP = 150
VECTOR_SIZE = embeddings.VECTOR_SIZE  # 384 (modelo local multilingüe)


def get_qdrant_client() -> QdrantClient:
    return QdrantClient(url=settings.qdrant_url)


def delete_topic_vectors(topic_order: int) -> None:
    """Borra de Qdrant todos los vectores asociados a un topic_order."""
    client = get_qdrant_client()
    existing = [c.name for c in client.get_collections().collections]
    if settings.qdrant_collection not in existing:
        return  # No hay colección → nada que borrar
    client.delete(
        collection_name=settings.qdrant_collection,
        points_selector=FilterSelector(
            filter=Filter(
                must=[FieldCondition(key="topic_order", match=MatchValue(value=topic_order))]
            )
        ),
    )


def delete_document_vectors(document_key: str) -> None:
    """Borra de Qdrant los vectores de un único documento (por su document_key)."""
    client = get_qdrant_client()
    existing = [c.name for c in client.get_collections().collections]
    if settings.qdrant_collection not in existing:
        return
    client.delete(
        collection_name=settings.qdrant_collection,
        points_selector=FilterSelector(
            filter=Filter(
                must=[FieldCondition(key="document_key", match=MatchValue(value=document_key))]
            )
        ),
    )


def ensure_collection(client: QdrantClient) -> None:
    existing = [c.name for c in client.get_collections().collections]
    if settings.qdrant_collection not in existing:
        client.create_collection(
            collection_name=settings.qdrant_collection,
            vectors_config=VectorParams(size=VECTOR_SIZE, distance=Distance.COSINE),
        )
        print(f"Colección '{settings.qdrant_collection}' creada.")
    else:
        print(f"Colección '{settings.qdrant_collection}' ya existe.")


SUPPORTED_EXTENSIONS = (".pdf", ".docx", ".txt", ".md")


def extract_text_from_pdf(pdf_path: str) -> str:
    doc = pymupdf.open(pdf_path)
    pages = []
    for page in doc:
        text = page.get_text()
        if text.strip():
            pages.append(text)
    doc.close()
    return "\n\n".join(pages)


def extract_text_from_docx(path: str) -> str:
    from docx import Document as DocxDocument  # import perezoso (python-docx)
    doc = DocxDocument(path)
    parts = [p.text for p in doc.paragraphs if p.text.strip()]
    # También el texto de las tablas
    for table in doc.tables:
        for row in table.rows:
            cells = [c.text.strip() for c in row.cells if c.text.strip()]
            if cells:
                parts.append(" | ".join(cells))
    return "\n\n".join(parts)


def extract_text_from_txt(path: str) -> str:
    for encoding in ("utf-8", "latin-1"):
        try:
            with open(path, "r", encoding=encoding) as f:
                return f.read()
        except UnicodeDecodeError:
            continue
    with open(path, "r", encoding="utf-8", errors="ignore") as f:
        return f.read()


def extract_text(path: str) -> str:
    """Extrae texto según la extensión del archivo (.pdf / .docx / .txt / .md)."""
    ext = path.lower().rsplit(".", 1)[-1]
    if ext == "pdf":
        return extract_text_from_pdf(path)
    if ext == "docx":
        return extract_text_from_docx(path)
    if ext in ("txt", "md"):
        return extract_text_from_txt(path)
    raise ValueError(f"Formato no soportado: .{ext}. Aceptados: PDF, DOCX, TXT, MD.")


def ingest_pdf(
    pdf_path: str,
    topic_order: int,
    topic_name: str,
    topic_id: str | None = None,
    source_name: str | None = None,
    document_key: str | None = None,
) -> int:
    """
    Procesa un PDF y sube los chunks a Qdrant.
    Retorna la cantidad de chunks indexados.

    source_name: nombre real del archivo para mostrar (cae a pdf_path si no se pasa).
    document_key: clave que comparten todos los chunks de este PDF, para borrarlo entero.
    """
    if topic_id is None:
        topic_id = f"topic_{topic_order}"
    if source_name is None:
        source_name = pdf_path

    client = get_qdrant_client()

    ensure_collection(client)

    print(f"Leyendo archivo: {pdf_path}")
    raw_text = extract_text(pdf_path)

    splitter = RecursiveCharacterTextSplitter(
        chunk_size=CHUNK_SIZE,
        chunk_overlap=CHUNK_OVERLAP,
        separators=["\n\n", "\n", ". ", " "],
    )
    chunks = splitter.split_text(raw_text)
    print(f"  → {len(chunks)} chunks generados")

    print("  → Generando embeddings (local)...")
    vectors = embeddings.embed_documents(chunks)

    points = [
        PointStruct(
            id=str(uuid.uuid4()),
            vector=vec,
            payload={
                "text": chunk,
                "topic_id": topic_id,
                "topic_order": topic_order,
                "topic_name": topic_name,
                "source": source_name,
                "document_key": document_key,
            },
        )
        for chunk, vec in zip(chunks, vectors)
    ]

    client.upsert(collection_name=settings.qdrant_collection, points=points)
    print(f"  → {len(points)} chunks indexados en Qdrant (topic_order={topic_order})")
    return len(points)
