def score_rouge(reference: str, generated: str) -> float:
    common = len(set(reference.split()) & set(generated.split()))
    total = max(len(reference.split()), 1)
    return common / total
