from pydantic import BaseModel, Field
from typing import Optional


class LessonRequest(BaseModel):
    subject: str
    grade_level: str
    topic: str
    duration_minutes: int = Field(gt=0)
    learning_objectives: list[str]
    language: str = "en"
    reference_material_text: str = ""
    skip_retrieval: bool = False
    # Lesson structure: preset id (standard|five_e|gradual_release|short_review|custom)
    # or a pasted school outline in custom_template_text when template_id is "custom".
    template_id: str = "standard"
    custom_template_text: str = ""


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


class PreprocessRequest(BaseModel):
    input_mode: str = Field(pattern="^(text|voice|document)$")
    text_input: str = ""
    voice_transcript: str = ""
    reference_material_text: str = ""
    constraints: list[str] = Field(default_factory=list)


class PreprocessResponse(BaseModel):
    intent: str
    context: str
    constraints: list[str]


class RefineRequest(BaseModel):
    lesson_plan: LessonPlan
    refinement_input: str
    conversation_id: Optional[str] = None


class RefineResponse(BaseModel):
    lesson_plan: LessonPlan
    notes: list[str]
    conversation_id: str
    refinement_count: int


class ResourceGenerationRequest(BaseModel):
    lesson_plan: LessonPlan
    resource_types: list[str] = Field(default_factory=list)


class ResourceGenerationResponse(BaseModel):
    resources: list[dict[str, str]]
