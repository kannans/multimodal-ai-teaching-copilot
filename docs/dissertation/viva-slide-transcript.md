# Mid-Semester Viva — Slide Transcript (~5–6 minutes)

> **Deck:** `docs/submissions/Mid-Semester-Viva.pptx`  
> **Demo:** See `docs/dissertation/viva-demo-transcript.md` — show live demo **after Slide 8**  
> **Regenerate deck:** `make viva-deck`

---

## Timing overview

| Slide | Topic | ~Time |
|-------|--------|-------|
| 1 | Title | 15 sec |
| 2 | Agenda | 15 sec |
| 3 | Introduction | 35 sec |
| 4 | Literature Review | 35 sec |
| 5 | Research Methodology | 30 sec |
| 6 | Data Collection & Progress | 30 sec |
| 7 | Runtime Architecture | 20 sec |
| 8 | End-to-End Workflow | 20 sec |
| 9–11 | UI + metrics *(skip if demo next)* | 10 sec each |
| 12 | Preliminary Results | 30 sec |
| 13 | Implementation Highlights | 20 sec |
| 14 | Future Work & Limitations | 20 sec |
| 15 | Thank You | 10 sec |

**Total slides only:** ~5 min 30 sec  
**With live demo after Slide 8:** add 6–8 min → see demo transcript

---

## Slide 1 — Title *(~15 sec)*

Good morning, sir/ma'am. I'm **Kannan S**, M.Tech in **Artificial Intelligence and Machine Learning**, BITS Pilani WILP. My guide is **Mr. Aravind R**.

This is my **mid-semester progress presentation** on a **Multimodal AI Teaching Copilot** — a system that helps teachers generate lessons, review them pedagogically, and refine them using voice.

---

## Slide 2 — Agenda *(~15 sec)*

I'll walk through the mandatory sections briefly: **introduction**, **literature review**, **research methodology**, **architecture and workflow** from my submitted mid-semester report, **data collection and project progress**, **prototype evidence and preliminary results**, and **future work**.

After the slides I'll show a **live demonstration** of the working prototype.

---

## Slide 3 — Introduction *(~35 sec)*

The core problem is straightforward: teachers spend a lot of time on **manual lesson planning**, and the quality varies significantly from person to person.

Most EdTech tools don't combine **AI generation** with **structured pedagogical review**. Generic chatbots can write text, but they're often **not grounded in curriculum** and don't provide explainable, rubric-based feedback.

My dissertation objective is to build a copilot with **LLM plus RAG** for grounded generation, a **seven-dimension review** framework, **voice-based refinement**, and **quantitative evaluation**.

This work is also motivated by my **industry experience at PowerSchool India** in Bengaluru, where I've seen these planning challenges firsthand.

---

## Slide 4 — Literature Review *(~35 sec)*

The literature supports three themes.

First, **generative AI in education** — surveys by Kasneci, Lo, Zhao, and others show promise for content creation, but highlight risks around **accuracy and quality control**.

Second, **retrieval-augmented generation** — Lewis et al. show that retrieval-conditioned generation improves factual grounding on knowledge-intensive tasks. That's directly relevant for curriculum-aligned lessons.

Third, **speech and intelligent tutoring** — Radford et al. on large-scale speech recognition makes voice input practical; work on tutoring systems reminds us that **feedback-driven tools** improve learning outcomes.

The **research gap** I'm addressing: there are few integrated copilots that unify **multimodal input, RAG-grounded generation, and explainable rubric-based review** in a single workflow.

