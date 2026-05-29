from pydantic import BaseModel, Field
from typing import Optional


class LessonRequest(BaseModel):
    subject: str
    grade_level: str
    topic: str
    duration_minutes: int = Field(gt=0)
    learning_objectives: list[str]
    language: str = "en"


class LessonPlanSection(BaseModel):
    heading: str
    content: str


class LessonPlan(BaseModel):
    title: str
    sections: list[LessonPlanSection]


class Citation(BaseModel):
    id: str
    source: str


class GenerateResponse(BaseModel):
    lesson_plan: LessonPlan
    citations: list[Citation]


class RefineRequest(BaseModel):
    lesson_plan: LessonPlan
    refinement_input: str
    conversation_id: Optional[str] = None


class RefineResponse(BaseModel):
    lesson_plan: LessonPlan
    notes: list[str]
    conversation_id: str
    refinement_count: int
