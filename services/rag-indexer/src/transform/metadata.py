from pathlib import Path


def attach_provenance(chunks: list[str], source: str) -> list[dict]:
    source_name = Path(source).name
    return [
        {
            "id": f"{source_name}-{idx}",
            "source": source,
            "source_name": source_name,
            "chunk_index": idx,
            "text": chunk,
        }
        for idx, chunk in enumerate(chunks)
    ]
