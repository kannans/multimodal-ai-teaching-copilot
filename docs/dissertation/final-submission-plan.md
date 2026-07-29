# Chalk Copilot — Final Submission, Demo & Product Roadmap

> Status: mid-semester grade GOOD. Weakest scored dimension: "Analysis of alternate
> approaches" (3/5). This plan closes that gap, hardens the dissertation for final
> submission, prepares a high-impact demo, and lays out a credible path from
> prototype → product → innovation-grade future work.

---

## 1. Executive Summary

The system (5 services: dashboard, gateway, orchestrator, review-engine,
voice-runtime; hybrid BM25+dense RAG; 7-dimension pedagogical scoring; Ollama
LLM adapter) is architecturally sound and already dissertation-appropriate.
What's missing is **comparative rigor** (vs. alternate approaches),
**quantitative depth** (sample sizes, statistical framing), and **written
coverage** of scalability / deployment readiness / limitations / future work.
None of this requires re-architecture — it requires targeted evaluation work
and four new/expanded documents.

---

## 2. Current State Snapshot

| Area | Status | Evidence |
|---|---|---|
| Core workflow (generate/review/refine/resources/voice) | Built & working | `services/*`, `apps/*` |
| Hybrid RAG (BM25 + dense + RRF) | Implemented, but in-memory linear scan, no ANN index | `services/rag-indexer/src/index/hybrid.py` |
| Pedagogical scoring | 7 heuristic dimensions + LLM-as-judge | `services/review-engine` |
| Automated benchmarks | Latency, BLEU/ROUGE, relevance, rubric | `artifacts/benchmark-results/` |
| Retrieval comparison | Exists but **all 4 methods tie at 0.9/0.9** (corpus too small: 9 docs, 10 queries) | `retrieval-comparison.json` |
| Baseline vs. alternate approaches | **Missing entirely** | — |
| Human pilot (SUS / time-saved) | **Pending** | `results-template.md` |
| Scalability discussion | **Missing entirely** | — |
| Deployment readiness | 5/5 app services dockerized; no auth/TLS yet | `docker-compose.yml` |
| Limitations / future work | Scattered, not consolidated | `methodology.md`, `product-integration-roadmap.md` |
| UI polish | One known bug (raw float in score delta) | `apps/teacher-dashboard/src/app/App.tsx` |
| Evaluation evidence UX | All reports are raw JSON/MD files, no in-app view | `artifacts/benchmark-results/` |

---

## 3. Feedback → Root Cause → Fix Map

| Panel comment | Root cause | Fix |
|---|---|---|
| Benchmarking with existing approaches | No comparison arm exists | Add naive-LLM-baseline benchmark (Phase A) |
| Quantitative performance analysis | N=5 golden set, N=10 rubric set | Scale to N≈20, report mean ± spread |
| Retrieval strategy justification | Corpus/query set too easy — all methods tie | Expand corpus + harder queries until hybrid wins visibly |
| Architectural decisions justification | No ADR doc | Write `architecture-decisions.md` |
| Evaluation methodology justification | Rationale not written down | Add "why these metrics" section to `experiment-design.md` |
| Scalability | Not discussed anywhere | Write `scalability-deployment.md` |
| Deployment readiness | Partial docker, no auth/monitoring | Same doc + roadmap phases |
| Limitations / future enhancements | Scattered | Consolidate into one dissertation chapter |

---

## 4. Phase A — Academic Rigor Closure (do first, highest leverage)

**Goal:** move "Analysis of alternate approaches" from 3/5 toward 5/5.

1. **Naive-LLM baseline benchmark**
   - Reuse `scripts/benchmark_generation.py` / `scripts/benchmark_rubric.py` with RAG and review disabled.
   - Report side-by-side: BLEU/ROUGE/relevance/rubric score, latency, hallucination rate (manually spot-check whether standards/citations are invented).
   - Output: `artifacts/benchmark-results/baseline-vs-naive-llm.md`.
2. **Retrieval eval hardening**
   - Expand `data/curated/` beyond 9 docs (add near-duplicate distractors, multi-topic docs).
   - Add harder/paraphrased/ambiguous queries to `scripts/eval_retrieval.py`.
   - Target outcome: hybrid-RRF Hit-Rate@3/MRR measurably above BM25-only and dense-only on the harder subset.
