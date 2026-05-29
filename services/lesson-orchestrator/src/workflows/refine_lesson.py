from uuid import uuid4

from src.adapters.storage.session_store import append_refinement_turn, get_refinement_history
from src.domain.models import LessonPlanSection, RefineRequest, RefineResponse


def refine_lesson(request: RefineRequest) -> RefineResponse:
    conversation_id = request.conversation_id or str(uuid4())
    normalized_input = request.refinement_input.strip()
    append_refinement_turn(conversation_id, normalized_input)
    history = get_refinement_history(conversation_id)

    updated_plan = request.lesson_plan.model_copy(deep=True)
    updated_plan.sections.append(
        LessonPlanSection(
            heading="Refinement Update",
            content=f"Teacher requested: {normalized_input}",
        )
    )

    return RefineResponse(
        lesson_plan=updated_plan,
        notes=["Refinement appended", "Re-run pedagogical review after refinement"],
        conversation_id=conversation_id,
        refinement_count=len(history),
    )
