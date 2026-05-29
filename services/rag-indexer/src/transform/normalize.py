def normalize_metadata(document: dict) -> dict:
    normalized = document.copy()
    normalized.setdefault("language", "en")
    return normalized
