# Standalone Multimodal AI Teaching Copilot

A production-style, standalone dissertation project for a multimodal AI teaching copilot that supports lesson plan generation, pedagogical review, voice-assisted interaction, and iterative teacher refinement.

This project is designed to be academically defensible (clear artifacts and metrics) and engineering-grade (clean service boundaries, contracts, tests, and CI foundations).

## 1. Project Goals

- Generate curriculum-grounded lesson plans from teacher input.
- Evaluate generated plans using pedagogical dimensions.
- Support voice-to-text and conversational refinement loops.
- Generate supplementary teaching resources (quiz/activity/worksheet).
- Keep full implementation standalone with no enterprise code reuse.

## 2. Architecture Overview

### 2.1 Lesson Plan Generator Workflow

The dissertation-level functional architecture is captured in the diagram below. It shows multimodal teacher input, RAG-backed generation, pedagogical review, and the teacher refinement loop.

![Lesson Plan Generator Architecture](docs/lesson_plan_generator.png)

Source file: [docs/lesson_plan_generator.png](docs/lesson_plan_generator.png)

The current implementation follows this workflow:

1. Teacher input (text, voice transcript, reference text)
2. NLP pre-processing (intent/context/constraints)
3. Retrieval-augmented context lookup
4. Lesson plan generation (LLM orchestration layer abstraction)
5. Pedagogical review scoring and suggestions
6. Feedback/recommendation display
7. Teacher refinement loop with persistent conversation history
8. Teaching resource generation from lesson plan

### 2.2 Application Servers Flow

At runtime, the standalone system is split into a React dashboard, a Node.js API gateway, and three Python FastAPI services. The gateway is the single HTTP entrypoint for the UI.

#### Connected flow from Teacher Dashboard

Every dashboard action routes through the gateway to one or more backend services:

```mermaid
flowchart TB
    subgraph UI["Teacher Dashboard :5173"]
        A1["Generate Lesson Plan"]
        A2["Voice Transcribe"]
        A3["Refine Lesson"]
        A4["View Conversation History"]
        A5["Generate Teaching Resources"]
    end

    subgraph GW["API Gateway :8080"]
        G1["POST /v1/workflow/preprocess"]
        G2["POST /v1/lesson-plans/generate"]
        G3["POST /v1/voice/transcribe"]
        G4["POST /v1/lesson-plans/refine"]
        G5["GET /v1/conversations/:id"]
        G6["POST /v1/teaching-resources/generate"]
    end

    subgraph LO["Lesson Orchestrator :8001"]
        O1["POST /v1/preprocess"]
        O2["POST /v1/generate"]
        O3["POST /v1/refine"]
        O4["GET /v1/conversations/:id"]
        O5["POST /v1/generate-resources"]
    end

    subgraph RE["Review Engine :8002"]
        R1["POST /v1/review"]
    end

    subgraph VR["Voice Runtime :8003"]
        V1["POST /v1/stt"]
    end

    subgraph Data["Local Data"]
        RAG["RAG Index"]
        DB["SQLite Store"]
    end

    A1 -->|"1. preprocess"| G1 --> O1
    A1 -->|"2. generate"| G2 --> O2 --> RAG
    G2 -->|"3. review"| R1

    A2 --> G3 --> V1
    A3 --> G4 --> O3 --> DB
    G4 --> R1

    A4 --> G5 --> O4 --> DB
    A5 --> G6 --> O5 --> RAG
```

| Dashboard action | Gateway route | Downstream services | Data |
| --- | --- | --- | --- |
| Generate lesson plan | `POST /v1/workflow/preprocess` then `POST /v1/lesson-plans/generate` | Orchestrator → Review Engine | RAG Index |
| Voice transcribe | `POST /v1/voice/transcribe` | Voice Runtime | — |
| Refine lesson plan | `POST /v1/lesson-plans/refine` | Orchestrator → Review Engine | SQLite |
| Conversation history | `GET /v1/conversations/:id` | Orchestrator | SQLite |
| Teaching resources | `POST /v1/teaching-resources/generate` | Orchestrator | RAG Index |

Full topology, sequence diagrams, and route map: [docs/architecture/app-servers-flow.md](docs/architecture/app-servers-flow.md)

