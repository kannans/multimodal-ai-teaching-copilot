# Viva Demo Script (Final Implementation)

> **Supersedes:** abstract-outline demo script (2026 H1).  
> **Aligns with:** `docs/new_Abstract-viva_ts.md` objectives, but reflects the **built prototype** (unified workspace, on-demand review, score deltas after refinement).

## Duration

- **Live demo:** 12–15 minutes  
- **Q&A reference:** 10 minutes  
- **Architecture / metrics slides:** 3–5 minutes (can overlap with demo)

For a **15-minute total slot** (slides + demo), use the condensed flow in `docs/dissertation/viva-speaker-notes-15min.md`.

---

## Pre-flight checklist (15 minutes before viva)

### 1. Environment

```bash
cp .env.example .env   # if not already done
```

Verify `.env`:

```env
LLM_PROVIDER=ollama
LLM_ENDPOINT=http://localhost:11434/v1
LLM_MODEL=llama3.1:8b          # must match `ollama list`
LLM_TIMEOUT_SECONDS=160
```

### 2. Ollama

```bash
ollama serve                   # separate terminal, keep running
ollama list                    # confirm llama3.1:8b is installed
```

### 3. RAG index

```bash
make rag-index
```

### 4. Start all services (one command)

```bash
make start
make status                    # all 5 services OK, including dashboard :5173
make verify                    # smoke e2e passes
```

### 5. Dry-run the demo once

Use **Fractions / Grade 6** only — RAG corpus is aligned to this topic.

| Step | Expected |
|------|----------|
| Generate lesson | Real Ollama content (not template glue text) |
| Evaluate | Heuristic + **LLM-as-Judge** sections appear |
| Refine (collaborative activity) | Fast update + score **deltas** (▲/▼) |
| Generate resources | Quiz, activity, worksheet |

### 6. Tabs to keep open (backup)

- Dashboard: `http://localhost:5173`
- `artifacts/benchmark-results/baseline-20260609-113322.md`
- `artifacts/benchmark-results/ollama-20260706-092515.md`
- `docs/architecture/app-servers-flow.md`
- `docs/dissertation/methodology.md`

---

## Demo flow (unified workspace UI)

### Step 0 — Opening (1 min)

**Say:** Teachers spend significant time on manual lesson planning. This copilot generates curriculum-grounded plans, scores pedagogical quality, supports voice refinement, and produces teaching resources — with the teacher in control at every step.

**Pointer:** `docs/new_Abstract-viva_ts.md` Slides 3–4 (problem + objectives).

---

### Step 1 — Generate lesson plan (3–4 min)

1. Open `http://localhost:5173`
2. Choose **Generate New Lesson Plan**
3. Enter:
   - Subject: **Mathematics**
   - Grade: **6**
   - Topic: **Fractions**
   - Duration: **45**
   - Objectives: `Understand fractions, Solve simple fraction problems`
4. Click **Generate Lesson Plan** (wait ~15–60 s on `llama3.1:8b`)

**Show:**
- Structured sections (Objectives, Warm-up, Core Teaching, Assessment)
- **Citations** expander (RAG grounding)
- Editable lesson document

**Talking points:**
- Gateway → Lesson Orchestrator → RAG retrieval → Ollama LLM
- Hybrid RAG (BM25 + dense embeddings) in `services/rag-indexer`
- See `docs/architecture/app-servers-flow.md`

**Do NOT** expect scorecard yet — review is **on-demand** (UX design choice).

---

### Step 2 — Pedagogical evaluation (2–3 min)

1. Click **Evaluate Pedagogical Quality** (wait ~30–90 s)

**Show:**
- **Heuristic scorecard** — 7 dimensions (explainable rules)
- **LLM-as-Judge scorecard** — independent Ollama scoring + reasons
- **Suggestions** (LLM or rule-based)

**Talking points:**
- Dual scoring: transparent heuristics + AI validation
- Seven dimensions from abstract: objective clarity, curriculum alignment, Bloom's, engagement, assessment, inclusiveness, sequencing
- Review Engine is a separate microservice (`services/review-engine`)

---

### Step 3 — Refinement with score comparison (2–3 min)

1. In **Refine with Text or Voice**, enter:  
   `Add a collaborative group activity for the middle section`
2. Click **Apply Refinement**

**Show:**
- Plan updates (new Collaborative Classroom Activity section or core teaching change)
- Evaluation panel opens automatically
- **Overall score: X/10 (was Y/10) ▲**
- Per-dimension **was** values and ▲/▼ deltas
- Refinement session history

**Important — explain to examiner:**
- After **Apply Refinement** → **heuristic re-score only** (fast, ~1–2 s)
- **LLM-as-Judge** appears only when you click **Evaluate** again
- This split keeps refinement responsive while preserving deep evaluation on demand

**Optional — voice:**
- Click 🎤 next to refinement box → speak → **Apply Refinement**

**Talking points:**
- Voice Runtime (Whisper STT) → transcript → refinement loop
- SQLite stores conversation history (`data/orchestrator.db`)
- Fast-path heuristic refinement for common requests (`local_llm.py`)

---

### Step 4 — Teaching resources (1–2 min)

1. Click **Generate Quiz, Activity & Worksheet**

**Show:** Three resource types grounded in the current lesson plan.

**Talking point:** Instructional alignment — same plan context drives quiz/activity/worksheet generation.

---

### Step 5 — Import path (optional, 1 min)

If time permits:
1. **Start New Session** → **Import & Evaluate Existing Plan**
2. Paste a teacher-authored draft → enter workspace → **Evaluate**

