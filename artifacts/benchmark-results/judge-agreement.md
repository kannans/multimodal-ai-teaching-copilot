# Heuristic Rubric vs. LLM-as-Judge Agreement (Phase A4)

Compares the review-engine's keyword/structure heuristic scorecard against an
independent LLM-as-judge (`llama3.2` via Ollama) on the same seven pedagogical
dimensions, across the scaled 20-case golden set.

- Machine-readable artifact: `judge-agreement.json`
- Eval script: `scripts/eval_judge_agreement.py`
- Golden set: `libs/shared-evals/datasets/goldens/lesson_plans.json` (20 cases)
- Prior 5-case seed (2026-07-06): overall MAD 2.06; this run replaces it

## Aggregate results (n=20)

Overall mean absolute difference: **2.00 ± 1.54** (across all dimension×plan pairs).

| Dimension | Heuristic mean | LLM mean | MAD | Pearson r |
| --- | ---: | ---: | ---: | ---: |
| objective_clarity | 7.00 | 7.70 | 0.90 | 0.000 † |
| curriculum_alignment | 6.00 | 7.75 | 1.75 | 0.000 † |
| blooms_taxonomy | 5.95 | 7.00 | 1.45 | **−0.166** |
| learner_engagement | 5.60 | 6.15 | 1.45 | 0.146 |
| assessment_readiness | 5.25 | 7.65 | 2.80 | **−0.079** |
| inclusiveness | 4.30 | 6.40 | 2.40 | 0.026 |
| sequencing | 10.00 | 6.75 | 3.25 | 0.000 † |

† Heuristic scores have **zero variance** on this golden set for that dimension, so
Pearson *r* is undefined and reported as 0.0 (see discussion below).

Three plans (`golden-009`, `010`, `017`) failed the first-pass LLM JSON parse; they
were recovered via retry and merged so the published artifact covers all 20 goldens.

## Discussion — low / negative / zero Pearson r (reported honestly)

Neither scorer is treated as ground truth. The agreement study exists to stress-test
whether the fast, transparent heuristic is a reasonable stand-in for a slower LLM
judgment — and the answer, on several dimensions, is **no, not yet**. Hiding the
weak correlations would misrepresent the metric.

### 1. Zero *r* from zero heuristic variance (not "perfect disagreement")

On `objective_clarity`, `curriculum_alignment`, and `sequencing`, every golden plan
receives the **same** heuristic score (7, 6, and 10 respectively). Authored goldens
are structurally similar — they all have Learning Objectives / Curriculum-flavored
keywords / warm-up→assessment section order — so the keyword heuristics saturate at
a constant. Pearson correlation requires variance in *both* series; when one series
is constant, *r* is mathematically undefined and the script reports 0.0. That is a
**dataset + scorer limitation**, not evidence that the LLM agrees or disagrees.

`sequencing` is the clearest case: the heuristic awards a near-ceiling score whenever
headings look like a standard lesson arc, while the LLM judges transition quality and
often scores mid-range (mean 6.75). Absolute gap is large (MAD 3.25) even though *r*
is forced to zero.

### 2. Near-zero / negative *r* where both scorers vary

Where the heuristic *does* vary (`blooms_taxonomy` −0.166, `assessment_readiness`
−0.079, `inclusiveness` ≈0, `learner_engagement` +0.146), agreement is still weak:

- **Keyword proxies ≠ pedagogical judgment.** Heuristics count surface tokens
  (`activity`, `scaffold`, `exit ticket`, Bloom verbs). The LLM judges whether those
  ideas are substantively present. A plan can mention "group" once and score well on
  the heuristic while the LLM downgrades thin engagement — or the reverse.
- **Systematic level shift.** The LLM means sit **1–2 points higher** than the
  heuristic on most dimensions (especially assessment and inclusiveness). Correlation
  cares about rank-order agreement, not shared bias; a constant offset with scrambled
  ranks still yields low/negative *r*.
- **Small-N noise.** Even at n=20, sampling variance on 1–10 integer scores is
  large. The earlier 5-case run showed stronger negatives (engagement −0.514,
  inclusiveness −0.408); scaling softened but did not flip the story to strong
  positive agreement.

### 3. What we conclude for the dissertation

1. **Report MAD and means alongside *r*.** Absolute gap (overall MAD ≈ 2.0) is more
   interpretable than correlation when variance is low.
2. **Do not claim the heuristic is validated by the LLM judge.** Use the heuristic for
   fast CI/smoke checks; treat LLM-judge scores as a second, independent signal with
   its own failure modes (JSON parse flakiness, verbosity bias).
3. **Future work:** diversify goldens so heuristics actually vary (including weak /
   intentionally incomplete plans), or replace saturated keyword rules with
   structure-aware features before re-running agreement.

This write-up intentionally surfaces the unfavorable dimensions — matching the metric
rationale in `docs/dissertation/experiment-design.md`.
