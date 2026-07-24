from src.adapters.llm.selector import generate_plan
from src.adapters.retrieval.local_retrieval import retrieve_context
from src.domain.models import Citation, GenerateResponse, LessonRequest
from src.workflows.document_understanding import extract_document_signals


def _append_reference_context(
    request: LessonRequest,
    context_snippets: list[str],
    citations: list[Citation],
) -> tuple[list[str], list[Citation]]:
    reference_text = request.reference_material_text.strip()
    if not reference_text:
        return context_snippets, citations

    signals = extract_document_signals(reference_text)
    updated_snippets = list(context_snippets)
    if signals["summary"]:
        updated_snippets.insert(0, f"Teacher reference summary: {signals['summary']}")
    if signals["keywords"]:
        updated_snippets.append(f"Teacher reference keywords: {signals['keywords']}")
    updated_snippets.append(reference_text[:1200])

    updated_citations = list(citations)
    updated_citations.append(Citation(id="REF-UPLOAD", source="teacher_reference_material"))
    return updated_snippets, updated_citations


def generate_lesson(request: LessonRequest) -> GenerateResponse:
    if request.skip_retrieval:
        # Naive-LLM baseline mode (see docs/dissertation/final-submission-plan.md
        # Phase A1): no curriculum grounding at all, not even the synthetic
        # fallback snippet, so the comparison against the RAG-grounded path is
        # honest about what the LLM has (or hasn't) been given.
        context_snippets: list[str] = []
        citations: list[Citation] = []
    else:
        context_snippets, citations = retrieve_context(request)
    context_snippets, citations = _append_reference_context(request, context_snippets, citations)
    lesson_plan = generate_plan(request, context_snippets)
    return GenerateResponse(lesson_plan=lesson_plan, citations=citations)
