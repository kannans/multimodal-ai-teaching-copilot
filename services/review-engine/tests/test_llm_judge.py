import json
import os
import sys
from types import SimpleNamespace

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

from src.scoring import llm_judge  # noqa: E402


def _plan():
    return SimpleNamespace(
        title="Fractions Lesson Plan",
        sections=[SimpleNamespace(heading="Warm-up", content="Recap prior knowledge.")],
    )


def test_judge_available_reflects_provider(monkeypatch):
    monkeypatch.setenv("LLM_PROVIDER", "local")
    assert llm_judge.judge_available() is False

    monkeypatch.setenv("LLM_PROVIDER", "ollama")
    assert llm_judge.judge_available() is True


def test_judge_plan_returns_none_when_provider_is_local(monkeypatch):
    monkeypatch.setenv("LLM_PROVIDER", "local")
    assert llm_judge.judge_plan(_plan()) is None


def test_judge_plan_returns_none_when_llm_unreachable(monkeypatch):
    monkeypatch.setenv("LLM_PROVIDER", "ollama")
    monkeypatch.setattr(llm_judge, "_chat_completion", lambda prompt: None)
    assert llm_judge.judge_plan(_plan()) is None


def test_judge_plan_parses_valid_response(monkeypatch):
    monkeypatch.setenv("LLM_PROVIDER", "ollama")
    payload = {
        dim: {"score": 7, "reason": f"reason for {dim}", "suggestion": f"do {dim}"}
        for dim in llm_judge.DIMENSIONS
    }
    monkeypatch.setattr(llm_judge, "_chat_completion", lambda prompt: json.dumps(payload))

    result = llm_judge.judge_plan(_plan())

    assert result is not None
    assert result["scores"]["objective_clarity"] == 7
    assert "reason for objective_clarity" in result["reasons"]["objective_clarity"]
    assert result["suggestions"]["objective_clarity"] == "do objective_clarity"


def test_judge_plan_clamps_out_of_range_scores(monkeypatch):
    monkeypatch.setenv("LLM_PROVIDER", "ollama")
    payload = {dim: {"score": 99, "reason": "", "suggestion": ""} for dim in llm_judge.DIMENSIONS}
    monkeypatch.setattr(llm_judge, "_chat_completion", lambda prompt: json.dumps(payload))

    result = llm_judge.judge_plan(_plan())

    assert all(score == 10 for score in result["scores"].values())


def test_build_suggestions_prioritizes_low_scores():
    judged = {
        "scores": {"objective_clarity": 9, "inclusiveness": 3, "sequencing": 5},
        "suggestions": {
            "objective_clarity": "already clear",
            "inclusiveness": "add ELL scaffolds",
            "sequencing": "reorder to warm-up first",
        },
    }
    suggestions = llm_judge.build_suggestions(judged, limit=2)
    assert suggestions == ["add ELL scaffolds", "reorder to warm-up first"]


def test_build_suggestions_skips_high_scores_and_blanks():
    judged = {
        "scores": {"objective_clarity": 9, "sequencing": 4},
        "suggestions": {"objective_clarity": "n/a", "sequencing": ""},
    }
    assert llm_judge.build_suggestions(judged) == []


def test_judge_plan_returns_none_on_malformed_json(monkeypatch):
    monkeypatch.setenv("LLM_PROVIDER", "ollama")
    monkeypatch.setattr(llm_judge, "_chat_completion", lambda prompt: "not json")

    assert llm_judge.judge_plan(_plan()) is None


def test_judge_plan_returns_none_when_missing_dimension(monkeypatch):
    monkeypatch.setenv("LLM_PROVIDER", "ollama")
    payload = {"objective_clarity": {"score": 8, "reason": "ok"}}
    monkeypatch.setattr(llm_judge, "_chat_completion", lambda prompt: json.dumps(payload))

    assert llm_judge.judge_plan(_plan()) is None
