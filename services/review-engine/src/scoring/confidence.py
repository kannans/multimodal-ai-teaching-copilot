def confidence(scores: dict[str, int]) -> float:
    avg = sum(scores.values()) / max(len(scores), 1)
    return min(1.0, avg / 10)
