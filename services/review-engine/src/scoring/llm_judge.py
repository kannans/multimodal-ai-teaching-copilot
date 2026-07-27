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
    schema = "{" + ", ".join(
        f'"{dim}": {{"score": 1-10, "reason": "string", "suggestion": "string"}}' for dim in DIMENSIONS
    ) + "}"
    return (
        f"Score this lesson plan on these dimensions: {dimension_list}.\n\n"
        f"Lesson plan:\n{_plan_text(lesson_plan)}\n\n"
        "For each dimension provide a score (1-10), a short reason, and a specific, "
        "actionable suggestion that references this plan's actual content.\n"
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


# Judge prose is bounded so a runaway response cannot bloat the payload, but the
# bound is applied at a word boundary: a mid-word cut reads as a defect to the
# teacher, and these strings are shown verbatim in the review panel.
JUDGE_TEXT_LIMIT = 400


def _clip(text: str, limit: int = JUDGE_TEXT_LIMIT) -> str:
    text = str(text).strip()
    if len(text) <= limit:
        return text
    window = text[:limit]
    for boundary in (". ", "; ", ", "):
        cut = window.rfind(boundary)
        if cut > limit // 2:
            return window[: cut + 1].rstrip()
    cut = window.rfind(" ")
    return (window[:cut] if cut > 0 else window).rstrip() + "\u2026"


def _parse_scorecard(raw: str) -> Optional[dict]:
    try:
        data = json.loads(raw)
    except json.JSONDecodeError:
        return None

    scores = {}
    reasons = {}
    suggestions = {}
    for dimension in DIMENSIONS:
        entry = data.get(dimension)
        if not isinstance(entry, dict) or "score" not in entry:
            return None
        try:
            score = int(round(float(entry["score"])))
        except (TypeError, ValueError):
            return None
        scores[dimension] = max(1, min(10, score))
        reasons[dimension] = _clip(entry.get("reason", ""))
        suggestions[dimension] = _clip(entry.get("suggestion", ""))

    return {"scores": scores, "reasons": reasons, "suggestions": suggestions}


def judge_available() -> bool:
    return llm_provider() == "ollama"


JUDGE_MAX_ATTEMPTS = 3


def judge_plan(lesson_plan) -> Optional[dict]:
    """Return {"scores": {...}, "reasons": {...}, "suggestions": {...}} or None.

    Retries a few times because LLM JSON output is non-deterministic and may be
    malformed on a given attempt. Returns None only when the provider is
    unavailable or every attempt fails to parse, so callers can fall back to
    heuristic scoring/suggestions.
    """
    if not judge_available():
        return None

    prompt = _build_prompt(lesson_plan)
    for attempt in range(JUDGE_MAX_ATTEMPTS):
        raw = _chat_completion(prompt)
        if raw is not None:
            parsed = _parse_scorecard(raw)
            if parsed is not None:
                return parsed
        logger.info("LLM judge attempt %d/%d did not parse", attempt + 1, JUDGE_MAX_ATTEMPTS)
    return None


def build_suggestions(judged: dict, limit: int = 3) -> list[str]:
    """Top actionable suggestions from the LLM judge, lowest-scoring dimensions first."""
    scores = judged.get("scores", {})
    suggestions = judged.get("suggestions", {})
    ranked = sorted(scores.items(), key=lambda item: item[1])

    result: list[str] = []
    for dimension, score in ranked:
        if score >= 8:
            continue
        text = suggestions.get(dimension, "").strip()
        if text and text not in result:
            result.append(text)
        if len(result) >= limit:
            break
    return result
