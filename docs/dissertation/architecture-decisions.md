# Architecture Decision Records

This document captures the significant architectural decisions made while building the
standalone AI teaching copilot, in lightweight ADR form: **Context → Decision →
Alternatives considered → Consequences**. It exists to answer the panel feedback that the
dissertation needed explicit justification for architectural choices, not just a
description of what was built.

Each ADR also states what would change the decision — i.e. under what future condition
the current choice would be revisited. Status for all five: **Accepted** (in force in the
current codebase).

---

## ADR-1: Microservices vs. monolith

**Context.** The system has five logically distinct concerns: UI (teacher dashboard),
a single HTTP entrypoint (API gateway), lesson generation/orchestration, pedagogical
review/scoring, and voice/STT. These concerns have different runtime dependencies
(Node vs. Python), different scaling profiles (voice/STT and LLM calls are CPU/GPU-heavy
and slow; review scoring is fast and cheap), and map cleanly onto the dissertation's own
functional decomposition (generate → review → refine → resources).

**Decision.** Split into independent services — `apps/teacher-dashboard` (React),
`apps/api-gateway` (Node/Express), `services/lesson-orchestrator`,
`services/review-engine`, `services/voice-runtime` (Python/FastAPI) — communicating over
HTTP through contracts in `libs/shared-contracts/`, with the gateway as the single
entrypoint the dashboard talks to (see [docs/architecture-overview.md](../architecture-overview.md)).

**Alternatives considered.**
- **Single Python monolith** (one FastAPI app handling generation, review, and voice).
  Simpler to run and deploy for a single-developer dissertation project, and would have
  removed the need for a Node gateway entirely.
- **Modular monolith** (one process, internal module boundaries only, no network hop).

**Why not chosen.** A monolith would have blurred the review-engine boundary that the
product roadmap depends on (reviewing a plan is a standalone capability independent of
generation — see `docs/product/product-integration-roadmap.md`, "Review any plan").
It also would have coupled voice/STT's heavier runtime dependencies (`faster-whisper`)
to the always-on generation path. Given this is explicitly meant to demonstrate
"engineering-grade" service boundaries and contracts (per `README.md` §"Project Goals"),
the extra operational overhead of multiple services was accepted deliberately.

**Consequences.**
- *Positive*: independent deployability/scaling per service; review-engine is reusable by
  itself (already true for "review any plan" without generation); clear contract
  boundaries documented in OpenAPI make the eventual platform-embed story (Phase 2/3 of
  the product roadmap) straightforward.
- *Negative*: local dev requires 5 processes (`make start`); no service mesh/observability
  layer yet (all 5 app services are in `docker-compose.yml`, but production TLS/auth/
  monitoring remain future work); more moving parts to keep in sync via contracts.
- *Revisit when*: if the team scales down to a single maintainer indefinitely and the
  platform-embed roadmap is abandoned, collapsing review-engine back into the
  orchestrator process would reduce operational overhead with little functional loss.

---

## ADR-2: Hybrid RAG (BM25 + dense + RRF) vs. pure vector search

**Context.** Lesson-plan generation must be grounded in curriculum standards, rubrics,
and pacing guides rather than relying on the LLM's parametric knowledge (this is the
system's core "no hallucinated standards" differentiator — see the product roadmap's
"Unique differentiators" table). Retrieval quality and predictability both matter: a
small, mostly-technical-vocabulary corpus (`data/curated/`) needs both exact-term matches
(standard codes like objectives/rubric terms) and semantic matches (paraphrased teacher
queries).

**Decision.** Implement a hybrid retriever: Okapi BM25 (lexical) and dense embeddings
(`bge-small-en-v1.5` via `fastembed`) fused with Reciprocal Rank Fusion (RRF), in
`services/rag-indexer/src/index/hybrid.py` and duplicated for the runtime path in
`services/lesson-orchestrator/src/adapters/retrieval/local_retrieval.py`. Dense scoring
degrades gracefully to BM25-only when embeddings are unavailable.

**Alternatives considered.**
- **Pure dense/vector search** (embeddings only, no lexical layer). Simpler pipeline,
  and what most "RAG tutorial" implementations default to.
