from src.domain.models import LessonPlan, LessonPlanSection, LessonRequest


def generate_plan(request: LessonRequest, context_snippets: list[str]) -> LessonPlan:
    context_line = context_snippets[0] if context_snippets else "Follow curriculum standards and clear sequencing."
    title = f"{request.topic} Lesson Plan - Grade {request.grade_level}"

    sections = [
        LessonPlanSection(
            heading="Learning Objectives",
            content=", ".join(request.learning_objectives),
        ),
        LessonPlanSection(
            heading="Warm-up",
            content=f"5-minute retrieval practice in {request.subject}; quick misconception check.",
        ),
        LessonPlanSection(
            heading="Core Teaching",
            content=(
                f"Teach {request.topic} with concrete examples and guided practice for "
                f"{max(request.duration_minutes - 20, 10)} minutes. {context_line}"
            ),
        ),
        LessonPlanSection(
            heading="Assessment",
            content="Run an exit ticket with three objective-linked questions.",
        ),
    ]

    return LessonPlan(title=title, sections=sections)
