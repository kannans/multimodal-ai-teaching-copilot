import os
import sys
from types import SimpleNamespace

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

from src.dimensions import (  # noqa: E402
    assessment_readiness,
    blooms_taxonomy,
    curriculum_alignment,
    inclusiveness,
    learner_engagement,
    objective_clarity,
    sequencing,
)
from src.scoring.aggregate import aggregate  # noqa: E402
from src.scoring.confidence import confidence  # noqa: E402
from src.scoring.suggestions import build_suggestions  # noqa: E402


def _section(heading, content):
    return SimpleNamespace(heading=heading, content=content)


def _plan(title, sections):
    return SimpleNamespace(title=title, sections=sections)


STRONG_PLAN = _plan(
    "Fractions Lesson Plan",
    [
        _section(
            "Learning Objectives",
            "Students will compare and analyze fractions using visual models by the end of class.",
        ),
        _section("Warm-up", "Quick misconception check aligned to grade 6 curriculum standards."),
        _section(
            "Core Teaching",
            "Collaborative group activity with peer discussion; differentiated scaffolding for mixed ability learners.",
        ),
        _section("Assessment", "Exit ticket quiz with a formative rubric check."),
    ],
)

WEAK_PLAN = _plan("Untitled", [_section("Notes", "Talk about fractions.")])


def test_objective_clarity_rewards_measurable_objectives():
    assert objective_clarity.score(STRONG_PLAN) > objective_clarity.score(WEAK_PLAN)


def test_curriculum_alignment_rewards_standards_language():
    assert curriculum_alignment.score(STRONG_PLAN) > curriculum_alignment.score(WEAK_PLAN)


def test_blooms_taxonomy_rewards_higher_order_verbs():
    assert blooms_taxonomy.score(STRONG_PLAN) > blooms_taxonomy.score(WEAK_PLAN)


def test_learner_engagement_rewards_collaborative_activities():
    assert learner_engagement.score(STRONG_PLAN) > learner_engagement.score(WEAK_PLAN)


def test_assessment_readiness_rewards_formative_checks():
    assert assessment_readiness.score(STRONG_PLAN) > assessment_readiness.score(WEAK_PLAN)


def test_inclusiveness_rewards_differentiation_language():
    assert inclusiveness.score(STRONG_PLAN) > inclusiveness.score(WEAK_PLAN)


def test_sequencing_rewards_structured_sections():
    assert sequencing.score(STRONG_PLAN) > sequencing.score(WEAK_PLAN)


def test_all_dimension_scores_within_bounds():
    for scorer in (
        objective_clarity,
        curriculum_alignment,
        blooms_taxonomy,
        learner_engagement,
        assessment_readiness,
        inclusiveness,
        sequencing,
    ):
        assert 1 <= scorer.score(STRONG_PLAN) <= 10
        assert 1 <= scorer.score(WEAK_PLAN) <= 10


def test_aggregate_computes_mean():
    assert aggregate({"a": 6, "b": 8, "c": 10}) == 8.0


def test_aggregate_handles_empty_scores():
    assert aggregate({}) == 0


def test_confidence_scales_with_average():
    assert confidence({"a": 10, "b": 10}) == 1.0
    assert confidence({"a": 5, "b": 5}) == 0.5


def test_build_suggestions_skips_high_scores():
    suggestions = build_suggestions({dim: 9 for dim in ["objective_clarity", "sequencing"]})
    assert suggestions == ["Maintain the current structure and add one extension task for advanced learners."]


def test_build_suggestions_prioritizes_lowest_scores():
    scorecard = {
        "objective_clarity": 9,
        "inclusiveness": 4,
        "assessment_readiness": 5,
        "sequencing": 8,
    }
    suggestions = build_suggestions(scorecard, limit=2)
    assert len(suggestions) == 2
    assert "differentiation" in suggestions[0].lower() or "scaffolding" in suggestions[0].lower()
