from uuid import uuid4

from src.adapters.llm.selector import refine_plan
from src.adapters.storage.session_store import append_refinement_turn, get_refinement_history
from src.domain.models import RefineRequest, RefineResponse


def refine_lesson(request: RefineRequest) -> RefineResponse:
    conversation_id = request.conversation_id or str(uuid4())
    normalized_input = request.refinement_input.strip()
    append_refinement_turn(conversation_id, normalized_input)
    history = get_refinement_history(conversation_id)

    updated_plan = refine_plan(request.lesson_plan, normalized_input)

    return RefineResponse(
        lesson_plan=updated_plan,
        notes=["Refinement integrated into lesson plan", "Re-run pedagogical review after refinement"],
        conversation_id=conversation_id,
        refinement_count=len(history),
    )