*(Don't read the full reference list aloud — point to the slide if asked.)*

---

## Slide 5 — Research Methodology *(~30 sec)*

My approach is **design, build, evaluate** — a prototype-based dissertation.

**Phase one** was system design: microservice architecture, OpenAPI contracts, and an adapter pattern so we can swap LLM providers.

**Phase two** was implementation: lesson generation, the review engine, voice STT, and the unified React dashboard.

**Phase three** is evaluation: automated benchmarks now, plus a planned **teacher pilot** using SUS and time-saved metrics.

The stack is **React, Node gateway, Python FastAPI**, local **Ollama**, and **hybrid RAG** — BM25 plus dense retrieval. The architecture matches **Figure 2** in my submitted report.

---

## Slide 6 — Data Collection & Project Progress *(~30 sec)*

For data, I built a **RAG corpus of nine curriculum documents** — standards, pacing guides, rubrics, and Bloom's taxonomy.

I also have **golden lesson plans** for BLEU and ROUGE evaluation, and **ten benchmark cases** across topics and grades.

Since the **June mid-semester report**, the prototype has advanced significantly: **unified workspace UI**, **on-demand evaluation**, **LLM-as-Judge**, **hybrid RAG**, and **real Whisper STT** replacing the text simulator.

All services pass **`make verify`** — so this is a **working prototype**, not just a design document.

A **teacher usability pilot** is scheduled for Phase Four, per Table 3 in my report.

---

## Slide 7 — Runtime Service Architecture *(~20 sec)*

This is **Figure 2 from my submitted report** — the service topology is unchanged.

The **React dashboard** talks to a **Node gateway**, which routes to the **lesson orchestrator** for generation, the **review engine** for rubric scoring, and the **voice runtime** for speech.

The gateway is the single entry point — that keeps the system clean for future LMS integration.

---

## Slide 8 — End-to-End Workflow *(~20 sec)*

**Figure 3** shows the end-to-end flow: teacher input, RAG retrieval, lesson generation, pedagogical review, and the refinement loop.

One change since the report: **review is now on-demand** — the teacher clicks Evaluate when they want feedback, rather than automatic review on every generate. The **seven-dimension framework** itself is unchanged.

**Transition to demo:**

> That’s the workflow on paper. Let me switch to the **live prototype** — I'll use **Grade 6 Fractions** because that's what our RAG corpus is aligned to.

*(→ Open browser — follow `viva-demo-transcript.md`)*

---

## Slide 9 — Unified Workspace UI *(~10 sec, or skip)*

*(Use only if not doing live demo.)*

This is the **current unified workspace** — generate, citations, evaluate, refine, and teaching resources in one screen. This replaced the older tabbed UI in my June report.

---

## Slide 10 — Evaluation Methods & Metrics *(~10 sec, or skip)*

*(Use only if not doing live demo.)*

We measure **generation quality** with BLEU and ROUGE, **curriculum relevance** with keyword coverage and RAG hit-at-three, **pedagogical quality** with the heuristic rubric plus LLM-as-Judge, **latency** at the gateway, and **speech accuracy** with word error rate.

**SUS and time saved** are planned for the teacher pilot in Phase Four.

---

## Slide 11 — Pedagogical Evaluation UI *(~10 sec, or skip)*

*(Use only if not doing live demo.)*

Here you see the **scorecard** — seven dimensions, heuristic scores, and LLM judge commentary. After refinement, the UI shows **score deltas** so the teacher can see whether the plan improved.

---

## Slide 12 — Preliminary Results *(~30 sec)*

*(Best shown **after** the live demo.)*

On numbers: the **June report baseline** used a local template provider — very fast, about **5.5 milliseconds P50**, with high relevance on that stub.

With **Ollama in July**, generation is slower — around **10.8 seconds P50** — but we get real LLM output: **ROUGE-L about 0.23**, relevance **0.84**.

**RAG retrieval** achieved **90% hit-at-three** on ten curriculum queries. **Speech** showed **0% word error rate** on our refinement samples with faster-whisper.

Refinement **score deltas** confirm the feedback loop works. All results are reproducible under **`artifacts/benchmark-results`**.

---

## Slide 13 — Implementation Highlights *(~20 sec)*

Key design decisions since the report: **LLM plus RAG** for citable, curriculum-grounded output; an **explainable seven-dimension rubric** with **LLM-as-Judge**; **on-demand evaluate** for better UX; **inline voice** with real STT; and **microservices plus OpenAPI** for extensibility.

The **architecture and workflow figures are stable** — what evolved is mainly the **UI and the review interaction model**.

---

## Slide 14 — Future Work & Limitations *(~20 sec)*

**Phase Four**, from **11 July to 2 August**, focuses on integration testing, a full benchmark rerun, a **small teacher pilot** — SUS plus a time-saved study — and comparative evaluation including a no-RAG baseline.

I'll also expand the **RAG corpus** and document limitations honestly: a **small corpus**, **demo scope around Fractions**, and the **human pilot still pending**.

Final documentation and submission follow in **Phase Five**, per Table 3 in my submitted report.

---

## Slide 15 — Thank You *(~10 sec)*

That concludes my progress presentation. I'm happy to take **questions** or show any part of the prototype again. Thank you.

---

## 5-minute emergency cut

If you're severely short on time:

| Keep | Cut or flash |
|------|----------------|
| Slides 1–2 (30 sec) | — |
| Slides 3–4 (45 sec total) | Trim literature to one sentence |
| Slides 5–6 (40 sec total) | — |
| Slides 7–8 (30 sec total) | Point at figures only |
| **Live demo** (5 min) | Skip resources step |
| Slides 12–14 (45 sec total) | Merge 13 into 12 verbally |
| Slide 15 (5 sec) | — |

---

## If examiner asks during slides

| Question | Short answer |
|----------|----------------|
| Why on-demand review? | Teachers wanted control — generate first, evaluate when ready. Same rubric, better UX. |
| What's novel? | Integrated copilot with RAG, dual scoring, and refinement score deltas in one workflow. |
| Is it built or planned? | Built and smoke-tested — demo is the live system. |
| Industry connection? | PowerSchool context motivated the problem; prototype is academic/research scope. |
