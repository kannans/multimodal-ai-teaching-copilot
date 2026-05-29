# Standalone Multimodal AI Teaching Copilot

This repository contains a standalone dissertation project for a multimodal AI teaching copilot.

## Non-negotiable boundary
- No source code is copied from enterprise internal repositories.
- Integration with enterprise systems is deferred to adapter contracts.

## Components
- apps/teacher-dashboard: React UI for lesson requests, scorecard, and refinement
- apps/api-gateway: Node.js API gateway for frontend traffic
- services/lesson-orchestrator: Python service for lesson generation flow
- services/review-engine: Python rubric scoring service
- services/voice-runtime: Python voice session service
- libs/shared-contracts: OpenAPI and JSON schemas

## Workflow Coverage
- Input modes: text, voice transcript, and document text context
- NLP preprocessing layer: intent/context/constraints extraction
- Retrieval-augmented knowledge layer: local indexed corpus with citations
- LLM orchestration layer: lesson plan generation with retrieved context
- Teaching resource generation module: quiz/activity/worksheet outputs
- Pedagogical review engine: scorecard + suggestions
- Feedback loop: refinement history with persistent conversation state

## Quick start
1. Build local RAG index: `make rag-index`
2. Start Python services.
3. Start API gateway.
4. Start teacher dashboard.
5. Run e2e smoke check: `scripts/smoke_e2e.sh` (requires `jq` and running services).

See service-level READMEs and docs for details.
