DIMENSION_SUGGESTIONS = {
    "objective_clarity": "State measurable learning objectives using action verbs at the start of the plan.",
    "curriculum_alignment": "Reference grade-level curriculum standards and subject-specific vocabulary explicitly.",
    "blooms_taxonomy": "Include higher-order tasks such as analyze, evaluate, or create alongside recall activities.",
    "learner_engagement": "Add at least one collaborative or hands-on activity to increase student participation.",
    "assessment_readiness": "Add a formative checkpoint and an exit ticket linked to each objective.",
    "inclusiveness": "Include differentiation or scaffolding strategies for mixed-ability learners.",
    "sequencing": "Order sections as warm-up, core instruction, practice, then assessment with clear transitions.",
}


def build_suggestions(scorecard: dict[str, int], limit: int = 3) -> list[str]:
    ranked = sorted(scorecard.items(), key=lambda item: item[1])
    suggestions = []
    for dimension, score in ranked:
        if score >= 8:
            continue
        suggestion = DIMENSION_SUGGESTIONS.get(dimension)
        if suggestion and suggestion not in suggestions:
            suggestions.append(suggestion)
        if len(suggestions) >= limit:
            break
    if not suggestions:
        suggestions.append("Maintain the current structure and add one extension task for advanced learners.")
    return suggestions
