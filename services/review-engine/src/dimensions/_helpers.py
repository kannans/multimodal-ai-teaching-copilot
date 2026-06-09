def plan_text(plan) -> str:
    parts = [plan.title]
    for section in plan.sections:
        parts.append(section.heading)
        parts.append(section.content)
    return " ".join(parts).lower()


def section_content(plan, *headings: str) -> str:
    normalized = {h.lower() for h in headings}
    chunks = []
    for section in plan.sections:
        if section.heading.lower() in normalized:
            chunks.append(section.content.lower())
    return " ".join(chunks)


def keyword_hits(text: str, keywords: list[str]) -> int:
    return sum(1 for keyword in keywords if keyword in text)


def clamp_score(value: int, minimum: int = 4, maximum: int = 10) -> int:
    return max(minimum, min(maximum, value))


def count_bloom_verbs(text: str) -> int:
    verbs = [
        "remember", "recall", "understand", "explain", "apply", "demonstrate",
        "analyze", "compare", "evaluate", "justify", "create", "design", "build",
    ]
    return keyword_hits(text, verbs)
