from src.domain.models import LessonRequest
from src.domain.templates import (
    parse_template_outline,
    resolve_template_headings,
    stub_content_for_heading,
)


def _request(**overrides) -> LessonRequest:
    defaults = dict(
        subject="Mathematics",
        grade_level="6",
        topic="Fractions",
        duration_minutes=45,
        learning_objectives=["Understand fractions"],
    )
    defaults.update(overrides)
    return LessonRequest(**defaults)


def test_parse_markdown_headings():
    text = "## Outcomes\nStudents will...\n\n## Teaching\n...\n\n## Exit ticket\n"
    assert parse_template_outline(text) == ["Outcomes", "Teaching", "Exit ticket"]


def test_parse_plain_list():
    text = "Warm-up\nCore Teaching\nAssessment\n"
    assert parse_template_outline(text) == ["Warm-up", "Core Teaching", "Assessment"]


def test_resolve_five_e_preset():
    headings = resolve_template_headings(_request(template_id="five_e"))
    assert headings[0] == "Engage"
    assert headings[-1] == "Evaluate"


def test_resolve_custom_paste():
    headings = resolve_template_headings(
        _request(
            template_id="custom",
            custom_template_text="## Prior knowledge\n## Main activity\n## Homework\n",
        )
    )
    assert headings == ["Prior knowledge", "Main activity", "Homework"]


def test_local_stub_covers_objectives():
    request = _request()
    content = stub_content_for_heading("Learning Objectives", request, "ctx")
    assert "Understand fractions" in content
