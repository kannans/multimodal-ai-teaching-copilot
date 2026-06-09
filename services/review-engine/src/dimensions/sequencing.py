from src.dimensions._helpers import clamp_score, keyword_hits, plan_text


def score(lesson_plan) -> int:
    headings = [section.heading.lower() for section in lesson_plan.sections]
    text = plan_text(lesson_plan)
    sequence_keywords = ["warm-up", "warm up", "introduction", "core", "practice", "assessment", "closure"]
    hits = keyword_hits(" ".join(headings), sequence_keywords)
    section_bonus = min(len(lesson_plan.sections), 4)
    warm_before_assessment = 0
    if "warm-up" in headings or "warm up" in headings:
        assessment_idx = next((i for i, h in enumerate(headings) if "assessment" in h), len(headings))
        warm_idx = next((i for i, h in enumerate(headings) if "warm" in h), -1)
        if warm_idx >= 0 and warm_idx < assessment_idx:
            warm_before_assessment = 1
    base = 5 + min(hits, 3) + section_bonus // 2 + warm_before_assessment
    return clamp_score(base)
