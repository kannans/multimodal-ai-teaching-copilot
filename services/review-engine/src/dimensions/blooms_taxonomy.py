from src.dimensions._helpers import clamp_score, count_bloom_verbs, plan_text


def score(lesson_plan) -> int:
    text = plan_text(lesson_plan)
    verb_count = count_bloom_verbs(text)
    base = 5 + min(verb_count, 4)
    return clamp_score(base)
