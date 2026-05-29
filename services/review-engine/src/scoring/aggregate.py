def aggregate(scores: dict[str, int]) -> float:
    return sum(scores.values()) / max(len(scores), 1)
