# Limitations and Future Enhancements

The mid-semester panel feedback noted that limitations and future work were scattered
across `methodology.md`, `docs/product/product-integration-roadmap.md`, and informal
notes rather than presented as one consolidated dissertation chapter. This document is
that consolidation: current limitations first (grouped by category, with explicit small-N
pilot caveats), then future work triaged by feasibility (Tier 1/2/3), so a reader gets
one coherent picture instead of having to cross-reference several files.

---

## 1. Current limitations

### 1.1 Evaluation methodology limitations

- **Voice runtime uses a text simulator for STT in parts of the prototype**; real ASR via
  `faster-whisper` exists (`POST /v1/voice/transcribe-audio`) but the typed-transcript
  simulator path remains as a fallback and is what most of the demo flow exercises.
- **BLEU/ROUGE measure lexical overlap, not pedagogical adequacy.** A generated plan can
  score low on BLEU/ROUGE while still being pedagogically sound (different wording, same
  quality), or vice versa. These metrics are reported as *one* signal among several
  (relevance, 7-dimension rubric, LLM-judge agreement), never in isolation.
- **Rule-based (heuristic) review is transparent but not equivalent to expert human rubric
  scoring.** The heuristic scorer is explainable and reproducible, which is valuable for a
  product, but it is a proxy for pedagogical judgment, not a replacement for it — this is
  exactly why the LLM-as-judge comparison and its Pearson-r agreement analysis exist
  (see `results-template.md` and the judge-agreement discussion).
- **Ollama-based generation quality depends on hardware and the selected model weights.**
  The benchmark numbers in this dissertation reflect one specific model (`llama3.2`, 3B
  parameters) on one specific machine; they are not a claim about LLM quality in general.

### 1.2 Small-N pilot caveats (explicit, not hidden)

- **Golden/reference set size.** The generation-quality benchmark (BLEU/ROUGE/relevance)
  and the judge-agreement study both run against a golden set that started at 5 cases and
  was scaled to ~20 for this submission (see the retrieval/eval hardening work tracked in
  the final-submission plan, Phase A). Twenty cases is still a small sample for
  statistical claims; means are reported with standard deviation rather than as bare point
  estimates specifically to avoid overstating precision from a small N.
- **Rubric case set.** Similarly scaled from 10 to ~20 hardcoded topic/grade/subject
  combinations — broader than the original set, but still a designed sample, not a random
  sample of real classroom lesson requests.
- **Human pilots (SUS, time-saved) are pending.** `docs/dissertation/results-template.md`
  documents this as "Pending pilot" rather than fabricating numbers. If a pilot runs with
  N=3-5 participants (the minimum named in `sus-instrument.md`/`time-saved-protocol.md`),
  that is still a small-N result and should be reported with that caveat explicitly in the
  final write-up — this document does not claim a pilot was run if it was not.
- **Retrieval evaluation query set.** Hardening this from 10 to a harder/larger query set
  (Phase A of the final-submission plan) still reflects designed queries, not queries
  sampled from real teacher usage logs (none exist yet, since there is no production
  deployment).

### 1.3 Architectural/scope limitations

- **Local RAG corpus is small and manually curated** (`data/curated/`); it is
  representative of the *shape* of a real district corpus, not a real one.
- **Single-tenant, single-instance deployment.** No multi-tenant corpus isolation exists
  in the default path (a stub is added per the Definition-of-Done checklist, but it is
  explicitly a stub, not a production multi-tenant system — see
  [scalability-deployment.md](scalability-deployment.md)).
- **No authentication in the default path.** An auth/SSO adapter stub exists to show the
  contract shape, but there is no real identity provider integration.
- **Not production-hardened.** As stated plainly in `README.md`: "this project is intended
  for academic and prototype engineering use. It is not yet a hardened production
  release." Adding Docker Compose coverage, a vector database option, and a health view
  narrows this gap but does not close it.

### 1.4 Ethical/data-handling scope

