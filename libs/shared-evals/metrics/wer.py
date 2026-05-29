def score_wer(reference_words: int, errors: int) -> float:
    return errors / max(reference_words, 1)
