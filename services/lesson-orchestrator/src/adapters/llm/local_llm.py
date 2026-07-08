from typing import Optional

from src.domain.models import LessonPlan, LessonPlanSection, LessonRequest

REFINEMENT_META_HEADING = "refinement update"

FAST_REFINEMENT_KEYWORDS = (
    "collaborative",
    "group",
    "peer",
    "interactive",
    "hands-on",
    "activity",
    "differentiat",
    "scaffold",
    "extension",
    "mixed-ability",
    "unique needs",
    "capabilities",
)


def supports_heuristic_refinement(refinement_input: str) -> bool:
    lower = refinement_input.strip().lower()
    return any(keyword in lower for keyword in FAST_REFINEMENT_KEYWORDS)


def _strip_meta_sections(plan: LessonPlan) -> LessonPlan:
    cleaned = plan.model_copy(deep=True)
    cleaned.sections = [
        section
        for section in cleaned.sections
        if section.heading.strip().lower() != REFINEMENT_META_HEADING
    ]
    return cleaned


def _find_section_index(plan: LessonPlan, *headings: str) -> Optional[int]:
    targets = {heading.lower() for heading in headings}
    for index, section in enumerate(plan.sections):
        if section.heading.strip().lower() in targets:
            return index
    return None


def _insert_before_assessment(plan: LessonPlan, section: LessonPlanSection) -> None:
    assessment_index = _find_section_index(plan, "assessment", "assessment and closure")
    if assessment_index is None:
        plan.sections.append(section)
        return
    plan.sections.insert(assessment_index, section)


def refine_plan(lesson_plan: LessonPlan, refinement_input: str) -> LessonPlan:
    updated = _strip_meta_sections(lesson_plan)
    request = refinement_input.strip()
    lower = request.lower()

    if any(
        keyword in lower
        for keyword in ("collaborative", "group", "peer", "interactive", "hands-on", "activity")
    ):
        section = LessonPlanSection(
            heading="Collaborative Classroom Activity",
            content=(
                "Students work in small groups to apply the lesson concept through a shared task. "
                f"Teacher guidance: {request}"
            ),
        )
        existing = _find_section_index(updated, "collaborative classroom activity")
        if existing is not None:
            updated.sections[existing] = section
        else:
            _insert_before_assessment(updated, section)
        return updated

    if any(
        keyword in lower
        for keyword in ("differentiat", "scaffold", "extension", "mixed-ability", "unique needs", "capabilities")
    ):
        section = LessonPlanSection(
            heading="Differentiation",
            content=(
                "Provide scaffolds for learners who need support, core practice for on-level students, "
                f"and an extension task for advanced learners. {request}"
            ),
        )
        existing = _find_section_index(updated, "differentiation")
        if existing is not None:
            updated.sections[existing] = section
        else:
            _insert_before_assessment(updated, section)
        return updated

    core_index = _find_section_index(updated, "core teaching", "instruction", "main activity")
    if core_index is not None:
        updated.sections[core_index].content = (
            f"{updated.sections[core_index].content.rstrip()}\n\nTeacher refinement: {request}"
        )
        return updated

    _insert_before_assessment(
        updated,
        LessonPlanSection(heading="Instructional Enhancement", content=request),
    )
    return updated


def generate_resources(lesson_plan: LessonPlan, resource_types: list[str]) -> list[dict[str, str]]:
    heading_text = " ".join(section.heading for section in lesson_plan.sections)
    quiz = (
        f"Quiz set for '{lesson_plan.title}': 1) Define the core concept. "
        "2) Solve one applied problem. 3) Reflect on a misconception."
    )
    activity = (
        f"Classroom activity: Pair students and create a mini-poster covering sections: {heading_text}."
    )
    worksheet = "Worksheet: three objective-linked problems with one extension challenge."

    resources: list[dict[str, str]] = []
    requested = resource_types or ["quiz", "activity", "worksheet"]
    if "quiz" in requested:
        resources.append({"type": "quiz", "content": quiz})
    if "activity" in requested:
        resources.append({"type": "activity", "content": activity})
    if "worksheet" in requested:
        resources.append({"type": "worksheet", "content": worksheet})
    return resources


def generate_plan(request: LessonRequest, context_snippets: list[str]) -> LessonPlan:
    context_line = context_snippets[0] if context_snippets else "Follow curriculum standards and clear sequencing."
    title = f"{request.topic} Lesson Plan - Grade {request.grade_level}"

    sections = [
        LessonPlanSection(
            heading="Learning Objectives",
            content=", ".join(request.learning_objectives),
        ),
        LessonPlanSection(
            heading="Warm-up",
            content=f"5-minute retrieval practice in {request.subject}; quick misconception check.",
        ),
        LessonPlanSection(
            heading="Core Teaching",
            content=(
                f"Teach {request.topic} with concrete examples and guided practice for "
                f"{max(request.duration_minutes - 20, 10)} minutes. {context_line}"
            ),
        ),
        LessonPlanSection(
            heading="Assessment",
            content="Run an exit ticket with three objective-linked questions.",
        ),
    ]

    return LessonPlan(title=title, sections=sections)
