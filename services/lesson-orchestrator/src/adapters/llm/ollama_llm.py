import json
import logging
import re
import urllib.error
import urllib.request
from typing import Any, Optional

from pydantic import ValidationError

from src.adapters.llm import local_llm
from src.adapters.llm.llm_config import llm_endpoint, llm_model, llm_timeout_seconds
from src.domain.models import LessonPlan, LessonPlanSection, LessonRequest
from src.domain.templates import format_headings_for_prompt, resolve_template_headings

logger = logging.getLogger(__name__)

SYSTEM_PROMPT = (
    "You are an expert curriculum-aligned lesson planner. "
    "Return exactly one JSON object. No markdown fences, no commentary. "
    "Every section content value must be plain prose text only — never nested JSON, "
    "never arrays, never objects inside content."
)

EXAMPLE_LESSON_PLAN_JSON = (
    '{"title": "Fractions Lesson - Grade 6", "sections": ['
    '{"heading": "Learning Objectives", "content": "Students understand fractions as parts of a whole."}, '
    '{"heading": "Warm-up", "content": "5-minute review using fraction strips."}, '
    '{"heading": "Core Teaching", "content": "Guided practice comparing fractions for 25 minutes."}, '
    '{"heading": "Assessment", "content": "Exit ticket with three objective-linked questions."}'
    "]}"
)


def _lesson_plan_schema_hint() -> str:
    return '{"title": "string", "sections": [{"heading": "string", "content": "plain text string"}]}'


def _strip_markdown_fences(raw: str) -> str:
    text = raw.strip()
    if text.startswith("```"):
        text = re.sub(r"^```(?:json)?\s*", "", text)
        text = re.sub(r"\s*```$", "", text)
    return text.strip()


def _coerce_text(value: Any) -> str:
    if value is None:
        return ""
    if isinstance(value, str):
        return value.strip()
    if isinstance(value, list):
        return "\n".join(part for part in (_coerce_text(item) for item in value) if part)
    if isinstance(value, dict):
        lines = []
        for key, item in value.items():
            text = _coerce_text(item)
            if text:
                lines.append(f"{key}: {text}")
        return "\n".join(lines)
    return str(value).strip()


def _normalize_lesson_plan_dict(data: Any) -> Optional[LessonPlan]:
    if not isinstance(data, dict):
        return None

    title = _coerce_text(data.get("title"))
    sections_raw = data.get("sections")
    if not title or not isinstance(sections_raw, list):
        return None

    sections: list[LessonPlanSection] = []
    for item in sections_raw:
        if not isinstance(item, dict):
            continue
        heading = _coerce_text(item.get("heading"))
        content = _coerce_text(item.get("content"))
        if heading and content:
            sections.append(LessonPlanSection(heading=heading, content=content))

    if not sections:
        return None

    return LessonPlan(title=title, sections=sections)