3. **Scale golden + rubric sets** from 5→~20 and 10→~20 cases; report mean ± std dev, not a bare mean.
4. **Judge-agreement study extension** — re-run `scripts/eval_judge_agreement.py` on the larger set; report Pearson r per dimension with confidence discussion (current `judge-agreement.json` has r as low as -0.514 on some dimensions — worth explaining, not hiding).

---

## 5. Phase B — Missing Documentation (parallelizable with Phase A)

1. `docs/dissertation/architecture-decisions.md` — ADR-style, one page per decision:
   - Microservices vs. monolith
   - Hybrid RAG vs. pure vector search
   - Local JSON+linear-scan vs. vector DB (see Phase D)
   - Ollama-local vs. hosted LLM API
   - SQLite vs. managed DB
2. `docs/dissertation/scalability-deployment.md`:
   - Current bottlenecks: full JSON reindex + reload per request (`_load_index()`), O(n) BM25 recompute per query, no ANN index, single Ollama instance, no horizontal scaling.
   - Production path: containerize all 5 services (gateway + dashboard currently missing from `docker-compose.yml`), add reverse proxy/TLS, add auth (SSO adapter per `product-integration-roadmap.md`), swap JSON index for FAISS/pgvector, add request queue in front of LLM calls, add monitoring/alerting.
3. **Consolidated "Limitations & Future Enhancements" chapter** — pull content already written in `methodology.md` (Limitations section) and `product-integration-roadmap.md` (Phase 2/3) into one visible dissertation section; add explicit small-N pilot caveats.
4. Add a short "why these metrics" rationale to `docs/dissertation/experiment-design.md`.

---

## 6. Phase C — Human Evidence

1. Run **SUS pilot** (N=3-5 minimum) using `docs/dissertation/sus-instrument.md` → `scripts/score_sus.py`.
2. Run **time-saved pilot** using `docs/dissertation/time-saved-protocol.md`.
3. Update `docs/dissertation/results-template.md` with real numbers, replacing "Pending pilot."
4. Re-run `make benchmark`, `make eval-retrieval`, `./scripts/capture_api_evidence.sh` fresh so all artifacts have current timestamps/git SHA.

---

## 7. Phase D — Optional Technical Upgrade (Scalability Proof)

Not required, but strong evidence for the scalability chapter and generates a genuinely new chart:

1. Add FAISS (or Chroma) as an alternate local vector-index backend behind the same `dense_scores()` interface in `services/rag-indexer/src/index/hybrid.py` / `services/lesson-orchestrator/src/adapters/retrieval/local_retrieval.py`.
2. Synthetically scale the corpus (50 / 200 / 1000 chunks) and benchmark query latency: current linear-scan JSON vs. FAISS index.
3. Plot latency-vs-corpus-size for both — this single chart answers "scalability" with data, not prose.
4. Keep it as an **additive** backend (env-flag toggle), don't rip out the working JSON path — de-risks the change this close to submission.

---

## 8. Phase E — In-App Reports & Benchmarks Dashboard

**Goal:** surface all evaluation evidence (latency, BLEU/ROUGE, rubric, retrieval
comparison, judge agreement, SUS, baseline-vs-naive-LLM) as live charts inside
the teacher-dashboard itself, instead of raw JSON/MD files on disk. This turns
Step 6 of the demo ("switch to slides or terminal artifacts") into an in-product
moment, and doubles as the screenshot source for the dissertation appendix.

1. **New gateway route(s)** — flat `app.get(...)` pattern already used in `apps/api-gateway/src/main.ts`:
   - `GET /v1/reports/summary` — server-side reads and parses the latest of each artifact in `artifacts/benchmark-results/` (baseline latency/BLEU/ROUGE/rubric, Ollama run, `retrieval-comparison.json`, `judge-agreement.json`, `stt-wer.json`, SUS score) into one consolidated JSON payload.
   - Optional `GET /v1/reports/history` — lists all timestamped runs (`baseline-*.json`, `ollama-*.json`) to show a trend over time (extra evidence of "comprehensive experimental validation").
