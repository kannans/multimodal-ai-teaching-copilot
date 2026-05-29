from src.domain.models import LessonPlanSection, RefineRequest, RefineResponse


def refine_lesson(request: RefineRequest) -> RefineResponse:
    updated_plan = request.lesson_plan.model_copy(deep=True)
    updated_plan.sections.append(
        LessonPlanSection(
            heading="Refinement Update",
            content=f"Teacher requested: {request.refinement_input.strip()}",
        )
    )

    return RefineResponse(
        lesson_plan=updated_plan,
        notes=["Refinement appended", "Re-run pedagogical review after refinement"],
    )