def _chat_completion(user_prompt: str) -> Optional[str]:
    payload = {
        "model": llm_model(),
        "messages": [
            {"role": "system", "content": SYSTEM_PROMPT},
            {"role": "user", "content": user_prompt},
        ],
        "stream": False,
        "format": "json",
        "options": {
            "temperature": 0.2,
            "num_predict": 2048,
        },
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
    except urllib.error.HTTPError as exc:
        if exc.code == 404:
            logger.warning(
                "Ollama request failed: model %r not found (HTTP 404). "
                "Run `ollama list` and set LLM_MODEL in .env to an installed model.",
                llm_model(),
            )
        else:
            logger.warning("Ollama request failed: HTTP %s", exc.code)
        return None
    except (urllib.error.URLError, KeyError, json.JSONDecodeError, TimeoutError) as exc:
        logger.warning("Ollama request failed: %s", exc)
        return None


def _parse_lesson_plan(raw: str) -> Optional[LessonPlan]:
    cleaned = _strip_markdown_fences(raw)
    try:
        data = json.loads(cleaned)
        plan = _normalize_lesson_plan_dict(data)
        if plan:
            return plan
    except (json.JSONDecodeError, ValidationError, TypeError) as exc:
        logger.warning("Failed to parse lesson plan JSON: %s", exc)
        logger.warning("Raw output was: %s", raw[:2000])

    return None


def _truncate_context(snippets: list[str], max_chars: int = 1200) -> list[str]:
    trimmed: list[str] = []
    remaining = max_chars
    for snippet in snippets:
        text = snippet.strip()
        if not text or remaining <= 0:
            continue
        if len(text) > remaining:
            text = text[:remaining].rstrip() + "..."
        trimmed.append(text)
        remaining -= len(text)
    return trimmed


def _build_generate_prompt(request: LessonRequest, context_snippets: list[str], *, simple: bool = False) -> str:
    context_block = "\n".join(f"- {snippet}" for snippet in _truncate_context(context_snippets)) or (
        "- Follow curriculum standards."
    )
    objectives = ", ".join(request.learning_objectives)
    headings = resolve_template_headings(request)
    required_sections = format_headings_for_prompt(headings)
    base = (
        f"Subject: {request.subject}\n"
        f"Grade: {request.grade_level}\n"
        f"Topic: {request.topic}\n"
        f"Duration minutes: {request.duration_minutes}\n"
        f"Learning objectives: {objectives}\n"
        f"Language: {request.language}\n\n"
        f"Curriculum context (use where relevant):\n{context_block}\n\n"
        f"Required sections (use these exact headings, in this order): {required_sections}.\n"
        "Do not invent extra top-level sections unless needed for safety; fill the required ones.\n"
        f"Schema: {_lesson_plan_schema_hint()}\n"
        f"Example output:\n{EXAMPLE_LESSON_PLAN_JSON}"
    )
    if simple:
        return (
            "Create a concise lesson plan. Keep each section content to 2-4 sentences of plain text.\n\n"
            + base
        )
    return "Create a lesson plan as JSON.\n\n" + base


def generate_plan(request: LessonRequest, context_snippets: list[str]) -> LessonPlan:
    for simple in (False, True):
        raw = _chat_completion(_build_generate_prompt(request, context_snippets, simple=simple))
        if not raw:
            continue
        plan = _parse_lesson_plan(raw)
        if plan and plan.sections:
            if simple:
                logger.info("Lesson plan parsed successfully on simplified retry prompt")
            return plan

    logger.warning("Ollama returned unusable lesson plan JSON; falling back to local template")
    return local_llm.generate_plan(request, context_snippets)


def _plan_to_text(plan: LessonPlan) -> str:
    parts = [f"Title: {plan.title}"]
    for section in plan.sections:
        parts.append(f"## {section.heading}\n{section.content}")
    return "\n\n".join(parts)


def refine_plan(lesson_plan: LessonPlan, refinement_input: str) -> LessonPlan:
    if local_llm.supports_heuristic_refinement(refinement_input):
        logger.info("Using fast heuristic refinement (skipping Ollama)")
        return local_llm.refine_plan(lesson_plan, refinement_input)

    prompt = (
        f"Revise this lesson plan based on the teacher's request.\n"
        f"Return JSON only. Each section content must be plain text, not nested JSON.\n"
        f"Schema: {_lesson_plan_schema_hint()}\n"
        f"Example:\n{EXAMPLE_LESSON_PLAN_JSON}\n\n"
        f"Current plan:\n{_plan_to_text(lesson_plan)}\n\n"
        f"Teacher refinement request: {refinement_input}\n\n"
        "Keep all existing sections unless the teacher explicitly asks to remove them."
    )
    for simple in (True,):
        user_prompt = prompt
        if simple:
            user_prompt = (
                "Keep the revision concise. Use 2-4 plain-text sentences per section.\n\n" + prompt
            )
        raw = _chat_completion(user_prompt)
        if not raw:
            continue
        plan = _parse_lesson_plan(raw)
        if plan and plan.sections:
            return plan

    return local_llm.refine_plan(lesson_plan, refinement_input)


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
            logger.warning("Raw resources output was: %s", raw)

    return local_llm.generate_resources(lesson_plan, requested)
