def attach_provenance(chunks: list[str], source: str) -> list[dict]:
    return [{"id": f"{source}-{idx}", "source": source, "text": chunk} for idx, chunk in enumerate(chunks)]
