from src.dimensions._helpers import clamp_score, keyword_hits, plan_text, section_content


def score(lesson_plan) -> int:
    text = plan_text(lesson_plan)
    objectives = section_content(lesson_plan, "learning objectives", "objectives")
    objective_keywords = ["objective", "outcome", "students will", "learners will", "by the end"]
    hits = keyword_hits(objectives or text, objective_keywords)
    base = 5 + min(hits, 3) + (1 if len(objectives.split()) >= 8 else 0)
    return clamp_score(base)
