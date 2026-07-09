# Mid-Semester Viva — Speaker Notes (WILP Format)

> **Deck:** `docs/submissions/Mid-Semester-Viva.pptx`  
> **Regenerate:** `make viva-deck`  
> **Aligned with:** BITS WILP mandatory sections (Introduction, Literature Review, Methodology, Data Collection, Progress)

## WILP checklist

| Required section | Slide(s) |
|------------------|----------|
| Introduction | 3 |
| Literature Review | 4 (refs [1]–[8] from mid-semester report) |
| Research Methodology | 5 |
| Data Collection / Progress | 6 |
| Architecture & Workflow | 7–8 (Figures 2 & 3 from report) |
| Prototype + results | 9–12 |
| Future work | 14 |
| Thank you | 15 |

---

## 15-minute timing (slides + demo)

| Time | Activity | Slides |
|------|----------|--------|
| 0:00–2:00 | Introduction + Literature (brief) | 2–4 |
| 2:00–3:30 | Methodology + Data collection | 5–6 |
| 3:30–5:00 | Architecture & workflow (report Figs 2–3) | 7–8 |
| 5:00–10:00 | **Live prototype demo** | (browser) |
| 10:00–12:00 | UI backup + results | 9–12 |
| 12:00–14:00 | Future work + highlights | 13–14 |
| 14:00–15:00 | Close | 15 |

If time is tight: slides 7–8 at 30 s each; skip slides 9–10 if demo succeeds.

---

## Slide talking points

### Slide 3 — Introduction
Problem, objectives, and why this matters for teachers. Mention PowerSchool context briefly.

### Slide 4 — Literature Review
Cite mid-semester report Section 2: Kasneci [1], Lo [2], Lewis (RAG) [3], Radford (STT) [4], Zhao [5], VanLehn [8]. End with research gap.

### Slide 5 — Research Methodology
Design → Build → Evaluate. Contract-first microservices. Same architecture as report Figure 2.

### Slide 6 — Data Collection & Progress
Nine RAG documents, golden datasets, benchmarks. State progress since June report.

### Slides 7–8 — Architecture & Workflow
From submitted report Figures 2 and 3. Say: "Service topology unchanged; review is now on-demand in the UI."

### Slides 9–11 — Prototype evidence
Fresh UI screenshots + evaluation metrics table. Use if demo fails.

### Slide 12 — Preliminary Results
Report baseline (Jun) + Ollama run (Jul). Point to `artifacts/benchmark-results/`.

### Slide 13 — Implementation highlights
What changed since the June report: unified UI, LLM judge, hybrid RAG, real STT.

### Slide 14 — Future Work
Teacher pilot, Phase 4 from report Table 3.

---

## Opening script (60 seconds)

> Good morning. I'm Kannan S, M.Tech AI/ML, BITS Pilani WILP. My dissertation develops a Multimodal AI Teaching Copilot for lesson generation, pedagogical review, and voice-based refinement.
>
> Today I will cover the introduction and literature context, research methodology, data collected so far, preliminary results from our working prototype, and planned future work — followed by a live demonstration.

---

## Live demo (6 minutes minimum)

See `docs/dissertation/viva-demo-script.md`. Use **Fractions / Grade 6** only.

1. Generate → show citations  
2. Evaluate → heuristic + LLM judge  
3. Refine → score deltas  
4. *(Optional)* Resources  

---

## If examiner asks about literature

Point to themes on slide 4. Offer to share dissertation chapter draft when written. Key citations to mention verbally: RAG (Lewis et al.), LLMs in education surveys, Bloom's taxonomy for rubric design.

---

## Regenerate assets

```bash
make start
make viva-assets
```
