import argparse
import os

from src.index.dense_backend import chroma_persist_path, persist_chroma
from src.index.embed import embed_texts, embedding_available
from src.index.upsert import upsert_records
from src.ingest.curriculum_loader import load_curriculum_documents
from src.ingest.rubric_loader import load_rubrics
from src.ingest.template_loader import load_templates
from src.transform.chunk import chunk_text
from src.transform.clean import clean_text
from src.transform.metadata import attach_provenance
from src.transform.normalize import normalize_metadata


def build_records(documents: list[dict]) -> list[dict]:
    records: dict[str, dict] = {}
    for document in documents:
        normalized = normalize_metadata(document)
        cleaned_text = clean_text(normalized["text"])
        chunks = chunk_text(cleaned_text, chunk_size=180)
        for record in attach_provenance(chunks, normalized["source"]):
            # Dedupe by id so overlapping source paths are safe to index.
            records.setdefault(record["id"], record)
    return list(records.values())


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description='Build local RAG index artifact')
    parser.add_argument('--curriculum-path', default='docs', help='Path to curriculum-like documents')
    parser.add_argument('--rubric-path', default='data/curated', help='Path to rubric documents')
    parser.add_argument('--template-path', default='data/curated', help='Path to template documents')
    parser.add_argument('--output', default='data/processed/rag_index.json', help='Output index JSON path')
    parser.add_argument(
        '--chroma-path',
        default=os.environ.get('RAG_CHROMA_PATH', 'data/processed/chroma'),
        help='On-disk Chroma persist directory (written alongside JSON)',
    )
    parser.add_argument(
        '--skip-chroma',
        action='store_true',
        help='Skip Chroma persistence (JSON-only ingest)',
    )
    args = parser.parse_args()

    documents = []
    documents.extend(load_curriculum_documents(args.curriculum_path))
    documents.extend(load_rubrics(args.rubric_path))
    documents.extend(load_templates(args.template_path))

    records = build_records(documents)

    if embedding_available():
        vectors = embed_texts([record["text"] for record in records])
        for record, vector in zip(records, vectors):
            if vector is not None:
                record["embedding"] = vector
        print(f'Embedded {sum(1 for r in records if "embedding" in r)} chunks (bge-small-en-v1.5)')
    else:
        print('fastembed not installed; index will support BM25/keyword retrieval only')

    saved = upsert_records(records, args.output)

    if not args.skip_chroma:
        try:
            chroma_count = persist_chroma(records, path=args.chroma_path)
            print(f'Chroma collection written: {chroma_count} docs -> {args.chroma_path}')
        except Exception as exc:
            print(f'Chroma persistence skipped ({exc}). JSON index still available at {args.output}')
            print(f'Default dense backend remains linear (RAG_DENSE_BACKEND=linear).')
    else:
        print(f'Chroma persistence skipped (--skip-chroma). Path would be {args.chroma_path or chroma_persist_path()}')

    print(f'Loaded {len(documents)} documents')
    print(f'Indexed {saved} chunks')
    print(f'Output: {args.output}')
