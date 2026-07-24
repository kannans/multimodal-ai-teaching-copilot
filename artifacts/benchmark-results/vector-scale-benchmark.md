# Vector Scale Benchmark (Milestone 3)

Dense-query latency for JSON linear-scan vs. LangChain+Chroma across synthetic corpus
sizes. Evidence for ADR-3 / `docs/dissertation/scalability-deployment.md` §3.

- Machine-readable: `vector-scale-benchmark.json`
- Script: `scripts/benchmark_vector_scale.py` (`make benchmark-vector-scale`)
- Embedding model: `BAAI/bge-small-en-v1.5`
- Queries: 5 teacher-style prompts × 3 timed repeats each

## Results (P50 dense-query latency)

| Corpus size | Linear-scan | Chroma |
| ---: | ---: | ---: |
| 50 | 5.58 ms | 48.84 ms |
| 200 | 9.64 ms | 51.26 ms |
| 1000 | 30.79 ms | 60.21 ms |

## Interpretation

- **Default stays `linear`.** At the real 17-chunk corpus (and even at 1000 synthetic
  chunks), in-process cosine scan is faster than going through Chroma+LangChain.
- **Chroma is the scalability path.** Linear P50 grows ~linearly with *n*; Chroma P50 is
  dominated by fixed overhead and stays flatter — the crossover favors Chroma as *n*
  moves into multi-thousands, and Chroma uniquely provides on-disk persistence and
  collection isolation for the multi-tenant stub.
- Enable with `RAG_DENSE_BACKEND=chroma` after `make rag-index` (writes
  `data/processed/chroma/` alongside `rag_index.json`).
