"""LLM-as-judge pedagogical scoring, run alongside the heuristic dimension scorers.

Uses the same Ollama chat-completions endpoint as the lesson orchestrator.
Returns None when the LLM provider is unavailable or the response cannot be
parsed, so callers can fall back to heuristic-only scoring without failing
the request.
"""

import json
import logging
import urllib.error
import urllib.request
from typing import Optional

from src.adapters.llm_config import llm_endpoint, llm_model, llm_provider, llm_timeout_seconds

logger = logging.getLogger(__name__)

DIMENSIONS = [
    "objective_clarity",
    "curriculum_alignment",
    "blooms_taxonomy",
    "learner_engagement",
    "assessment_readiness",
    "inclusiveness",
    "sequencing",
]

SYSTEM_PROMPT = (
    "You are an expert instructional coach scoring a lesson plan. "
    "Score each dimension from 1 (poor) to 10 (excellent). "
    "Respond with valid JSON only, no markdown fences, no commentary."
)


def _plan_text(lesson_plan) -> str:
    parts = [f"Title: {lesson_plan.title}"]
    for section in lesson_plan.sections:
        parts.append(f"## {section.heading}\n{section.content}")
    return "\n\n".join(parts)


def _build_prompt(lesson_plan) -> str:
    dimension_list = ", ".join(DIMENSIONS)
    schema = "{" + ", ".join(f'"{dim}": {{"score": 1-10, "reason": "string"}}' for dim in DIMENSIONS) + "}"
    return (
        f"Score this lesson plan on these dimensions: {dimension_list}.\n\n"
        f"Lesson plan:\n{_plan_text(lesson_plan)}\n\n"
        f"Return JSON exactly matching this shape:\n{schema}"
    )


def _chat_completion(prompt: str) -> Optional[str]:
    payload = {
        "model": llm_model(),
        "messages": [
            {"role": "system", "content": SYSTEM_PROMPT},
            {"role": "user", "content": prompt},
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
        logger.warning("LLM judge request failed: %s", exc)
        return None


def _parse_scorecard(raw: str) -> Optional[dict]:
    try:
        data = json.loads(raw)
    except json.JSONDecodeError:
        return None

    scores = {}
    reasons = {}
    for dimension in DIMENSIONS:
        entry = data.get(dimension)
        if not isinstance(entry, dict) or "score" not in entry:
            return None
        try:
            score = int(round(float(entry["score"])))
        except (TypeError, ValueError):
            return None
        scores[dimension] = max(1, min(10, score))
        reasons[dimension] = str(entry.get("reason", ""))[:200]

    return {"scores": scores, "reasons": reasons}


def judge_available() -> bool:
    return llm_provider() == "ollama"


def judge_plan(lesson_plan) -> Optional[dict]:
    """Return {"scores": {...}, "reasons": {...}} or None when unavailable/unparseable."""
    if not judge_available():
        return None

    raw = _chat_completion(_build_prompt(lesson_plan))
    if raw is None:
        return None

    return _parse_scorecard(raw)
