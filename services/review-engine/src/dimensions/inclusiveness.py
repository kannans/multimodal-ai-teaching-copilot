from src.dimensions._helpers import clamp_score, keyword_hits, plan_text


def score(lesson_plan) -> int:
    text = plan_text(lesson_plan)
    keywords = [
        "differentiat", "scaffold", "inclusive", "accessibility", "support",
        "mixed ability", "ell", "special needs", "accommodation",
    ]
    hits = keyword_hits(text, keywords)
    base = 4 + min(hits, 5)
    return clamp_score(base)
