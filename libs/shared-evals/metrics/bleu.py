def score_bleu(reference: str, generated: str) -> float:
    try:
        import sacrebleu

        return float(sacrebleu.sentence_bleu(generated, [reference]).score / 100.0)
    except ImportError:
        common = len(set(reference.split()) & set(generated.split()))
        total = max(len(generated.split()), 1)
        return common / total
