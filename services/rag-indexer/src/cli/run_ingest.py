import argparse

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

    print(f'Loaded {len(documents)} documents')
    print(f'Indexed {saved} chunks')
    print(f'Output: {args.output}')
