from src.dimensions._helpers import clamp_score, keyword_hits, plan_text


def score(lesson_plan) -> int:
    text = plan_text(lesson_plan)
    keywords = [
        "activity", "discussion", "collaborate", "group", "interactive", "engage",
        "pair", "peer", "hands-on", "game", "role-play",
    ]
    hits = keyword_hits(text, keywords)
    base = 5 + min(hits, 4)
    return clamp_score(base)
