def score_bleu(reference: str, generated: str) -> float:
    common = len(set(reference.split()) & set(generated.split()))
    total = max(len(generated.split()), 1)
    return common / total