**Talking point:** Review engine works on **any** plan, not only AI-generated ones.

---

### Step 6 — Evaluation evidence (2–3 min)

Open the **Reports & Evaluation** tab in the teacher dashboard (header nav). Click **Refresh** after running benchmarks in a terminal to pull the latest artifacts from disk.

**What the charts show:**
- **Latency** — local template baseline (~5 ms P50) vs Ollama full run (~1.8 s P50 with `llama3.2`)
- **Generation quality** — BLEU, ROUGE-L, relevance from `ollama-full-*.json`
- **Retrieval comparison** — 5 arms including hybrid-RRF and LangChain ensemble (`retrieval-comparison.json`)
- **Judge agreement** — heuristic vs LLM-as-judge on 20 goldens, with Pearson *r* and MAD (`judge-agreement.json`)
- **Copilot vs naive LLM** — RAG-grounded vs `skip_retrieval` baseline (citations: 3 vs 0)
- **Vector DB scalability** — linear-scan vs Chroma P50 at 50/200/1000 chunks (`vector-scale-benchmark.json`)
- **Raw evidence table** — filenames and timestamps for examiner traceability

**Demo moment:** run `make benchmark` (or `make benchmark-vector-scale`) in a terminal, click **Refresh** in the Reports tab, and walk the panel through the updated numbers live.

**Talking point:** Low BLEU with local provider is expected; Ollama improves lexical overlap while RAG maintains relevance and structural citations that naive LLM cannot produce.

---

### Step 7 — Architecture wrap-up (1–2 min)

Walk through:
- `docs/lesson_plan_generator.png`
- `docs/architecture/app-servers-flow.md`
- `libs/shared-contracts/openapi/copilot-api.yaml`

**Say:** Five runtime components — React dashboard, Node gateway, three Python FastAPI services. Clean API contracts for future platform integration.

---

## Expected outputs (pass/fail)

| Check | Pass criteria |
|-------|----------------|
| Generation | Title mentions Fractions + Grade 6; 4+ sections |
| RAG | Citations list non-empty |
| Evaluate | 7 heuristic dimensions + LLM judge (if Ollama up) |
| Refine | Plan content changes; score deltas visible |
| Resources | quiz + activity + worksheet returned |
| Health | `make status` all OK |

---

## Fallback plan

| Issue | Action | What to tell examiner |
|-------|--------|----------------------|
| Ollama 404 | `ollama list` → fix `LLM_MODEL` in `.env` → `make restart` | Model adapter + circuit breaker to local template |
| Ollama slow / timeout | Use `LLM_MODEL=llama3.2` or `LLM_PROVIDER=local` | Trade-off: speed vs generation quality |
| Template-style output | Ollama failed JSON parse or not running | Graceful degradation design |
| Gateway 502 | `make status`; check `.env` service URLs | Microservice health isolation |
| Empty citations | `make rag-index` + restart orchestrator | RAG index build pipeline |
| Dashboard FAIL | `make restart` (Vite background fix in `dev.sh`) | Dev orchestration, not production deploy |
| Wrong topic (e.g. Matrices) | Demo **Fractions only** | RAG corpus scope limitation |

---

## Viva Q&A map (updated)

| Question | Answer |
|----------|--------|
| Why microservices? | Independent services, clear dissertation boundaries, separate scaling of LLM / review / voice |
| How is curriculum grounding done? | Local RAG index (`data/processed/rag_index.json`), hybrid BM25 + dense retrieval |
| Is review AI or rule-based? | **Both** — 7 heuristic modules + optional LLM-as-judge |
| Why not auto-review on generate? | UX redesign: on-demand evaluation reduces cognitive overload; refine uses fast heuristic re-score |
| How do you measure quality? | BLEU, ROUGE-L, relevance, rubric benchmarks, judge agreement, WER for STT |
| Real voice? | faster-whisper STT in voice-runtime; inline mic in refinement panel |
| Data privacy? | Local Ollama + local RAG; see `docs/dissertation/ethics-data-handling.md` |
| Novel contribution? | Integrated multimodal copilot with dual pedagogical scoring and refinement score deltas |
| Limitations? | Small RAG corpus, no auth, JSON fragility from smaller LLMs, human pilot pending |
| Production path? | OpenAPI contracts, adapter pattern for LLM/voice, gateway as single entry point |

---

## Divergence from abstract slides (acknowledge proactively)

| Abstract said | Implementation does |
|---------------|----------------------|
| "Every plan is automatically reviewed" | Review is **on-demand**; heuristic re-score after refine only |
| "Phase 1–3 future work" | **Prototype is built** — demo is live system, not a plan |
| Voice as separate input mode | Voice is **inline** next to refinement box (better UX) |

**Frame it as:** "Based on UX iteration during implementation, we moved from push-review to pull-review while keeping the same seven-dimension evaluation framework."

---

## Post-demo commands (if examiner asks for live proof)

```bash
make verify
make test-python
npm --workspace apps/api-gateway run test
make eval-retrieval
LLM_PROVIDER=ollama make eval-judge
./scripts/capture_api_evidence.sh
```

---

## PPT slide mapping

| Demo step | Abstract slide |
|-----------|----------------|
| Problem framing | Slide 3 |
| Objectives / 7 dimensions | Slides 4, 8A |
| Architecture live | Slides 7–8 |
| Progress (built system) | Slide 9 (update: "implemented") |
| Metrics | New slide from benchmark artifacts |
| Limitations / future | Slide 11 (update: auth, vector DB, pilot study) |
