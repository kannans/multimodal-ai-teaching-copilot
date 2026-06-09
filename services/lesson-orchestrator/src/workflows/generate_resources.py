from src.adapters.llm.selector import generate_resources
from src.domain.models import ResourceGenerationRequest, ResourceGenerationResponse


def generate_teaching_resources(request: ResourceGenerationRequest) -> ResourceGenerationResponse:
    resources = generate_resources(request.lesson_plan, request.resource_types)
    return ResourceGenerationResponse(resources=resources)