## 3. Non-Negotiable Boundary

- No source code is copied from internal enterprise repositories.
- This repository is fully standalone.
- Future integration is adapter/API-based only.

## 4. Repository Structure

Top-level modules:

- `apps/teacher-dashboard`: React UI (teacher workflow)
- `apps/api-gateway`: Node/Express gateway (single entrypoint)
- `services/lesson-orchestrator`: core orchestration API (generate/refine/preprocess/resources)
- `services/review-engine`: pedagogical scoring service
- `services/voice-runtime`: voice/STT session service
- `services/rag-indexer`: local corpus ingestion and index build pipeline
- `libs/shared-contracts`: OpenAPI + JSON schema contracts
- `libs/shared-evals`: evaluation metric helpers
- `docs`: architecture, operations, dissertation artifacts
- `artifacts`: benchmark outputs and runtime evidence

## 5. Technology Stack

- Frontend: React + TypeScript + Vite
- Gateway: Node.js + Express + TypeScript
- Services: Python + FastAPI
- Data (local runtime): SQLite (conversation history), JSON index artifact (RAG)
- Testing: Vitest + Supertest (gateway), Python compile checks

## 6. Prerequisites

Install on macOS/Linux:

- Node.js 20+
- npm 10+
- Python 3.9+
- `pip`
- `jq` (for smoke script)

Optional but recommended:

- `make`
- virtual environment for Python services

## 7. Installation

From project root:

```bash
npm install
```

Install Python service dependencies (one-time):

```bash
cd services/lesson-orchestrator && python3 -m pip install fastapi uvicorn pydantic
cd ../review-engine && python3 -m pip install fastapi uvicorn pydantic
cd ../voice-runtime && python3 -m pip install fastapi uvicorn pydantic
cd ../../
```

## 8. Environment Configuration

Copy and adjust environment values as needed:

```bash
cp .env.example .env
```

Important variables:

- `API_GATEWAY_PORT` (default `8080`)
- `ORCHESTRATOR_URL` (default `http://localhost:8001`)
- `REVIEW_ENGINE_URL` (default `http://localhost:8002`)
- `VOICE_RUNTIME_URL` (default `http://localhost:8003`)
- `ORCHESTRATOR_DB_PATH` (default `data/orchestrator.db`)
- `RAG_INDEX_PATH` (default `data/processed/rag_index.json`)
- `VITE_API_BASE_URL` (default `http://localhost:8080`)

## 9. Build Local RAG Index

Before running services, build retrieval index from local documents:

```bash
make rag-index
```

Expected output includes loaded document count and indexed chunk count.

## 10. Run the Application

Open separate terminals and start services in this order:

### Terminal 1: Lesson Orchestrator

```bash
cd services/lesson-orchestrator
ORCHESTRATOR_DB_PATH=../../data/orchestrator.db \
RAG_INDEX_PATH=../../data/processed/rag_index.json \
python3 -m uvicorn src.app:app --host 0.0.0.0 --port 8001
```

### Terminal 2: Review Engine

```bash
cd services/review-engine
python3 -m uvicorn src.app:app --host 0.0.0.0 --port 8002
```

### Terminal 3: Voice Runtime

```bash
cd services/voice-runtime
python3 -m uvicorn src.app:app --host 0.0.0.0 --port 8003
```

### Terminal 4: API Gateway

```bash
npm --workspace apps/api-gateway run dev
```

### Terminal 5: Teacher Dashboard

```bash
npm --workspace apps/teacher-dashboard run dev
```

Open dashboard URL shown by Vite (typically `http://localhost:5173`).

## 11. Validation and Testing

### Unit/Route tests

```bash
npm --workspace apps/api-gateway run test
```

### Full build

```bash
npm run build
```

### Python syntax checks

```bash
find services libs -name '*.py' -print0 | xargs -0 python3 -m py_compile
```

### End-to-end smoke

```bash
BASE_URL=http://localhost:8080 ./scripts/smoke_e2e.sh
```

## 12. Runtime Evidence Artifacts

Live validation outputs are stored under:

- `artifacts/benchmark-results/`

Example:

- `artifacts/benchmark-results/smoke-live-*.txt`

