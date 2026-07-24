"""
Embeddings locales gratuitos con sentence-transformers.
Modelo multilingüe (soporta español). Corre en CPU, sin API ni costo.

El modelo se carga una sola vez (singleton) la primera vez que se usa.
"""

from sentence_transformers import SentenceTransformer

# Modelo multilingüe pequeño: 384 dimensiones, ~120MB, bueno para español.
MODEL_NAME = "sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2"
VECTOR_SIZE = 384

_model: SentenceTransformer | None = None


def get_model() -> SentenceTransformer:
    global _model
    if _model is None:
        print(f"[Embeddings] Cargando modelo local: {MODEL_NAME} (primera vez descarga ~120MB)")
        _model = SentenceTransformer(MODEL_NAME)
    return _model


def embed_documents(texts: list[str]) -> list[list[float]]:
    model = get_model()
    vectors = model.encode(texts, normalize_embeddings=True, show_progress_bar=False)
    return vectors.tolist()


def embed_query(text: str) -> list[float]:
    model = get_model()
    vector = model.encode(text, normalize_embeddings=True, show_progress_bar=False)
    return vector.tolist()
