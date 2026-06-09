def score_rouge_l(reference: str, generated: str) -> float:
    try:
        from rouge_score import rouge_scorer

        scorer = rouge_scorer.RougeScorer(["rougeL"], use_stemmer=True)
        scores = scorer.score(reference, generated)
        return float(scores["rougeL"].fmeasure)
    except ImportError:
        common = len(set(reference.split()) & set(generated.split()))
        total = max(len(reference.split()), 1)
        return common / total
