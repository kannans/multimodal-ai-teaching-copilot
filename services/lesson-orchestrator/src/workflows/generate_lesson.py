from src.adapters.llm.local_llm import generate_plan
from src.adapters.retrieval.local_retrieval import retrieve_context
from src.domain.models import GenerateResponse, LessonRequest


def generate_lesson(request: LessonRequest) -> GenerateResponse:
    context_snippets, citations = retrieve_context(request)
    lesson_plan = generate_plan(request, context_snippets)
    return GenerateResponse(lesson_plan=lesson_plan, citations=citations)
