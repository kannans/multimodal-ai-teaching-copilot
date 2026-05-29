from src.domain.models import ResourceGenerationRequest, ResourceGenerationResponse


def generate_teaching_resources(request: ResourceGenerationRequest) -> ResourceGenerationResponse:
    heading_text = " ".join([section.heading for section in request.lesson_plan.sections])
    quiz = (
        f"Quiz set for '{request.lesson_plan.title}': 1) Define the core concept. "
        "2) Solve one applied problem. 3) Reflect on a misconception."
    )
    activity = (
        f"Classroom activity: Pair students and create a mini-poster covering sections: {heading_text}."
    )
    worksheet = (
        "Worksheet: three objective-linked problems with one extension challenge."
    )

    resources = []
    requested = request.resource_types or ["quiz", "activity", "worksheet"]
    if "quiz" in requested:
        resources.append({"type": "quiz", "content": quiz})
    if "activity" in requested:
        resources.append({"type": "activity", "content": activity})
    if "worksheet" in requested:
        resources.append({"type": "worksheet", "content": worksheet})

    return ResourceGenerationResponse(resources=resources)
