from src.adapters.llm import local_llm, ollama_llm
from src.adapters.llm.llm_config import llm_provider
from src.domain.models import LessonPlan, LessonRequest


def generate_plan(request: LessonRequest, context_snippets: list[str]) -> LessonPlan:
    if llm_provider() == "ollama":
        return ollama_llm.generate_plan(request, context_snippets)
    return local_llm.generate_plan(request, context_snippets)


def refine_plan(lesson_plan: LessonPlan, refinement_input: str) -> LessonPlan:
    if llm_provider() == "ollama":
        return ollama_llm.refine_plan(lesson_plan, refinement_input)
    return local_llm.refine_plan(lesson_plan, refinement_input)


def generate_resources(lesson_plan: LessonPlan, resource_types: list[str]) -> list[dict[str, str]]:
    if llm_provider() == "ollama":
        return ollama_llm.generate_resources(lesson_plan, resource_types)
    return local_llm.generate_resources(lesson_plan, resource_types)
