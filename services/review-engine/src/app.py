from typing import Optional

from fastapi import FastAPI
from pydantic import BaseModel

from src.dimensions import (
    assessment_readiness,
    blooms_taxonomy,
    curriculum_alignment,
    inclusiveness,
    learner_engagement,
    objective_clarity,
    sequencing,
)
from src.scoring import llm_judge
from src.scoring.suggestions import build_suggestions as build_heuristic_suggestions


class LessonPlanSection(BaseModel):
    heading: str
    content: str


class LessonPlan(BaseModel):
    title: str
    sections: list[LessonPlanSection]


class ReviewRequest(BaseModel):
    lesson_plan: LessonPlan
    include_llm_judge: bool = True


class ReviewResponse(BaseModel):
    pedagogical_scorecard: dict[str, int]
    suggestions: list[str]
    suggestions_source: str = "heuristic"
    llm_scorecard: Optional[dict[str, int]] = None
    llm_reasons: Optional[dict[str, str]] = None
    llm_judge_available: bool = False


app = FastAPI(title="review-engine", version="0.1.0")


def score_lesson_plan(lesson_plan: LessonPlan) -> dict[str, int]:
    return {
        "objective_clarity": objective_clarity.score(lesson_plan),
        "curriculum_alignment": curriculum_alignment.score(lesson_plan),
        "blooms_taxonomy": blooms_taxonomy.score(lesson_plan),
        "learner_engagement": learner_engagement.score(lesson_plan),
        "assessment_readiness": assessment_readiness.score(lesson_plan),
        "inclusiveness": inclusiveness.score(lesson_plan),
        "sequencing": sequencing.score(lesson_plan),
    }


@app.get("/health")
def health() -> dict[str, bool]:
    return {"ok": True}


@app.post("/v1/review", response_model=ReviewResponse)
def review(request: ReviewRequest) -> ReviewResponse:
    scorecard = score_lesson_plan(request.lesson_plan)

    judged = None
    if request.include_llm_judge:
        judged = llm_judge.judge_plan(request.lesson_plan)

    # Prefer plan-specific LLM suggestions; fall back to the rule-based tips
    # when the judge is unavailable or returned nothing actionable.
    suggestions_source = "heuristic"
    suggestions = build_heuristic_suggestions(scorecard)
    if judged:
        llm_suggestions = llm_judge.build_suggestions(judged)
        if llm_suggestions:
            suggestions = llm_suggestions
            suggestions_source = "llm"

    return ReviewResponse(
        pedagogical_scorecard=scorecard,
        suggestions=suggestions,
        suggestions_source=suggestions_source,
        llm_scorecard=judged["scores"] if judged else None,
        llm_reasons=judged["reasons"] if judged else None,
        llm_judge_available=llm_judge.judge_available(),
    )
