def score_cer(reference_chars: int, errors: int) -> float:
    return errors / max(reference_chars, 1)
