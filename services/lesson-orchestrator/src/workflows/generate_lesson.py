from src.domain.models import Citation, GenerateResponse, LessonPlan, LessonPlanSection, LessonRequest


def generate_lesson(request: LessonRequest) -> GenerateResponse:
    title = f"{request.topic} Lesson Plan - Grade {request.grade_level}"

    sections = [
        LessonPlanSection(
            heading="Learning Objectives",
            content=", ".join(request.learning_objectives),
        ),
        LessonPlanSection(
            heading="Warm-up",
            content=f"5-minute recap activity on prior {request.subject} concepts.",
        ),
        LessonPlanSection(
            heading="Core Teaching",
            content=(
                f"Introduce {request.topic} with examples, then guided practice for "
                f"{max(request.duration_minutes - 20, 10)} minutes."
            ),
        ),
        LessonPlanSection(
            heading="Assessment",
            content="Use 3 exit-ticket questions aligned to objectives.",
        ),
    ]

    citations = [
        Citation(id="CURR-001", source="Local curated curriculum pack"),
        Citation(id="RUBRIC-001", source="Pedagogical rubric v1"),
    ]

    return GenerateResponse(lesson_plan=LessonPlan(title=title, sections=sections), citations=citations)
