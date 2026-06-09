# Methodology

## Research design

This dissertation follows a design-build-evaluate methodology for a standalone multimodal AI teaching copilot prototype. The work combines:

1. **System design** — microservice architecture with explicit contracts and local data stores.
2. **Implementation** — vertical slices for lesson generation, pedagogical review, refinement, voice-assisted input, and teaching-resource generation.
3. **Evaluation** — automated benchmarks (latency, BLEU/ROUGE, relevance, rubric consistency) plus optional human studies (SUS, time saved).

## System build approach

Development proceeded contract-first:

- OpenAPI and JSON schemas in `libs/shared-contracts/`
- Gateway as single HTTP entrypoint
- Python FastAPI services for orchestration, review, and voice runtime
- Local RAG index built from curriculum-like documents

LLM integration uses an adapter pattern:

- `LLM_PROVIDER=local` for deterministic template baseline
- `LLM_PROVIDER=ollama` for local inference via Ollama OpenAI-compatible API
- Automatic fallback to local templates when Ollama is unavailable

Pedagogical review uses seven dimension modules with rule-based heuristics, producing explainable scores and targeted suggestions.

## Evaluation methods

### Automated (primary, reproducible)

| Metric | Method | Artifact |
| --- | --- | --- |
| Latency | 20 generate + 10 refine calls; P50/P95 | `artifacts/benchmark-results/baseline-*.json` |
| Generation quality | BLEU and ROUGE-L vs golden plans | same baseline artifact |
| Relevance | Keyword coverage of topic/grade/objectives | same baseline artifact |
| Pedagogical quality | 7-dimension scorecard across 10 topic/grade cases | same baseline artifact |

Run: `make benchmark` (requires all services running).

### Human studies (optional pilot)

| Metric | Method | Document |
| --- | --- | --- |
| SUS | 10-question post-task survey | `docs/dissertation/sus-instrument.md` |
| Time saved | Manual vs AI-assisted timing protocol | `docs/dissertation/time-saved-protocol.md` |

If participant access is limited, report automated metrics as primary evidence and document human-study limitations explicitly.

## Limitations

- Voice runtime uses a text simulator for STT in the prototype; real ASR/TTS is deferred.
- BLEU/ROUGE measure lexical overlap, not pedagogical adequacy alone.
- Rule-based review heuristics are transparent but not equivalent to expert human rubric scoring.
- Local RAG uses token overlap retrieval rather than embedding search in the baseline implementation.
- Ollama model quality depends on hardware and selected model weights.

## Reproducibility

1. `cp .env.example .env`
2. `make rag-index`
3. Start orchestrator, review-engine, voice-runtime, api-gateway, dashboard
4. `BASE_URL=http://localhost:8000 ./scripts/smoke_e2e.sh`
5. `make benchmark`
6. `./scripts/capture_api_evidence.sh`

Evidence index: `artifacts/benchmark-results/README.md`

## Abstract claim traceability

| Abstract claim | Evidence |
| --- | --- |
| Automated lesson plan generation | Gateway `POST /v1/lesson-plans/generate`, benchmark generation results |
| Pedagogical review across 7 dimensions | Review engine dimension modules, rubric benchmark |
| Voice-based teacher interaction | Voice transcribe route + dashboard simulator (documented limitation) |
| RAG-backed generation | RAG index + citations in generate response |
| Quantitative evaluation | Baseline benchmark artifact bundle |
| Usability and time saved | SUS/time-saved protocols (pilot when participants available) |
