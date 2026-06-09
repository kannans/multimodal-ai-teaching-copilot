from src.dimensions._helpers import clamp_score, keyword_hits, plan_text, section_content


def score(lesson_plan) -> int:
    text = plan_text(lesson_plan)
    assessment = section_content(lesson_plan, "assessment", "exit ticket", "formative")
    keywords = ["assessment", "quiz", "exit ticket", "formative", "summative", "rubric", "check"]
    hits = keyword_hits(assessment or text, keywords)
    base = 5 + min(hits, 4)
    return clamp_score(base)
