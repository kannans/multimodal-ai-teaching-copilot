# Architecture Overview

This is the single document to read (or walk through live, in a viva/demo) to understand
how the whole system fits together — plain language first, technical detail second. More
detailed, narrower documents exist under `docs/architecture/` (system context, container
view, sequence flows, threat model) and `docs/dissertation/architecture-decisions.md`
(the *why* behind each choice below); this document is the map that ties them together.

---

## 1. The system in one paragraph

A teacher types (or speaks) a lesson request — subject, grade, topic, learning
objectives, optionally some reference material. The system looks up relevant curriculum
content, asks a language model to draft a lesson plan grounded in that content, scores the
plan across seven pedagogical dimensions, and lets the teacher refine it conversationally.
Everything the teacher sees comes from one web app; everything that app talks to goes
through one gateway; behind that gateway are three independent Python services that each
own one job (generate/orchestrate, review/score, transcribe voice).

---

## 2. The five services, in plain terms

| Service | Plain-language job | Port |
| --- | --- | --- |
| **Teacher Dashboard** | The web app the teacher actually uses | `:5173` |
| **API Gateway** | The single front door — the dashboard only ever talks to this | `:8000` |
| **Lesson Orchestrator** | Generates plans, retrieves curriculum context, manages refinement history | `:8001` |
| **Review Engine** | Scores any lesson plan (AI-generated or teacher-authored) across 7 pedagogical dimensions | `:8002` |
| **Voice Runtime** | Converts speech to text for voice-driven refinement | `:8003` |

Why split like this instead of one big program: see ADR-1 in
[architecture-decisions.md](dissertation/architecture-decisions.md) — short version, each
of these has a different job, a different runtime dependency, and (for Review Engine
specifically) needs to work standalone even without generation, per the product roadmap's
"review any plan" capability.

---

## 3. End-to-end request flow

```mermaid
flowchart LR
    Teacher["Teacher"] --> Dashboard["Teacher Dashboard\n:5173"]
    Dashboard --> Gateway["API Gateway\n:8000"]

    Gateway -->|"generate / refine / resources"| Orchestrator["Lesson Orchestrator\n:8001"]
    Gateway -->|"review"| Review["Review Engine\n:8002"]
    Gateway -->|"transcribe"| Voice["Voice Runtime\n:8003"]

    Orchestrator -->|"retrieve context"| Retrieval["Hybrid Retrieval\nBM25 + dense + RRF"]
    Retrieval --> Index["RAG Index\nlinear-scan JSON (default)\nor Chroma vector DB (opt-in)"]
    Orchestrator -->|"generate"| LLM["LLM Adapter\nlocal template or Ollama"]
    Orchestrator -->|"persist history"| Store["SQLite"]
    Orchestrator -->|"score after generate/refine"| Review

    Gateway -->|"reads artifacts"| Reports["Reports & Evaluation\n(GET /v1/reports/summary)"]
    Reports --> Artifacts["artifacts/benchmark-results/\n(benchmarks, retrieval eval,\njudge agreement, SUS, etc.)"]
```

Read this left to right: the teacher never talks to anything except the dashboard; the
dashboard never talks to anything except the gateway; the gateway is a thin router with
one new exception — it also reads evaluation artifacts off disk for the in-app Reports
view (§6), since that's evidence already sitting on disk, not a live service call.

---

## 4. The retrieval-augmented generation (RAG) pipeline

This is the part responsible for the system's core promise — **plans are grounded in real
curriculum content, not invented by the model.**

```mermaid
flowchart TB
    Query["Teacher's request\n(subject, grade, topic, objectives)"] --> BM25["BM25\nlexical / exact-term match"]
    Query --> Dense["Dense embeddings\nbge-small-en-v1.5"]
    BM25 --> RRF["Reciprocal Rank Fusion"]
    Dense --> RRF
    RRF --> TopK["Top-k grounded snippets + citations"]
    TopK --> Prompt["LLM prompt\n(context injected)"]
    Prompt --> Plan["Generated lesson plan\nwith citations"]
```