2. **New "Reports & Evaluation" view** in `apps/teacher-dashboard` — one more `ViewState` value alongside the existing `'landing' | 'generating' | 'workspace'` (no router library needed), with a nav toggle to switch in/out of the workspace.
3. **Chart sections to render:**
   - Latency: grouped bar, Generate/Refine × Local/Ollama, P50/P95
   - Generation quality: grouped bar, BLEU / ROUGE-L / Relevance
   - Pedagogical rubric: bar or radar across the 7 dimensions
   - Retrieval comparison: grouped bar, Hit-Rate@3 / MRR per retriever (keyword / BM25 / dense / hybrid)
   - Judge agreement: heuristic vs. LLM mean per dimension + Pearson r
   - SUS score: gauge/donut with interpretation band (below 50 / 50–68 / 68+)
   - Copilot vs. naive-LLM baseline (once Phase A's new artifact exists): side-by-side grouped bar
   - Raw evidence table with download links per artifact (keeps raw-data credibility for an examiner who wants to check the source)
4. **Charting library:** add `recharts` (small, React-native, one new dependency) — the dashboard currently has zero chart dependencies, so this is a clean addition, not a refactor.
5. **"Refresh" button, not "Run" button:** the page just re-calls `/v1/reports/summary` (re-reads files from disk). Run `make benchmark` manually in a terminal during the viva, click Refresh, watch numbers update live — a strong demo moment without exposing command execution over HTTP.
6. **Effort estimate:** gateway route ~30–60 min; Reports page with 6–7 chart sections + styling ~half a day; history/trend view + Refresh wiring ~1–2 hours extra.
7. **Demo script update:** replace Step 6 of `docs/dissertation/viva-demo-script.md` ("switch to slides or terminal artifacts") with "open the Reports tab."

---

## 9. Phase F — Demo Wow-Factor

1. **Fix the float-precision bug** in score delta rendering (`Math.abs(overallDelta)` in `apps/teacher-dashboard/src/app/App.tsx`, lines ~272-306) — round to 1 decimal.
2. **Side-by-side wow moment**: same prompt through Copilot (cited/grounded) vs. raw LLM call (generic/hallucinated) shown live — this visually answers "alternate approaches" in the room.
3. Add a progress/streaming indicator during generation (Ollama P50 ≈10.8s, P95 ≈17.8s per `ollama-20260706-092515.md`) so dead air doesn't undercut the demo.
4. Rehearse full flow on `LLM_PROVIDER=ollama`: generate → evaluate (heuristic + judge) → refine with score deltas → resources → import/review existing plan → **Reports tab** (Phase E).
5. Walk the fallback table in `docs/dissertation/viva-demo-script.md` once before the real thing.

---

## 10. Phase G — Report Compliance (WILP guidelines, do last)

- Cover, Title page, Acknowledgements, Abstract Sheet (≤200 words + Key Words + Project Area), Table of Contents with decimal numbering.
- Body must be **text-selectable**, not scanned images (only signature pages may be scanned).
- Final PDF ≤ 10 MB, submitted via Viva portal with Final Presentation + Mentor Evaluation Form.
- Run plagiarism check before submission.
- Structure: Introduction → Main Text (methodology/experiments/results) → Conclusions/Recommendations → Appendices (screenshots, benchmark tables) → References → Glossary.
- Supervisor sign-off on the draft before final typing.

---

## 11. "Final Product Level" Definition of Done

To credibly claim this is beyond a dissertation prototype and toward a real product:

- [x] All 5 services containerized and orchestrated together (`docker-compose.yml` includes gateway + teacher dashboard)
- [ ] Auth/SSO adapter at the gateway (stubbed is acceptable — show the contract)
- [ ] Vector-index backend that scales past a single-digit-document corpus (Phase D)
- [ ] In-app Reports & Benchmarks dashboard surfacing live evaluation evidence (Phase E)
- [ ] Monitoring/health dashboard beyond `make status` CLI checks
- [ ] Multi-tenant corpus versioning (per-district/per-school RAG index, per `product-integration-roadmap.md` Phase 3)
- [ ] Automated CI (lint/test/build) — check if this exists; if not, add a minimal GitHub Actions workflow for credibility
- [ ] Real human pilot data (Phase C) closing the "does it actually help teachers" loop

---

## 12. Innovation-Level Future Work (the "impress" section)

Frame these explicitly as **future work**, not built — this is what turns a solid
dissertation into a memorable one. Group by ambition level so it reads as
credible roadmap, not hand-waving.

### Tier 1 — Near-term, highly plausible extensions
- **Closed-loop quality learning**: feed teacher accept/reject/edit actions on
  suggestions back into the heuristic rubric weights (a lightweight learning-to-rank
  layer over the 7 dimensions) — turns the static rubric into a system that improves
  from real usage.
- **Multi-standard alignment**: map a single generated plan simultaneously against
  multiple curricula (CBSE / IB / Common Core) via a standards ontology, so one
  generation serves multiple school systems — directly extends your existing RAG
  citation mechanism.
- **Differentiated plan variants**: auto-generate 2-3 versions of the same lesson
  at different ability levels (support / core / stretch) from one request — a
  natural extension of the existing refine loop.
- **Active-learning retrieval curation**: when retrieval confidence is low (small
  RRF margin between top candidates), flag the query for a curator to add corpus
  content — turns your RAG gap into a self-improving pipeline instead of a static one.

### Tier 2 — Distinctive, demo-worthy differentiators
- **Fine-tuned pedagogical judge**: distill your heuristic + LLM-judge dual-scoring
  data (`judge-agreement.json` is the seed dataset) into a small fine-tuned/distilled
  model that scores as well as the LLM judge at a fraction of the latency/cost —
  a genuine research contribution (model distillation for pedagogical evaluation)
  that turns Ollama's 10s latency problem into a sub-second one.
- **Generative visual aids**: extend teaching-resource generation beyond
  quiz/activity/worksheet text to auto-generated diagrams/slide decks (e.g. fraction
  strips, number lines) using a lightweight image-generation or templated SVG
  pipeline tied to the same lesson context.
- **Outcome-correlated quality loop**: if any classroom outcome data is available
  (quiz scores, engagement proxies), correlate it back to the 7-dimension scorecard
  to empirically validate *which* dimensions actually predict better learning
  outcomes — moves the rubric from "expert-designed" to "outcome-validated."
- **On-device / offline mode**: package a quantized small model + local RAG index
  for fully offline use in low-connectivity schools — ties directly into your
  existing local-first, privacy-preserving design (`ethics-data-handling.md`) and
  is a strong "real-world impact" narrative for a viva panel.

### Tier 3 — Moonshot / stretch vision (mention as long-horizon direction)
- **Multi-agent lesson-to-term planner**: extend single-lesson generation to a
  full-term curriculum planning agent that sequences lessons, tracks pacing drift
  against the pacing guide, and re-plans when a class falls behind.
- **Real-time classroom co-pilot**: live voice-assisted in-classroom coaching that
  listens (with consent) and suggests formative-check prompts in the moment,
  extending the existing Whisper STT pipeline from post-hoc refinement to live use.
- **Federated corpus learning across districts**: districts contribute anonymized
  usage signal to improve shared rubric weights without sharing raw student/teacher
  data — a privacy-preserving, federated-learning framing that's very defensible
  academically and aligns with your existing compliance-boundary stance.

**Presentation tip:** put Tier 1 items as "immediate next sprint," Tier 2 as
"6-12 month roadmap," Tier 3 as "long-term vision" — panels respond well to
future work that's clearly triaged by feasibility rather than a flat wishlist.

---

## 13. Suggested Sequencing (given limited runway)

1. Phase F item 1 (float bug) — 5 min, do immediately.
2. Phase A (baseline + retrieval hardening + scale golden set) — highest score impact.
3. Phase B (four docs) — writing, parallelizable with Phase A.
4. Phase C (pilots) — start recruiting now, scheduling is the bottleneck.
5. Phase E (reports dashboard) — build once Phase A/C produce real numbers, so the charts show current evidence rather than placeholders.
6. Phase D (FAISS proof) — optional, do if time allows after A/B/C.
7. Phase G (report compliance pass) — final polish, right before submission.
8. Section 12 — write into dissertation's "Future Work" chapter alongside Phase B's consolidated limitations section.