These are suitable for dissertation appendix evidence.

## 13. API Surface (Current)

Gateway endpoints:

- `GET /health`
- `POST /v1/lesson-plans/generate`
- `POST /v1/lesson-plans/refine`
- `GET /v1/conversations/:conversationId`
- `POST /v1/voice/transcribe`
- `POST /v1/workflow/preprocess`
- `POST /v1/teaching-resources/generate`

Contract source:

- `libs/shared-contracts/openapi/copilot-api.yaml`

## 14. Troubleshooting

### Issue: `ModuleNotFoundError: No module named 'src'`

Cause: service started from wrong directory.

Fix: always `cd` into service directory before running uvicorn.

### Issue: Python type error with `str | None`

Cause: Python 3.9 does not support PEP 604 union syntax.

Fix: use `Optional[str]` in models (already fixed in current codebase).

### Issue: smoke script fails

Checklist:

1. Ensure all 4 services are running.
2. Ensure `jq` is installed.
3. Ensure RAG index exists (`make rag-index`).

## 15. Development Workflow

For each feature slice:

1. Implement small vertical increment.
2. Run tests/build/smoke.
3. Capture evidence artifact when relevant.
4. Commit with detailed message containing:
	- Context
	- Changes
	- Validation
	- Notes

## 16. Current Maturity and Next Steps

Current status:

- Core workflow modules implemented and wired.
- Local RAG ingestion/index retrieval active.
- Conversation persistence enabled.
- Route tests and smoke validation active.

Planned next steps:

1. Add richer evaluation reports (latency/time-saved summaries).
2. Harden deployment scripts toward real AWS environment workflows.
3. Expand multilingual voice quality evaluation and fallback policies.

## 17. Disclaimer

This project is intended for academic and prototype engineering use. It is not yet a hardened production release.

## 18. Action Items

### Immediate (This Week)

1. Run the full application locally and capture one fresh live smoke artifact in `artifacts/benchmark-results/`.
2. Validate all gateway endpoints manually from one API client collection and save request/response evidence.
3. Add one baseline evaluation report file with current metrics and placeholders for future comparison.
4. Confirm all startup commands in this README on a clean terminal session.
5. Add a manual lesson-plan review input path so the pedagogical engine can score both AI-generated and teacher-authored plans.
6. Add document-upload simulation fixtures and validate that document-derived context changes generation output.

### Short-Term (Next 1-2 Weeks)

1. Improve RAG retrieval quality by tuning chunk size and top-k selection.
2. Add richer pedagogical review outputs with per-dimension rationale text.
3. Add request/response logging with safe redaction for troubleshooting.
4. Extend route tests to include negative and malformed payload cases.
5. Add one scripted benchmark runner for repeated timing and stability checks.
6. Implement multilingual voice validation runs (minimum: English + 1 additional language) and record ASR error observations.
7. Add BLEU and ROUGE scoring script runs against curated reference lesson plans and save results in `artifacts/benchmark-results/`.
8. Add rubric consistency checks for all 7 pedagogical dimensions across multiple topics/grades.

### Medium-Term (Before Final Submission)

1. Generate final evaluation tables for relevance, response time, and usability.
2. Create final architecture and sequence diagrams aligned with implemented endpoints.
3. Produce a demo walkthrough script mapped to viva question flow.
4. Add deployment readiness notes for AWS environment handoff.
5. Finalize dissertation appendix artifact bundle under `artifacts/`.
6. Run SUS usability survey and compute final SUS scores with participant count and assumptions documented.
7. Run time-saved study (manual vs AI-assisted workflow) and include reproducible measurement method.
8. Add ethics/data-handling note for teacher inputs, transcripts, and retention policy in dissertation appendix.

### Final Submission Checklist

1. All tests pass and build succeeds from a clean workspace.
2. Latest smoke artifact is present and reviewed.
3. OpenAPI contract reflects implemented gateway surface.
4. README and docs are consistent with current behavior.
5. Commit history is clean with detailed commit descriptions.
6. Final evaluation pack includes: relevance, pedagogical quality, speech accuracy, response time, SUS, and time-saved.
7. Viva demo script includes text input, voice input, document-grounded generation, review scorecard, and refinement loop.
