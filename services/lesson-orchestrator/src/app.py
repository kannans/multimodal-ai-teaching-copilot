from fastapi import FastAPI

from src.domain.models import GenerateResponse, LessonRequest, RefineRequest, RefineResponse
from src.workflows.generate_lesson import generate_lesson
from src.workflows.refine_lesson import refine_lesson

app = FastAPI(title="lesson-orchestrator", version="0.1.0")


@app.get("/health")
def health() -> dict[str, bool]:
    return {"ok": True}


@app.post("/v1/generate", response_model=GenerateResponse)
def generate(request: LessonRequest) -> GenerateResponse:
    return generate_lesson(request)


@app.post("/v1/refine", response_model=RefineResponse)
def refine(request: RefineRequest) -> RefineResponse:
    return refine_lesson(request)
