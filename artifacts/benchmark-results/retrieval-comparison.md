# Retrieval Strategy Comparison (Phase A2)

Fixed query set (19 teacher-style prompts) against the hardened curated corpus
(16 source documents, 17 indexed chunks). Compares four custom retrievers plus a
LangChain `EnsembleRetriever` (BM25 + Chroma with `bge-small-en-v1.5`).

- Machine-readable artifact: `retrieval-comparison.json`
- Index: `data/processed/rag_index.json` (rebuilt via `make rag-index`)
- Eval script: `scripts/eval_retrieval.py`

## Aggregate results

| Retriever | Hit@3 | MRR | P@1 | nDCG@3 |
| --- | --- | --- | --- | --- |
| keyword-overlap | 95% | 0.87 | 79% | 0.89 |
| bm25 | 95% | 0.87 | 79% | 0.89 |
| dense-bge-small | 100% | 0.94 | 89% | 0.95 |
| **hybrid-rrf** | **100%** | **0.97** | **95%** | **0.98** |
| langchain-ensemble | 95% | 0.75 | 58% | 0.80 |

## Why Hit@3 alone tied before

The pre-hardening corpus (9 chunks, 10 easy queries) made every retriever land the
correct document somewhere in the top three, so Hit@3 and MRR tied at 0.9. Per-query
rankings already differed, but the aggregate miss pattern was identical.

Phase A2 changes:

1. **Corpus hardening** — seven near-duplicate / multi-topic distractor documents in
   `data/curated/` (e.g. grade-7 ratios standards beside grade-6 fractions, formative
   vs summative assessment guides).
2. **Adversarial queries** — paraphrases with low lexical overlap, negation cues
   (`not fractions unit`), and semantic traps where BM25 favours the wrong sibling doc.
3. **Rank-sensitive metrics** — Precision@1 and nDCG@3 surface rank quality, not just
   presence-in-top-3.

## Where hybrid-RRF wins

Hybrid recovers rank-1 on queries where a single signal picks the wrong near-duplicate:

| Query (abbreviated) | Losers | Hybrid rank-1 |
| --- | --- | --- |
| cognitive hierarchy recall→create | keyword (rank 2) | blooms-taxonomy-guide |
| ratio tables unit rates grade 7 | bm25 (rank 2) | standards-grade7-ratios |
| exit tickets summative assessment | bm25 (rank 2) | assessment-design-guide |
| differentiation scaffolds + engagement | keyword (rank 2) | differentiation-and-engagement-playbook |
| bell ringer at start of period | keyword, bm25 (miss top-3 / rank 2) | warm-up-activities-bank |
| end-of-lesson assessments and rubrics | dense (rank 3) | assessment-design-guide |

Dense-only reaches 100% Hit@3 but still ranks the wrong distractor first on
`designing end of lesson assessments and rubrics`; hybrid fuses lexical and semantic
signals to put `assessment-design-guide.md` first.

## LangChain ensemble arm (alternate framework)

The fifth arm uses `BM25Retriever` + Chroma (`FastEmbedEmbeddings`) fused via
`EnsembleRetriever` (0.5/0.5 weights) — the industry-standard pattern planned for
Milestone 3 production integration.

On this corpus it underperforms custom hybrid-RRF (58% P@1 vs 95%). Notable failures:
rank-2 on grade-6 fractions standards, rank-3 on inclusive-teaching guidelines, and a
complete miss on `designing end of lesson assessments and rubrics`. This is a useful
honest comparison for the dissertation's "alternate approaches" section: framework
defaults are not automatically better than a domain-tuned RRF fusion on a small,
pedagogically similar document set.

## Reproduce

```bash
make rag-index
pip3 install -r requirements-eval.txt
make eval-retrieval
```
