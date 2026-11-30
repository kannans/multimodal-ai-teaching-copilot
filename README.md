# Standalone Multimodal AI Teaching Copilot

This repository is my BITS Pilani WILP final-year dissertation submission for the M.Tech in Artificial Intelligence and Machine Learning.

A production-style multimodal teaching copilot: standards-grounded generation, pedagogical review of any plan, voice-assisted refinement, and teaching resource creation.

Designed as a standalone dissertation and product prototype with clean API boundaries for future platform integration via adapters. See [docs/product/product-integration-roadmap.md](docs/product/product-integration-roadmap.md).

This project is academically defensible (clear artifacts and metrics) and engineering-grade (clean service boundaries, contracts, tests, and CI foundations).

## 1. Project Goals

- Generate curriculum-grounded lesson plans from teacher input and reference materials.
- Review AI-generated or teacher-authored plans using pedagogical dimensions.
- Support voice-to-text and conversational refinement loops.
- Generate supplementary teaching resources (quiz/activity/worksheet).
- Integrate with external platforms via adapter/API contracts without enterprise code reuse.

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

    subgraph GW["API Gateway :8000"]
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
cd services/lesson-orchestrator && python3 -m pip install fastapi uvicorn pydantic fastembed
cd ../review-engine && python3 -m pip install fastapi uvicorn pydantic
cd ../voice-runtime && python3 -m pip install fastapi uvicorn pydantic faster-whisper
cd ../../
```

`fastembed` (dense retrieval) and `faster-whisper` (speech-to-text) download small
models on first use. Both features degrade gracefully if the packages are absent:
retrieval falls back to BM25, and only the typed-transcript voice path remains.

## 8. Environment Configuration

Copy and adjust environment values as needed:

```bash
cp .env.example .env
```

Important variables:

- `API_GATEWAY_PORT` (default `8000`)
- `ORCHESTRATOR_URL` (default `http://localhost:8001`)
- `REVIEW_ENGINE_URL` (default `http://localhost:8002`)
- `VOICE_RUNTIME_URL` (default `http://localhost:8003`)
- `ORCHESTRATOR_DB_PATH` (default `data/orchestrator.db`)
- `RAG_INDEX_PATH` (default `data/processed/rag_index.json`)
- `VITE_API_BASE_URL` (default `http://localhost:8000`)
- `LLM_PROVIDER` (`local` or `ollama`, default `local`)
- `LLM_ENDPOINT` (default `http://localhost:11434/v1`)
- `LLM_MODEL` (default `llama3.2`)
- `LLM_TIMEOUT_SECONDS` (default `60`)

## 9. Build Local RAG Index

Before running services, build retrieval index from local documents:

```bash
make rag-index
```

Expected output includes loaded document count and indexed chunk count.

## 10. Run the Application

### One command (recommended)

```bash
make start      # start all 5 services in background
make status     # health checks
make verify     # health + smoke e2e
make stop       # stop everything
```

Or use the script directly:

```bash
./scripts/dev.sh start
./scripts/dev.sh verify
./scripts/dev.sh stop
```

Logs are written to `.dev/logs/`. Dashboard: `http://localhost:5173`, Gateway: `http://localhost:8000`.

### Manual startup (separate terminals)

<details>
<summary>Click to expand manual startup steps</summary>

#### Terminal 1: Lesson Orchestrator

```bash
cd services/lesson-orchestrator
ORCHESTRATOR_DB_PATH=../../data/orchestrator.db \
RAG_INDEX_PATH=../../data/processed/rag_index.json \
python3 -m uvicorn src.app:app --host 0.0.0.0 --port 8001
```

#### Terminal 2: Review Engine

```bash
cd services/review-engine
python3 -m uvicorn src.app:app --host 0.0.0.0 --port 8002
```

#### Terminal 3: Voice Runtime

```bash
cd services/voice-runtime
python3 -m uvicorn src.app:app --host 0.0.0.0 --port 8003
```

#### Terminal 4: API Gateway

```bash
npm --workspace apps/api-gateway run dev
```

#### Terminal 5: Teacher Dashboard

```bash
npm --workspace apps/teacher-dashboard run dev
```

Open dashboard URL shown by Vite (typically `http://localhost:5173`).

</details>

### Optional: Ollama LLM

For real local inference instead of template generation:

```bash
ollama serve
ollama pull llama3.2
```

Set in `.env`:

```bash
LLM_PROVIDER=ollama
LLM_MODEL=llama3.2
```

Restart the lesson orchestrator. If Ollama is unavailable, the system falls back to local templates automatically.

Or use Docker Compose with the bundled Ollama service:

```bash
# Full stack (orchestrator, review, voice, gateway, teacher dashboard + Ollama)
docker compose up --build

# Or Python services + Ollama only (gateway/UI via npm locally)
docker compose up ollama orchestrator review-engine voice-runtime
```

With the full stack: teacher UI at `http://localhost:5173`, admin UI at
`http://localhost:5174`, gateway at `http://localhost:8000`.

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
BASE_URL=http://localhost:8000 ./scripts/smoke_e2e.sh
```

### Python service tests

```bash
make test-python
```

### Retrieval comparison (keyword vs BM25 vs dense vs hybrid)

```bash
make eval-retrieval
```

Writes Hit-Rate@3, MRR, Precision@1, and nDCG@3 per retriever (plus optional LangChain ensemble arm) to `artifacts/benchmark-results/retrieval-comparison.json`.

### Speech-to-text WER

Add `(audio, .txt)` reference pairs under `data/eval/stt/`, then:

```bash
make eval-stt
```

### Benchmark suite

```bash
pip install -r requirements-eval.txt
make benchmark
```

### Capture API evidence

```bash
./scripts/capture_api_evidence.sh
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
- `POST /v1/lesson-plans/review`
- `POST /v1/lesson-plans/refine`
- `GET /v1/conversations/:conversationId`
- `POST /v1/voice/transcribe` (normalize typed transcript)
- `POST /v1/voice/transcribe-audio` (Whisper speech-to-text from recorded audio)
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

1. Ensure all 5 services are running (`make status`).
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
- Real speech-to-text via faster-whisper (`/v1/voice/transcribe-audio`) with in-browser microphone recording; typed-transcript path retained as fallback.
- Hybrid RAG retrieval: Okapi BM25 + dense embeddings (`bge-small-en-v1.5`) fused with Reciprocal Rank Fusion; degrades to BM25 when `fastembed` is unavailable.
- Conversation persistence enabled.
- Route tests (gateway) and Python test suites (`make test-python`) for retrieval, review dimensions, and the LLM judge.
- Ollama LLM adapter with local fallback (`LLM_PROVIDER=ollama|local`).
- Seven-dimension heuristic pedagogical review plus an optional LLM-as-judge scorer surfaced side-by-side in the dashboard.
- Dashboard UX: per-dimension score deltas after refinement, text-to-speech read-aloud, and Markdown export of the lesson plan.
- Evaluation harnesses: retrieval comparison (`make eval-retrieval`), speech WER (`make eval-stt`), and the generation benchmark (`make benchmark`).
- Dissertation docs expanded (methodology, experiment design, ethics, viva script).
- SUS and time-saved protocols prepared for optional human pilot.

Planned next steps:

1. Run human SUS/time-saved pilot when participants are available.
2. Record a real teacher-voice STT sample set and report WER against the synthesized baseline.
3. Run the LLM-as-judge vs. heuristic agreement study across the golden lesson-plan set with Ollama enabled.

## 17. Disclaimer

This project is intended for academic and prototype engineering use. It is not yet a hardened production release.

## 18. Action Items

### Completed (Must-Have Submission)

1. [x] Ollama LLM adapter with env-based provider selection and local fallback.
2. [x] Pedagogical review wired to seven dimension modules with targeted suggestions.
3. [x] Benchmark runner (`scripts/run_benchmark.sh`, `make benchmark`) for latency, BLEU/ROUGE, relevance, rubric consistency.
4. [x] API evidence capture script (`scripts/capture_api_evidence.sh`).
5. [x] Dissertation docs: methodology, experiment design, ethics, viva demo script.
6. [x] Teacher plan review path in dashboard and gateway (`POST /v1/lesson-plans/review`).
7. [x] Reference material paste/upload for standards-grounded generation.

### Remaining Before Final Submission

1. [ ] Run fresh smoke artifact and benchmark baseline with all services up.
2. [ ] Run SUS pilot and record scores in `docs/dissertation/results-template.md`.
3. [ ] Run time-saved pilot and record results.
4. [ ] Capture dashboard screenshots in `artifacts/screenshots/`.
5. [ ] Platform embed pilot: SSO adapter + plan import via public API (see product roadmap).

### Final Submission Checklist

1. All tests pass and build succeeds from a clean workspace.
2. Latest smoke and baseline benchmark artifacts present in `artifacts/benchmark-results/`.
3. OpenAPI contract reflects implemented gateway surface.
4. README and docs are consistent with current behavior.
5. Commit history is clean with detailed commit descriptions.
6. Final evaluation pack includes automated metrics; SUS/time-saved filled when pilot completes.
7. Viva demo script covers text input, voice path, scorecard, and refinement loop.