Per `ethics-data-handling.md`: the system is a prototype, not a production multi-tenant
service; participant identifiers in any pilot data are anonymized (`P001`, …), no PII is
committed to repository artifacts, and voice is a simulator in the primary demo path
rather than always using real captured audio with consent flows. These constraints are
appropriate for a dissertation prototype but would need a real data-governance and consent
process before any real classroom deployment.

---

## 2. Future work

Framed explicitly as **future work, not built** — the goal is to show a credible,
feasibility-triaged roadmap rather than a flat wishlist. (Adapted from the final-submission
planning document's own roadmap section, written up here as dissertation prose.)

### Tier 1 — Near-term, highly plausible extensions (next sprint)

- **Closed-loop quality learning.** Feed teacher accept/reject/edit actions on suggestions
  back into the heuristic rubric weights (a lightweight learning-to-rank layer over the
  7 dimensions) — turns the static rubric into a system that improves from real usage.
- **Multi-standard alignment.** Map a single generated plan simultaneously against
  multiple curricula (CBSE / IB / Common Core) via a standards ontology, so one generation
  serves multiple school systems — a direct extension of the existing RAG citation
  mechanism.
- **Differentiated plan variants.** Auto-generate 2-3 versions of the same lesson at
  different ability levels (support / core / stretch) from one request — a natural
  extension of the existing refine loop.
- **Active-learning retrieval curation.** When retrieval confidence is low (small RRF
  margin between top candidates), flag the query for a curator to add corpus content —
  turns the RAG coverage gap into a self-improving pipeline instead of a static one.

### Tier 2 — Distinctive, demo-worthy differentiators (6-12 month roadmap)

- **Fine-tuned pedagogical judge.** Distill the heuristic + LLM-judge dual-scoring data
  (the judge-agreement study is the seed dataset) into a small fine-tuned/distilled model
  that scores as well as the LLM judge at a fraction of the latency/cost — a genuine
  research contribution (model distillation for pedagogical evaluation) that would turn
  Ollama's ~10s latency into a sub-second one.
- **Generative visual aids.** Extend teaching-resource generation beyond quiz/activity/
  worksheet text to auto-generated diagrams/slide decks (e.g. fraction strips, number
  lines) using a lightweight image-generation or templated SVG pipeline tied to the same
  lesson context.
- **Outcome-correlated quality loop.** If classroom outcome data becomes available (quiz
  scores, engagement proxies), correlate it back to the 7-dimension scorecard to
  empirically validate *which* dimensions actually predict better learning outcomes —
  moves the rubric from "expert-designed" to "outcome-validated."
- **On-device / offline mode.** Package a quantized small model + local RAG index for
  fully offline use in low-connectivity schools — ties directly into the existing
  local-first, privacy-preserving design (ADR-4 in `architecture-decisions.md`) and is a
  strong real-world-impact narrative.

### Tier 3 — Moonshot / stretch vision (long-term direction)

- **Multi-agent lesson-to-term planner.** Extend single-lesson generation to a full-term
  curriculum planning agent that sequences lessons, tracks pacing drift against the pacing
  guide, and re-plans when a class falls behind.
- **Real-time classroom co-pilot.** Live voice-assisted in-classroom coaching that listens
  (with consent) and suggests formative-check prompts in the moment, extending the
  existing Whisper STT pipeline from post-hoc refinement to live use.
- **Federated corpus learning across districts.** Districts contribute anonymized usage
  signal to improve shared rubric weights without sharing raw student/teacher data — a
  privacy-preserving, federated-learning framing that is defensible academically and
  aligns with the existing compliance-boundary stance (`compliance-boundary.md`).

---

## 3. How this maps back to the panel feedback

| Panel feedback | Where it's now addressed |
| --- | --- |
| Limitations scattered | This document (consolidated, single source of truth) |
| Future work not triaged by feasibility | §2, explicit Tier 1/2/3 |
| Small-N caveats not called out | §1.2, explicit and specific to each dataset |
| Scalability/production-readiness gaps | Cross-referenced to [scalability-deployment.md](scalability-deployment.md) |
| Architectural rationale | Cross-referenced to [architecture-decisions.md](architecture-decisions.md) |
