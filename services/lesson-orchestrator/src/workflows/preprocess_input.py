from src.domain.models import PreprocessRequest, PreprocessResponse
from src.workflows.document_understanding import extract_document_signals


def _derive_intent(payload: PreprocessRequest) -> str:
    if payload.input_mode == "voice":
        return "Generate and refine lesson plan from voice command"
    if payload.input_mode == "document":
        return "Generate lesson plan grounded on uploaded reference material"
    return "Generate lesson plan from text request"


def _derive_context(payload: PreprocessRequest) -> str:
    signals = extract_document_signals(payload.reference_material_text or "")
    base_context = payload.text_input or payload.voice_transcript or ""
    if signals["summary"]:
        return f"{base_context} | doc_summary={signals['summary']}"
    return base_context


def _derive_constraints(payload: PreprocessRequest) -> list[str]:
    constraints = [item.strip() for item in payload.constraints if item.strip()]
    if payload.input_mode == "voice":
        constraints.append("Respect spoken command intent and preserve teacher language")

    signals = extract_document_signals(payload.reference_material_text or "")
    if signals["keywords"]:
        constraints.append(f"Prioritize document keywords: {signals['keywords']}")

    return constraints


def preprocess_teacher_input(payload: PreprocessRequest) -> PreprocessResponse:
    return PreprocessResponse(
        intent=_derive_intent(payload),
        context=_derive_context(payload),
        constraints=_derive_constraints(payload),
    )
