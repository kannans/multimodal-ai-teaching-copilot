from src.domain.models import RefineRequest, RefineResponse


def refine_lesson(request: RefineRequest) -> RefineResponse:
    updated_plan = request.lesson_plan.model_copy(deep=True)
    updated_plan.sections.append(
        {
            "heading": "Refinement Update",
            "content": f"Teacher requested: {request.refinement_input}",
        }
    )

    return RefineResponse(
        lesson_plan=updated_plan,
        notes=["Refinement appended", "Re-run pedagogical review after refinement"],
    )
