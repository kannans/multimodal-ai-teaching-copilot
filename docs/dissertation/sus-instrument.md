# System Usability Scale (SUS) Instrument

Use this instrument after participants complete one full copilot workflow (generate, review, refine).

## Instructions for participants

1. Use the teaching copilot to create one lesson plan.
2. Review the pedagogical scorecard and apply one refinement.
3. Answer all 10 questions below using a 1–5 scale:
   - 1 = Strongly disagree
   - 5 = Strongly agree

## Questions

1. I think that I would like to use this system frequently.
2. I found the system unnecessarily complex.
3. I thought the system was easy to use.
4. I think that I would need the support of a technical person to use this system.
5. I found the various functions in this system were well integrated.
6. I thought there was too much inconsistency in this system.
7. I would imagine that most people would learn to use this system very quickly.
8. I found the system very cumbersome to use.
9. I felt very confident using the system.
10. I needed to learn a lot of things before I could get going with this system.

## Scoring

Record responses in `artifacts/benchmark-results/sus-responses-template.csv` (columns `q1`..`q10`).

Run:

```bash
python3 scripts/score_sus.py artifacts/benchmark-results/sus-responses.csv
```

Scoring uses `libs/shared-evals/metrics/sus.py` (standard SUS formula, 0–100 scale).

## Interpretation guide

- Above 68: above average usability
- 50–68: average usability
- Below 50: below average usability

Document participant count, role (teacher/student peer), and any limitations in `docs/dissertation/results-template.md`.