- **Pure BM25/lexical** (no embeddings at all).
- **LangChain-orchestrated retrieval** (`EnsembleRetriever` over `BM25Retriever` +
  a vector-store retriever) — evaluated directly as a comparison arm rather than only in
  prose; see `scripts/eval_retrieval.py` and the "Analysis of alternate approaches"
  results in `results-template.md`.

**Why not chosen (pure dense-only).** Pure dense search alone is known to under-perform
on short, exact-vocabulary queries (e.g. a teacher searching "grade 6 fractions pacing")
where lexical overlap is a strong signal, and it silently fails closed if the embedding
model or its dependency (`fastembed`) is unavailable in a constrained environment —
whereas BM25 has zero external dependencies and never fails. RRF fusion was chosen over a
weighted linear combination because RRF is rank-based and does not require score
normalization between two very differently-scaled similarity metrics (cosine similarity
vs. BM25 score), which avoids a fragile tuning parameter.

**Why the LangChain arm matters here.** Rather than asserting "custom hybrid RAG is
better than using an existing framework," the retrieval-hardening evaluation
(`scripts/eval_retrieval.py`) runs the LangChain-orchestrated pipeline on the exact same
corpus and query set as the custom implementation, so the comparison is a measured result
rather than an assumption — see `artifacts/benchmark-results/retrieval-comparison.json`
for the numbers.

**Consequences.**
- *Positive*: resilient to missing dependencies; measurably differentiated results on a
  hardened query set (once Milestone 2 of the final-submission plan expands the corpus
  past the original 9-record/10-query set that scored 0.9/0.9 for every method); citation
  provenance is attached at the same layer.
- *Negative*: the hybrid logic is currently duplicated between `rag-indexer` (offline
  ingest/eval) and `lesson-orchestrator` (runtime) rather than shared as one library —
  a known refactor opportunity, not yet done because the corpus is still small enough that
  the duplication cost is low.
- *Revisit when*: corpus size or query volume grows to the point where the duplicated
  logic drifts, or where in-memory linear scan (ADR-3) becomes the bottleneck rather than
  fusion logic.

---

## ADR-3: Local JSON + linear-scan index vs. a real vector database

**Context.** The RAG index (`data/processed/rag_index.json`) currently holds 9 records
from 8 curated documents. At this scale, an in-memory linear scan of all records per
query is fast enough that adding index infrastructure would be premature engineering.
But the panel feedback explicitly asked for scalability analysis, and "vector-index
backend that scales past a single-digit-document corpus" is an explicit item in the
final-submission plan's Definition of Done.

