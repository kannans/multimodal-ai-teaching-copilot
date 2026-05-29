from fastapi import FastAPI
from pydantic import BaseModel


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


@app.get("/health")
def health() -> dict[str, bool]:
    return {"ok": True}


@app.post("/v1/review", response_model=ReviewResponse)
def review(request: ReviewRequest) -> ReviewResponse:
    section_count = len(request.lesson_plan.sections)
    base = min(10, max(6, section_count + 5))

    return ReviewResponse(
        pedagogical_scorecard={
            "objective_clarity": base,
            "curriculum_alignment": base - 1,
            "blooms_taxonomy": base - 1,
            "learner_engagement": base,
            "assessment_readiness": base - 1,
            "inclusiveness": base - 2,
            "sequencing": base,
        },
        suggestions=[
            "Add one differentiated activity for mixed ability learners.",
            "Include one formative checkpoint before closure.",
        ],
    )
