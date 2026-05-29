from fastapi import FastAPI

from src.adapters.storage.session_store import get_refinement_history, init_db
from src.domain.models import GenerateResponse, LessonRequest, RefineRequest, RefineResponse
from src.workflows.generate_lesson import generate_lesson
from src.workflows.refine_lesson import refine_lesson

app = FastAPI(title="lesson-orchestrator", version="0.1.0")


@app.on_event("startup")
def startup() -> None:
    init_db()


@app.get("/health")
def health() -> dict[str, bool]:
    return {"ok": True}


@app.post("/v1/generate", response_model=GenerateResponse)
def generate(request: LessonRequest) -> GenerateResponse:
    return generate_lesson(request)


@app.post("/v1/refine", response_model=RefineResponse)
def refine(request: RefineRequest) -> RefineResponse:
    return refine_lesson(request)


@app.get("/v1/conversations/{conversation_id}")
def conversation_history(conversation_id: str) -> dict[str, list[dict[str, str]]]:
    history = get_refinement_history(conversation_id)
    return {
        "history": [
            {"refinement_input": refinement_input, "created_at": created_at}
            for refinement_input, created_at in history
        ]
    }
