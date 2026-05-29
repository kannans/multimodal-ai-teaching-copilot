def hybrid_search(query: str) -> list[dict]:
    return [{"query": query, "score": 1.0, "source": "hybrid"}]
