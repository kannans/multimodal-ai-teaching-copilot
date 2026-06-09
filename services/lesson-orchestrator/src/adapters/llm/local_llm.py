from src.domain.models import LessonPlan, LessonPlanSection, LessonRequest


def refine_plan(lesson_plan: LessonPlan, refinement_input: str) -> LessonPlan:
    updated = lesson_plan.model_copy(deep=True)
    updated.sections.append(
        LessonPlanSection(
            heading="Refinement Update",
            content=f"Teacher requested: {refinement_input}",
        )
    )
    return updated


def generate_resources(lesson_plan: LessonPlan, resource_types: list[str]) -> list[dict[str, str]]:
    heading_text = " ".join(section.heading for section in lesson_plan.sections)
    quiz = (
        f"Quiz set for '{lesson_plan.title}': 1) Define the core concept. "
        "2) Solve one applied problem. 3) Reflect on a misconception."
    )
    activity = (
        f"Classroom activity: Pair students and create a mini-poster covering sections: {heading_text}."
    )
    worksheet = "Worksheet: three objective-linked problems with one extension challenge."

    resources: list[dict[str, str]] = []
    requested = resource_types or ["quiz", "activity", "worksheet"]
    if "quiz" in requested:
        resources.append({"type": "quiz", "content": quiz})
    if "activity" in requested:
        resources.append({"type": "activity", "content": activity})
    if "worksheet" in requested:
        resources.append({"type": "worksheet", "content": worksheet})
    return resources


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
