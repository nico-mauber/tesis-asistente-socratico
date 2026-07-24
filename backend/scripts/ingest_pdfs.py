#!/usr/bin/env python3
"""
CLI para ingestar PDFs en Qdrant.

Uso:
    python scripts/ingest_pdfs.py --topic-order 1 --topic-name "Modelo Relacional" --pdf apuntes_tema1.pdf
    python scripts/ingest_pdfs.py --topic-order 2 --topic-name "SQL" --pdf clase2_sql.pdf otro_pdf.pdf
"""

import sys
import argparse
from pathlib import Path

# Asegura que el módulo app sea encontrable
sys.path.insert(0, str(Path(__file__).parent.parent))

from dotenv import load_dotenv
load_dotenv(Path(__file__).parent.parent.parent / ".env")

from app.rag.ingestion import ingest_pdf


def main():
    parser = argparse.ArgumentParser(description="Ingesta PDFs en Qdrant")
    parser.add_argument("--topic-order", type=int, required=True, help="Orden del tema (1, 2, 3...)")
    parser.add_argument("--topic-name", type=str, required=True, help="Nombre del tema")
    parser.add_argument("--pdf", nargs="+", required=True, help="Uno o más archivos PDF")
    args = parser.parse_args()

    total = 0
    for pdf_path in args.pdf:
        if not Path(pdf_path).exists():
            print(f"ERROR: No se encontró el archivo: {pdf_path}")
            sys.exit(1)
        count = ingest_pdf(
            pdf_path=pdf_path,
            topic_order=args.topic_order,
            topic_name=args.topic_name,
        )
        total += count

    print(f"\n✓ Ingestión completa: {total} chunks indexados para '{args.topic_name}' (orden {args.topic_order})")


if __name__ == "__main__":
    main()
