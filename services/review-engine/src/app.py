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
from src.scoring.suggestions import build_suggestions


class LessonPlanSection(BaseModel):
    heading: str
    content: str


class LessonPlan(BaseModel):
    title: str
    sections: list[LessonPlanSection]


class ReviewRequest(BaseModel):
    lesson_plan: LessonPlan


class ReviewResponse(BaseModel):
    pedagogical_scorecard: dict[str, int]
    suggestions: list[str]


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
    return ReviewResponse(
        pedagogical_scorecard=scorecard,
        suggestions=build_suggestions(scorecard),
    )
