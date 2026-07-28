"""Lesson-plan structure presets and custom outline parsing.

Teachers/institutions often use different section layouts. Generation fills the
chosen headings so the draft matches their form instead of a single hard-coded
shape.
"""

from __future__ import annotations

import re
from typing import Optional

from src.domain.models import LessonRequest

# Preset id -> ordered section headings (used when template_id != "custom").
PRESET_TEMPLATES: dict[str, list[str]] = {
    "standard": [
        "Learning Objectives",
        "Warm-up",
        "Core Teaching",
        "Independent Practice",
        "Assessment and Closure",
        "Differentiation",
    ],
    "five_e": [
        "Engage",
        "Explore",
        "Explain",
        "Elaborate",
        "Evaluate",
    ],
    "gradual_release": [
        "Learning Objectives",
        "I Do (Model)",
        "We Do (Guided Practice)",
        "You Do (Independent Practice)",
        "Assessment",
    ],
    "short_review": [
        "Do Now",
        "Quick Review",
        "Guided Practice",
        "Exit Ticket",
    ],
}

DEFAULT_TEMPLATE_ID = "standard"


def parse_template_outline(text: str) -> list[str]:
    """Extract section headings from pasted template text.

    Accepts markdown ``##`` headings, or a simple one-heading-per-line list.
    """
    raw = (text or "").strip()
    if not raw:
        return []

    headings: list[str] = []
    if re.search(r"^#{1,4}\s+\S", raw, flags=re.MULTILINE):
        for match in re.finditer(r"^#{1,4}\s+(.+)$", raw, flags=re.MULTILINE):
            heading = match.group(1).strip()
            if heading:
                headings.append(heading)
        if headings:
            return headings

    for line in raw.splitlines():
        cleaned = line.strip()
        if not cleaned:
            continue
        cleaned = re.sub(r"^[-*•]\s+", "", cleaned)
        cleaned = re.sub(r"^#{1,4}\s+", "", cleaned)
        cleaned = cleaned.strip()
        if not cleaned or len(cleaned) > 100:
            continue
        # Skip obvious prose / helper lines from pasted school docs
        lower = cleaned.lower()
        if lower.startswith(("use this", "note:", "header", "allocate time")):
            continue
        headings.append(cleaned)

    return headings


def resolve_template_headings(request: LessonRequest) -> list[str]:
    """Return the section headings the generator must follow."""
    template_id = (request.template_id or DEFAULT_TEMPLATE_ID).strip().lower()
    if template_id == "custom":
        headings = parse_template_outline(request.custom_template_text or "")
        if headings:
            return headings
        return list(PRESET_TEMPLATES[DEFAULT_TEMPLATE_ID])

    if template_id in PRESET_TEMPLATES:
        return list(PRESET_TEMPLATES[template_id])

    # Unknown id: try custom text, else default
    headings = parse_template_outline(request.custom_template_text or "")
    if headings:
        return headings
    return list(PRESET_TEMPLATES[DEFAULT_TEMPLATE_ID])


def format_headings_for_prompt(headings: list[str]) -> str:
    return ", ".join(headings)


def stub_content_for_heading(
    heading: str,
    request: LessonRequest,
    context_line: str,
) -> str:
    """Lightweight local-provider content for one template section."""
    lower = heading.lower()
    objectives = ", ".join(request.learning_objectives) or f"Understand {request.topic}"
    teach_minutes = max(request.duration_minutes - 20, 8)

    if "objective" in lower or "outcome" in lower:
        return objectives
    if any(token in lower for token in ("warm", "engage", "do now", "hook", "bell")):
        return (
            f"Brief retrieval or hook for {request.topic} in {request.subject}; "
            "check prior knowledge and one common misconception."
        )
    if "explore" in lower:
        return (
            f"Students investigate {request.topic} with a short hands-on or discussion task "
            f"before formal instruction. {context_line}"
        )
    if "explain" in lower or "i do" in lower or "model" in lower:
        return (
            f"Teacher models {request.topic} with clear examples for about "
            f"{teach_minutes} minutes. {context_line}"
        )
    if "elaborate" in lower or "we do" in lower or "guided" in lower:
        return (
            f"Guided practice on {request.topic} with teacher feedback; "
            "students work with support before independent work."
        )
    if "you do" in lower or "independent" in lower or "practice" in lower:
        return (
            f"Students apply {request.topic} independently or in pairs while the teacher "
            "circulates and supports."
        )
    if any(token in lower for token in ("assess", "evaluat", "exit", "closure")):
        return (
            "Exit ticket or short check with items aligned to each learning objective; "
            "close with a one-sentence summary of key ideas."
        )
    if "differentiat" in lower or "scaffold" in lower or "extension" in lower:
        return (
            "Scaffolds for students needing support, core tasks for on-level learners, "
            "and an extension for advanced learners."
        )
    if "review" in lower:
        return f"Revisit key ideas for {request.topic} with quick examples and targeted questions."
    if "homework" in lower:
        return f"Short homework set reinforcing {request.topic}, linked to today's objectives."
    if "prior" in lower or "prerequisite" in lower:
        return f"Activate prior knowledge needed for {request.topic}."

    return (
        f"Address {request.topic} ({request.subject}, Grade {request.grade_level}) "
        f"in this phase. {context_line}"
    )


def describe_template(template_id: Optional[str]) -> str:
    tid = (template_id or DEFAULT_TEMPLATE_ID).strip().lower()
    labels = {
        "standard": "Standard period lesson",
        "five_e": "5E inquiry lesson",
        "gradual_release": "Gradual release (I do / We do / You do)",
        "short_review": "Short review lesson",
        "custom": "Custom school template",
    }
    return labels.get(tid, tid)