Two retrieval methods are fused (not just one) because lexical and semantic matching fail
in different, complementary ways — see ADR-2 for the full reasoning, and
`scripts/eval_retrieval.py` / the in-app Reports view for the measured comparison across
keyword-overlap, BM25-only, dense-only, this hybrid method, and a LangChain-orchestrated
pipeline run on the identical corpus and queries (the "alternate approaches" evidence the
panel asked for).

**Where the vector database fits.** The index that both BM25 and dense scoring read from
is, by default, a JSON file scanned linearly — fine at today's corpus size, a known
bottleneck at scale (see [scalability-deployment.md](dissertation/scalability-deployment.md)).
An additive, opt-in backend (`RAG_DENSE_BACKEND=chroma`, with `RAG_CHROMA_PATH` /
`RAG_CHROMA_COLLECTION`) routes the same dense-scoring step through a real, embedded
vector database (Chroma) via LangChain instead, with zero change
to the BM25/RRF logic around it. The default path is untouched either way — this is a
strictly additive upgrade, not a rewrite.

---

## 5. Review, refine, and the score-delta loop

```mermaid
flowchart LR
    Plan["Lesson plan\n(AI-generated or teacher-authored)"] --> Review["Review Engine"]
    Review --> Heuristic["7-dimension heuristic scorecard\n(fast, transparent)"]
    Review -.->|"optional, LLM_PROVIDER=ollama"| Judge["LLM-as-judge scorecard\n(independent second opinion)"]
    Heuristic --> Teacher["Teacher sees scores + suggestions"]
    Judge --> Teacher
    Teacher -->|"Refine"| Orchestrator["Orchestrator re-generates\nwith conversation history"]
    Orchestrator --> Review
    Review --> Delta["Score delta shown\n(was X -> now Y, +/-)"]
```

Review works on **any** structured plan, not only ones this system generated — that's a
deliberate product decision (score a teacher-authored plan directly), not just a
side-effect of the architecture.

---

## 6. Evaluation evidence, made visible

Historically, all evaluation evidence (latency, BLEU/ROUGE, the pedagogical rubric,
retrieval comparison, judge agreement, SUS, the naive-LLM baseline comparison, and the
vector-database scalability chart) lived as raw JSON/Markdown files under
`artifacts/benchmark-results/`. The in-app **Reports & Evaluation** view in the teacher
dashboard now surfaces all of this as live charts, reading the same files via
`GET /v1/reports/summary` on the gateway — so a viva demo can end on "open the Reports
tab" instead of switching to slides or a terminal.

---

## 7. What's deliberately *not* built (and why that's fine to say out loud)

- **No hosted LLM API** — everything runs locally via Ollama, by design (ADR-4):
  reproducible, offline-capable, and keeps data on the machine.
- **No production auth, monitoring, or multi-tenancy in the default path** — stubs exist
  to show the intended contract shape (per the product roadmap and the Definition-of-Done
  checklist), but this is explicitly a dissertation prototype, not a hardened product. See
  [limitations-and-future-work.md](dissertation/limitations-and-future-work.md) for the
  full, honest list.

---

## 8. Where to go next

| Question | Document |
| --- | --- |
| *Why* was each architectural choice made? | [dissertation/architecture-decisions.md](dissertation/architecture-decisions.md) |
| How does this scale, and what's the production path? | [dissertation/scalability-deployment.md](dissertation/scalability-deployment.md) |
| What are the limitations, and what's future work? | [dissertation/limitations-and-future-work.md](dissertation/limitations-and-future-work.md) |
| What metrics are measured, and why these specific ones? | [dissertation/experiment-design.md](dissertation/experiment-design.md) |
| Detailed request/response sequences | [architecture/sequence-flows.md](architecture/sequence-flows.md) |
| Security/threat considerations | [architecture/threat-model.md](architecture/threat-model.md) |
