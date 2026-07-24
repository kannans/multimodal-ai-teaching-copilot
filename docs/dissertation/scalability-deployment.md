# Scalability and Deployment Readiness

This document consolidates the scalability analysis and production deployment path that
the mid-semester panel feedback identified as missing. It is written in two parts:
**where the current prototype's bottlenecks are** (with evidence), and **what a
production path looks like** (with concrete, phased steps rather than hand-waving).

---

## 1. Current bottlenecks (with evidence)

### 1.1 Full JSON reindex/reload per request

The RAG index (`data/processed/rag_index.json`) is loaded from disk on every retrieval
call via `_load_index()` in
[services/lesson-orchestrator/src/adapters/retrieval/local_retrieval.py](../../services/lesson-orchestrator/src/adapters/retrieval/local_retrieval.py).
There is no in-memory cache or watch/reload-on-change mechanism — every `/v1/generate` and
`/v1/generate-resources` call re-reads and re-parses the entire index file. At today's
corpus size (9 records) this is invisible in latency numbers, but it is an O(file size)
cost paid on every request, not once at startup.

### 1.2 O(n) BM25 + dense recompute per query

Both BM25 scoring (`bm25_scores()`) and dense cosine scoring (`dense_scores()` in
[services/rag-indexer/src/index/hybrid.py](../../services/rag-indexer/src/index/hybrid.py))
score **every record in the corpus, for every query**, with no inverted index, no
approximate nearest-neighbor structure, and no caching of query embeddings. This is
algorithmically fine at 9-100 records; it becomes the dominant cost past low thousands of
chunks (see §3 for measured evidence).

### 1.3 No ANN index

There is no approximate-nearest-neighbor structure (no FAISS, no HNSW, no vector
database) in the default path — dense retrieval is a linear scan over stored embeddings.
This is the direct target of the vector-database work described in §4 below and
[architecture-decisions.md](architecture-decisions.md) (ADR-3).

### 1.4 Single Ollama instance, no horizontal scaling

`docker-compose.yml` runs exactly one `ollama` container with no replica or load-balancing
configuration, and the orchestrator has no request queue in front of the LLM call — under
concurrent load, requests would serialize behind the single Ollama instance's inference
capacity (observed P50 ≈10.8s / P95 ≈17.8s per request for `llama3.2`, from
`artifacts/benchmark-results/ollama-20260706-092515.md`). There is no autoscaling,
no multi-instance routing, and no backpressure/queueing mechanism.

### 1.5 Only 3 of 5 services containerized

`docker-compose.yml` currently defines `ollama`, `orchestrator`, `review-engine`, and
`voice-runtime` — the **API gateway and teacher dashboard are missing** from the compose
file entirely (they run as local `npm run dev` processes). This means "one command to run
everything" is not yet true for the full 5-service system, which blocks any realistic
container-orchestrated deployment story. This is closed in Milestone 6 of the
final-submission plan (see `docker-compose.yml` after that change).

### 1.6 No auth, no monitoring, no multi-tenancy

- No authentication/authorization exists at the gateway; every route is open.
- No monitoring/alerting beyond the CLI `make status` health check script.
- No multi-tenant corpus separation — one shared `rag_index.json` for all requests, with
  no notion of "which district/school does this request belong to."

---

## 2. Production deployment path

The path below is phased so it can be adopted incrementally rather than as a big-bang
rewrite, matching how the rest of this project has been built (contract-first, vertical
slices).