**Decision.** Keep the JSON + linear-scan path as the **default** production path (lowest
risk, zero extra infra, already working end-to-end), and add a **real vector database**
(Chroma, embedded/self-hosted, via LangChain's retriever/vector-store integration) as an
**additive, opt-in backend** selected by `RAG_DENSE_BACKEND=linear|chroma`. See
[scalability-deployment.md](scalability-deployment.md) for the corpus-scale latency
comparison this produced.

**Alternatives considered.**
- **FAISS** (local, in-process ANN library, no server). Would have worked equally well as
  the "additive backend," but is a bare index library with no metadata/document store —
  Chroma bundles the vector index *and* the document/metadata store together, and ships a
  first-class LangChain integration, which reduces custom glue code.
- **Managed/hosted vector DB** (Pinecone, Weaviate Cloud, pgvector-on-managed-Postgres).
  Rejected for this stage — introduces external network dependency and cost for a corpus
  that is still single-digit-to-low-hundreds of chunks; would also complicate the fully
  local/offline-capable story that the ethics/data-handling stance depends on
  (`ethics-data-handling.md`).
- **Do nothing / keep linear scan indefinitely.** Rejected because it leaves the
  scalability panel feedback unanswered with no evidence either way.

**Consequences.**
- *Positive*: zero risk to the existing working generate/review/refine flow (the default
  path is untouched); a genuine, runnable scalability comparison exists
  (`scripts/benchmark_vector_scale.py`-style synthetic 50/200/1000-chunk benchmark);
  Chroma's local/embedded mode preserves the offline-first, privacy-preserving design.
- *Negative*: two retrieval backends now exist to maintain and test, even though only one
  is default; Chroma adds a moderately sized dependency footprint
  (`langchain`, `langchain-chroma`, `chromadb`) to two Python services.
- *Revisit when*: real district corpora (hundreds to thousands of chunks per tenant, per
  the multi-tenant roadmap) make Chroma the default rather than opt-in, or when multi-node
  deployment requires a networked vector DB rather than an embedded one.

---

## ADR-4: Ollama-local LLM vs. hosted LLM API

**Context.** Lesson generation and LLM-as-judge scoring need a language model backend.
Candidates: a hosted API (OpenAI, Anthropic, etc.) or a locally-hosted open-weight model.
This decision also intersects with the ethics/compliance stance: student- and
classroom-adjacent education data should not leave the local environment by default
(`ethics-data-handling.md`, `compliance-boundary.md`).

**Decision.** Default to a deterministic local template generator
(`LLM_PROVIDER=local`) with an Ollama-backed adapter (`LLM_PROVIDER=ollama`,
OpenAI-compatible endpoint at `localhost:11434`) as the "real LLM" path, and automatic
fallback to the template generator if Ollama is unreachable. No hosted API integration
exists in the current codebase.

**Alternatives considered.**
- **Hosted LLM API** (e.g. OpenAI GPT, Anthropic Claude). Higher-quality generations with
  no local hardware requirement, and lower latency variance than a locally-hosted 3-8B
  model on commodity hardware (Ollama's own P50 ≈10.8s / P95 ≈17.8s per
  `ollama-20260706-092515.md` reflects this trade-off directly).
- **Hybrid**: local for dev/demo, hosted for production. Not implemented, but explicitly
  named as a future option below.

**Why not chosen (hosted API).** A hosted API requires sending prompts (which may include
uploaded reference material, teacher-authored text, and in a real deployment,
district-owned curriculum content) to a third party, which conflicts with the standalone,
local-first compliance boundary this project operates under. It also introduces per-call
cost and an external dependency that would complicate reproducible dissertation
benchmarking (a graded, reproducible evaluation run should not depend on external API
availability or billing).

**Consequences.**
- *Positive*: fully reproducible, offline-capable benchmarks; zero marginal cost; no data
  leaves the machine; graceful degradation (local template) when the LLM is unavailable at
  all, which the benchmark suite already exercises as its own comparison arm
  (`baseline-*` vs. `ollama-*` artifacts).
- *Negative*: local inference latency (~10s P50) is an order of magnitude slower than a
  typical hosted API call, which the dashboard's UX had to explicitly account for
  (progress/streaming indicator — see Phase F of the final-submission plan); model quality
  is bounded by what runs on commodity hardware (`llama3.2`, 3B parameters, in the current
  setup) rather than a frontier hosted model.
- *Revisit when*: a production, district-approved deployment can legally and contractually
  route curriculum content to a vetted hosted API (this is explicitly named as a Phase 3
  roadmap item: "district-approved LLM endpoint").

---

## ADR-5: SQLite vs. a managed database

**Context.** Conversation/refinement history needs to persist across requests within the
lesson-orchestrator service (`ORCHESTRATOR_DB_PATH`).

**Decision.** Use SQLite as an embedded, file-based store, no separate database server.

**Alternatives considered.**
- **Managed relational DB** (Postgres, MySQL, cloud-managed equivalents).
- **NoSQL document store** (MongoDB, DynamoDB-style).

**Why not chosen.** For a single-instance dissertation prototype with modest write volume
(conversation turns per lesson-planning session, not high-throughput transactional load),
a managed database server adds deployment/ops overhead (connection pooling, credentials,
network dependency) with no corresponding benefit at this scale. SQLite's zero-config,
file-based nature also matches the local-first design already established by ADR-3 and
ADR-4.

**Consequences.**
- *Positive*: zero external dependency for local dev, Docker, or CI; trivially portable
  (the `.db` file itself is the backup); matches the project's local-first stance.
- *Negative*: does not support concurrent multi-writer access at production scale, and has
  no built-in replication/HA — both required for genuine multi-tenant production use.
- *Revisit when*: the multi-tenant corpus/roadmap work (Phase 3, and the multi-tenant
  stub in the final-submission plan's Definition of Done) moves from a single-tenant
  prototype to actually serving multiple districts concurrently — at that point a managed
  Postgres instance (per-tenant schema or row-level tenancy) is the natural next step, and
  is called out explicitly in [scalability-deployment.md](scalability-deployment.md).
