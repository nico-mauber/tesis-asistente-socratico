"""
RAG Retriever con filtro por topic_order.
Garantiza que solo se recuperan chunks de temas <= al tema actual del alumno.
"""

from qdrant_client import QdrantClient
from qdrant_client.models import Filter, FieldCondition, Range

from app.config import settings
from app.rag import embeddings


def get_relevant_chunks(query: str, topic_order: int, limit: int = 6) -> list[dict]:
    """
    Busca chunks relevantes en Qdrant filtrados por topic_order <= topic_order.
    Retorna lista de dicts con 'text', 'topic_name', 'source'.
    """
    client = QdrantClient(url=settings.qdrant_url)
    query_vector = embeddings.embed_query(query)

    response = client.query_points(
        collection_name=settings.qdrant_collection,
        query=query_vector,
        query_filter=Filter(
            must=[
                FieldCondition(
                    key="topic_order",
                    range=Range(lte=topic_order),
                )
            ]
        ),
        limit=limit,
        with_payload=True,
    )

    return [
        {
            "text": r.payload["text"],
            "topic_name": r.payload.get("topic_name", ""),
            "source": r.payload.get("source", ""),
            "score": r.score,
        }
        for r in response.points
    ]
