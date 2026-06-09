# Product Vision and Integration Roadmap

This document describes how the standalone copilot evolves from dissertation prototype into a **deployable education product** while respecting the compliance boundary: **no proprietary enterprise code copying — adapter/API integration only**.

## Product positioning

Teachers spend significant time on lesson planning, alignment to standards, and quality review. Existing tools help organize plans but rarely offer:

1. **Multimodal AI generation** grounded in district curriculum and uploaded materials
2. **Automated pedagogical quality review** on both AI-generated and teacher-authored plans
3. **Closed-loop refinement** with voice/text and persistent session history
4. **Supplementary resource generation** tied to the same plan context

This copilot is designed as a **decision-support layer** that complements existing lesson planning workflows — not a replacement for core planner UX.

## Unique differentiators (vs generic ChatGPT lesson tools)

| Capability | Why it matters |
| --- | --- |
| Standards-grounded RAG | Plans cite curriculum chunks, not hallucinated standards |
| 7-dimension pedagogical scorecard | Actionable quality signal teachers and coaches trust |
| Review any plan | Score teacher-authored plans, not only AI output |
| Reference material input | Upload district scope docs, textbook excerpts, pacing guides |
| Refinement loop + history | Iterative co-editing model aligned to teacher workflow |
| Service boundaries + OpenAPI | Clean embed path into external LMS/planner via API gateway |

## Current product-ready features (this repo)

- Generate lesson plan with RAG citations
- Review existing teacher plan (standalone API + dashboard)
- Reference material paste/upload for grounded generation
- Refine with conversation history
- Teaching resource generation (quiz/activity/worksheet)
- Ollama/local LLM adapter with fallback
- Benchmark and evidence pipeline for quality tracking

## Platform integration architecture (adapter-only)

```mermaid
flowchart LR
    subgraph host [Host Lesson Planner]
        LP[Planner UI]
        Embed[Copilot Embed Widget]
    end
    subgraph copilot [Standalone Copilot]
        GW[API Gateway]
        LO[Orchestrator]
        RE[Review Engine]
    end
    subgraph platform [External Platform APIs]
        Auth[Auth / SSO]
        Plans[Lesson Plan Store]
        Standards[Standards Corpus]
    end
    LP --> Embed
    Embed --> GW
    GW --> LO
    GW --> RE
    Embed -.->|future adapter| Auth
    LO -.->|future adapter| Standards
    RE -.->|future adapter| Plans
```

### Phase 1 — Standalone product (now)

- Ship full copilot as independent service
- Teachers use dashboard or API directly
- RAG index from local/district `.md` / `.txt` standards files

### Phase 2 — Embedded product (next)

- iframe or React widget in an external lesson planner
- Pass `lesson_plan` JSON into `/v1/lesson-plans/review`
- Pass subject/grade/topic context into `/v1/lesson-plans/generate`
- SSO token validation adapter at gateway (no proprietary source import)

### Phase 3 — Platform-connected product

- Pull standards corpus from district standards API into RAG indexer
- Save reviewed/improved plans back via public plan API
- District admin: upload corpus, tune rubric weights, view aggregate quality metrics
- Real Whisper STT + district-approved LLM endpoint

## Standards and corpus management (not ML training)

The system does **not** fine-tune models on day one. District standards are ingested via:

```bash
# 1. Place standards, rubrics, pacing guides in data/curated/
make rag-index

# 2. Restart orchestrator to load updated index
make restart
```

For production deployment, replace local folders with:

- Scheduled sync from district standards service → RAG indexer
- Versioned corpus per district/tenant
- Audit log of which corpus version grounded each generation

## Review model (product behavior)

Review is **content-based**, not source-based:

- Input: any structured lesson plan (`title` + `sections[]`)
- Output: 7 dimension scores + improvement suggestions
- Works on AI-generated plans, teacher-authored plans, or pasted text

Review does **not** rewrite the plan unless the teacher triggers **Refine**.

## Metrics for product success

| KPI | Measurement |
| --- | --- |
| Time to first draft | Latency + time-saved study |
| Plan quality uplift | Score delta before/after copilot review |
| Standards alignment | Citation hit rate + relevance score |
| Teacher adoption | SUS + weekly active embed usage |
| Coach efficiency | Rubric consistency across subjects |

## Compliance reminder

- Keep this repository standalone until formal integration approval
- Integrate via documented OpenAPI contracts and auth adapters
- Do not import proprietary enterprise application source into this repo

## Recommended next engineering investments

1. SSO auth adapter at API gateway
2. Lesson plan import/export JSON schema mapping for host platforms
3. District corpus sync job for RAG indexer
4. Real STT/TTS for voice modality
5. Admin dashboard for corpus versions and usage metrics (not raw request log dumps)
