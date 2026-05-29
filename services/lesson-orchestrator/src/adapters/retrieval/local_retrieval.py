from src.domain.models import Citation, LessonRequest


def retrieve_context(request: LessonRequest) -> tuple[list[str], list[Citation]]:
    snippets = [
        f"Use grade {request.grade_level} curriculum-aligned examples for {request.subject}.",
        f"Prioritize topic progression for {request.topic} with age-appropriate activities.",
        "Include formative checks and inclusive participation strategies."
    ]

    citations = [
        Citation(id="CURR-001", source="Local curated curriculum pack"),
        Citation(id="RUBRIC-001", source="Pedagogical rubric v1")
    ]

    return snippets, citations
