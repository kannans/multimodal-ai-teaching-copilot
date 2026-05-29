def score_sus(responses: list[int]) -> float:
    if len(responses) != 10:
        raise ValueError('SUS requires 10 responses')
    adjusted = []
    for idx, value in enumerate(responses, start=1):
        adjusted.append(value - 1 if idx % 2 else 5 - value)
    return sum(adjusted) * 2.5