| Step | What | Why |
| --- | --- | --- |
| 1 | Containerize gateway + dashboard (Milestone 6) | Prerequisite for any container-orchestrated deployment; "5 services, one command" |
| 2 | Reverse proxy + TLS (e.g. nginx/Caddy/Traefik in front of the gateway) | Required for any non-localhost deployment; also where request-level rate limiting belongs |
| 3 | Auth/SSO adapter at the gateway (Milestone 6 stub; full implementation per `docs/product/product-integration-roadmap.md` Phase 2) | Currently zero auth; this is explicitly named in the roadmap as "Recommended next engineering investment #1" |
| 4 | Swap JSON+linear-scan for a real vector database (Chroma via LangChain, additive — ADR-3) | Directly answers §1.1–1.3; see §3 for the measured evidence this produced |
| 5 | Request queue in front of LLM calls (e.g. a bounded async queue/worker pool in the orchestrator, or an external queue for multi-instance deployments) | Directly answers §1.4; prevents request pile-up under concurrent load |
| 6 | Monitoring/alerting beyond CLI (Milestone 6: in-app System Health view; production: proper metrics/log aggregation, e.g. Prometheus + Grafana or a managed APM) | Currently zero visibility once deployed outside a developer's terminal |
| 7 | Multi-tenant corpus versioning (Milestone 6 stub; full implementation per roadmap Phase 3) | One shared index today; production needs per-district/per-school index isolation and versioning with an audit trail of which corpus version grounded which generation |

---

## 3. Scalability evidence: linear-scan vs. vector database

To make the scalability claim concrete rather than prose-only, a synthetic benchmark
generates 50 / 200 / 1000 chunks and measures query latency for the two available dense
backends behind `RAG_DENSE_BACKEND`:

- `linear` — the current default: cosine similarity computed against every stored
  embedding on every query (`dense_scores()` in `hybrid.py`).
- `chroma` — the same query routed through a local/embedded Chroma collection via
  LangChain's vector-store retriever (ADR-3).

Results are written to `artifacts/benchmark-results/vector-scale-benchmark.json` (and
summarized in `vector-scale-benchmark.md`) and rendered as a latency-vs-corpus-size chart
in the in-app Reports dashboard (Milestone 4).

**Measured dense-query P50 (synthetic corpus, `bge-small-en-v1.5`, 2026-07-24):**

| Corpus size | Linear-scan P50 | Chroma P50 | Notes |
| ---: | ---: | ---: | --- |
| 50 | 5.6 ms | 48.8 ms | Chroma has fixed LangChain/store open overhead |
| 200 | 9.6 ms | 51.3 ms | Linear still cheaper; slope already visible |
| 1000 | 30.8 ms | 60.2 ms | Linear ≈5.5× slower than at 50; Chroma ≈1.2× |

The honest read: at ≤1000 chunks, **linear scan still wins on absolute latency** because
Chroma/LangChain pay a constant per-query overhead that dominates a tiny corpus. What the
table shows for scalability is the *growth rate* — linear P50 rises ~5.5× from 50→1000
chunks while Chroma stays comparatively flat (~1.2×). That is the data-backed reason to
keep `RAG_DENSE_BACKEND=linear` as the default for today's 17-chunk curated index, and to
flip to `chroma` when the corpus grows into the multi-thousand range (or when persistence /
ANN / multi-tenant collections matter more than raw ms).

At the current real corpus size (17 chunks after Milestone 2's corpus hardening), the
benchmark's value is in the 50/200/1000 synthetic points, not the tiny real corpus — which
is why the script uses synthetic scale rather than authoring a thousand real curriculum
documents. Regenerate with `make benchmark-vector-scale`.

---

## 4. Relationship to the Definition-of-Done checklist

This document's production path directly maps onto Section 11 ("Final Product Level
Definition of Done") of `final-submission-plan.md`:

| Definition-of-Done item | Addressed by |
| --- | --- |
| All 5 services containerized | §2 step 1 (Milestone 6) |
| Auth/SSO adapter at gateway (stub acceptable) | §2 step 3 (Milestone 6) |
| Vector-index backend past single-digit corpus | §2 step 4, §3 (Milestone 3) |
| In-app Reports dashboard | §3's chart lives here (Milestone 4) |
| Monitoring/health dashboard beyond CLI | §2 step 6 (Milestone 6) |
| Multi-tenant corpus versioning | §2 step 7 (Milestone 6, stub) |
| Automated CI | Not scalability-specific, but tracked in Milestone 6 |
| Real human pilot data | Explicitly out of scope for this agent-driven pass — requires real participants |
