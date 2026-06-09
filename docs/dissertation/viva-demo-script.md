# Viva Demo Script

## Duration

15 minutes demo + 10 minutes Q&A reference material.

## Pre-flight checklist (10 minutes before viva)

1. Build RAG index:
   ```bash
   make rag-index
   ```
2. Configure environment:
   ```bash
   cp .env.example .env
   # Optional for real generation:
   # LLM_PROVIDER=ollama
   ```
3. Start Ollama (optional):
   ```bash
   ollama serve
   ollama pull llama3.2
   ```
4. Start services in separate terminals:
   ```bash
   make orchestrator
   make review
   make voice
   make gateway
   make dashboard
   ```
5. Verify health:
   ```bash
   BASE_URL=http://localhost:8000 ./scripts/smoke_e2e.sh
   ```

## Demo flow

### Step 1 — Problem framing (1 min)

Explain manual lesson planning burden and goal of multimodal AI assistance (reference `docs/actualabstract.md`).

### Step 2 — Text-based generation (4 min)

1. Open dashboard: `http://localhost:5173`
2. Enter:
   - Subject: Mathematics
   - Grade: 6
   - Topic: Fractions
   - Duration: 45
   - Objectives: Understand fractions; Solve simple fraction problems
3. Click **Generate Lesson Plan**
4. Show:
   - Generated sections
   - Pedagogical scorecard (7 dimensions)
   - Suggestions
   - RAG citations

Talking point: gateway orchestrates orchestrator + review engine (`docs/architecture/app-servers-flow.md`).

### Step 3 — Voice-assisted refinement path (3 min)

1. In **Voice Input Simulator**, enter: "Please add a collaborative group activity"
2. Click **Transcribe to Refinement**
3. Click **Apply Refinement**
4. Show updated plan and conversation history

Talking point: voice runtime normalizes teacher intent into refinement text.

### Step 4 — Teaching resources (2 min)

1. Click **Generate Teaching Resources**
2. Show quiz, activity, worksheet outputs

### Step 5 — Evaluation evidence (3 min)

Open latest baseline artifact in `artifacts/benchmark-results/` and summarize:

- Latency P50/P95
- BLEU/ROUGE/relevance means
- Rubric consistency across topics

### Step 6 — Architecture wrap-up (2 min)

Walk through system-context and service boundaries (`docs/architecture/system-context.md`, `container-view.md`).

## Expected outputs

- Lesson plan title includes Fractions + Grade 6
- Scorecard contains all 7 dimensions (values typically 6–10)
- At least one suggestion when any dimension < 8
- Refinement increases section count or updates content
- Resources list includes requested types

## Fallback plan

| Issue | Action |
| --- | --- |
| Ollama unavailable | Set `LLM_PROVIDER=local`, restart orchestrator; explain adapter fallback design |
| Gateway 502 | Check orchestrator/review URLs in `.env` |
| Empty RAG citations | Run `make rag-index` and restart orchestrator |
| Slow generation | Use local provider for predictable demo timing |

## Viva Q&A map

| Likely question | Answer pointer |
| --- | --- |
| Why microservices? | Independent scaling and clear dissertation boundaries; see container view doc |
| How is curriculum grounding done? | RAG index + retrieval adapter in lesson orchestrator |
| Is review AI or rule-based? | Seven heuristic dimension modules in review-engine; transparent and explainable |
| How do you measure quality? | BLEU/ROUGE/relevance + rubric benchmark artifacts |
| Real voice support? | Prototype uses transcript simulator; STT/TTS engine swap path documented |
| Data privacy? | `docs/dissertation/ethics-data-handling.md` |
| No enterprise code reuse? | `docs/dissertation/compliance-boundary.md` |
| What is novel? | Integrated multimodal teacher workflow with pedagogical scorecard loop in standalone stack |
| Limitations? | `docs/dissertation/methodology.md` limitations section |
| Can this scale to production? | Adapter-based LLM/voice integration and gateway contract support future hardening |

## Post-demo commands (if examiner asks for live proof)

```bash
make benchmark
./scripts/capture_api_evidence.sh
npm --workspace apps/api-gateway run test
```

## Evidence files to keep open

- `artifacts/benchmark-results/baseline-*.md`
- `docs/architecture/app-servers-flow.md`
- `docs/dissertation/methodology.md`
- `libs/shared-contracts/openapi/copilot-api.yaml`
