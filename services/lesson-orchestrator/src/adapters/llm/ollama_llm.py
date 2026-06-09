import json
import logging
import urllib.error
import urllib.request
from typing import Optional

from pydantic import ValidationError

from src.adapters.llm import local_llm
from src.adapters.llm.llm_config import llm_endpoint, llm_model, llm_timeout_seconds
from src.domain.models import LessonPlan, LessonPlanSection, LessonRequest

logger = logging.getLogger(__name__)

SYSTEM_PROMPT = (
    "You are an expert curriculum-aligned lesson planner. "
    "Respond with valid JSON only, no markdown fences."
)


def _lesson_plan_schema_hint() -> str:
    return (
        '{"title": "string", "sections": [{"heading": "string", "content": "string"}]}'
    )


def _chat_completion(user_prompt: str) -> Optional[str]:
    payload = {
        "model": llm_model(),
        "messages": [
            {"role": "system", "content": SYSTEM_PROMPT},
            {"role": "user", "content": user_prompt},
        ],
        "stream": False,
        "format": "json",
    }
    request = urllib.request.Request(
        f"{llm_endpoint()}/chat/completions",
        data=json.dumps(payload).encode("utf-8"),
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    try:
        with urllib.request.urlopen(request, timeout=llm_timeout_seconds()) as response:
            body = json.loads(response.read().decode("utf-8"))
        return body["choices"][0]["message"]["content"]
    except (urllib.error.URLError, urllib.error.HTTPError, KeyError, json.JSONDecodeError, TimeoutError) as exc:
        logger.warning("Ollama request failed: %s", exc)
        return None


def _parse_lesson_plan(raw: str) -> Optional[LessonPlan]:
    try:
        data = json.loads(raw)
        return LessonPlan.model_validate(data)
    except (json.JSONDecodeError, ValidationError, TypeError) as exc:
        logger.warning("Failed to parse lesson plan JSON: %s", exc)
        return None


def _build_generate_prompt(request: LessonRequest, context_snippets: list[str]) -> str:
    context_block = "\n".join(f"- {snippet}" for snippet in context_snippets) or "- Follow curriculum standards."
    objectives = ", ".join(request.learning_objectives)
    return (
        f"Create a lesson plan as JSON matching this schema: {_lesson_plan_schema_hint()}\n\n"
        f"Subject: {request.subject}\n"
        f"Grade: {request.grade_level}\n"
        f"Topic: {request.topic}\n"
        f"Duration minutes: {request.duration_minutes}\n"
        f"Learning objectives: {objectives}\n"
        f"Language: {request.language}\n\n"
        f"Retrieved curriculum context:\n{context_block}\n\n"
        "Include sections: Learning Objectives, Warm-up, Core Teaching, Assessment. "
        "Ground content in the retrieved context where relevant."
    )


def generate_plan(request: LessonRequest, context_snippets: list[str]) -> LessonPlan:
    raw = _chat_completion(_build_generate_prompt(request, context_snippets))
    if raw:
        plan = _parse_lesson_plan(raw)
        if plan and plan.sections:
            return plan
    return local_llm.generate_plan(request, context_snippets)


def _plan_to_text(plan: LessonPlan) -> str:
    parts = [f"Title: {plan.title}"]
    for section in plan.sections:
        parts.append(f"## {section.heading}\n{section.content}")
    return "\n\n".join(parts)


def refine_plan(lesson_plan: LessonPlan, refinement_input: str) -> LessonPlan:
    prompt = (
        f"Revise this lesson plan based on the teacher's request. "
        f"Return JSON matching: {_lesson_plan_schema_hint()}\n\n"
        f"Current plan:\n{_plan_to_text(lesson_plan)}\n\n"
        f"Teacher refinement request: {refinement_input}\n\n"
        "Integrate the request naturally into the plan sections. Keep all existing sections unless "
        "the teacher explicitly asks to remove them."
    )
    raw = _chat_completion(prompt)
    if raw:
        plan = _parse_lesson_plan(raw)
        if plan and plan.sections:
            return plan

    updated = lesson_plan.model_copy(deep=True)
    updated.sections.append(
        LessonPlanSection(
            heading="Refinement Update",
            content=f"Teacher requested: {refinement_input}",
        )
    )
    return updated


def generate_resources(lesson_plan: LessonPlan, resource_types: list[str]) -> list[dict[str, str]]:
    requested = resource_types or ["quiz", "activity", "worksheet"]
    prompt = (
        "Generate teaching resources for this lesson plan. "
        'Return JSON: {"resources": [{"type": "quiz|activity|worksheet", "content": "string"}]}\n\n'
        f"Lesson plan:\n{_plan_to_text(lesson_plan)}\n\n"
        f"Requested resource types: {', '.join(requested)}"
    )
    raw = _chat_completion(prompt)
    if raw:
        try:
            data = json.loads(raw)
            resources = data.get("resources", [])
            if isinstance(resources, list) and resources:
                return [
                    {"type": str(item["type"]), "content": str(item["content"])}
                    for item in resources
                    if "type" in item and "content" in item
                ]
        except (json.JSONDecodeError, TypeError, KeyError) as exc:
            logger.warning("Failed to parse resources JSON: %s", exc)

    return local_llm.generate_resources(lesson_plan, requested)
