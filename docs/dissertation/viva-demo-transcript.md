# Mid-Semester Viva — Live Demo Transcript (~6–7 minutes)

> **Slides before demo:** `docs/dissertation/viva-slide-transcript.md` (through Slide 8)  
> **Technical checklist:** `docs/dissertation/viva-demo-script.md` (pre-flight, fallbacks, Q&A)  
> **URL:** `http://localhost:5173`  
> **Demo topic only:** Mathematics · Grade 6 · **Fractions**

---

## When to show the demo

### Recommended (best flow)

```
Slides 1–8  →  LIVE DEMO  →  Slides 12–15  →  Q&A
  (~5 min)      (~6–7 min)      (~2 min)
```

| Step | Why |
|------|-----|
| Finish Slide 8 first | Examiner knows problem, method, and workflow before you switch to browser |
| Skip Slides 9–11 during demo | Those are screenshots of what you're showing live |
| Return to Slide 12 after demo | Numbers land better after they've seen the system work |

### Transition line (after Slide 8)

> That's the workflow on paper. Let me switch to the **live prototype** — I'll use **Grade 6 Fractions** because that's what our RAG corpus is built for.

### Other timing options

| Total slot | Suggested flow |
|------------|----------------|
| ~15 min | Slides 1–6 (3 min) → Demo (8 min) → Slides 12–14 (2 min) → Q&A |
| ~20 min | Slides 1–8 (5 min) → Demo (7 min) → Slides 12–15 (2 min) → Q&A |
| No live demo | Use Slides 9–11 as walkthrough backup |

### If examiner says "show demo first"

> Sure — I'll start with a quick live walkthrough, then connect it back to the architecture on Slides 7 and 8.

---

## Pre-demo checklist (15 min before)

```bash
make start
make status    # all services OK, dashboard :5173
make verify    # smoke e2e passes
```

- Ollama running with `llama3.1:8b` (or model in `.env`)
- Dry-run once: **Fractions / Grade 6**
- Browser tab open at `http://localhost:5173`
- PPT on Slide 8 or desktop ready to alt-tab back to Slide 12

---

## Demo transcript

### Opening — browser ready *(~30 sec)*

> I'll walk through one complete teacher session: **generate**, **evaluate**, **refine**, and **resources**.
>
> Everything runs locally — **Ollama** for the LLM, a **hybrid RAG index** for curriculum grounding, and separate microservices for review and voice.
>
> I'm using **Fractions, Grade 6** — that matches our curated corpus.

**Action:** Open `http://localhost:5173` → click **Generate New Lesson Plan**

---

### Step 1 — Generate lesson plan *(~2 min)*

> The teacher enters subject, grade, topic, duration, and learning objectives… and clicks **Generate Lesson Plan**.

**Action:** Enter:

| Field | Value |
|-------|--------|
| Subject | Mathematics |
| Grade | 6 |
| Topic | Fractions |
| Duration | 45 |
| Objectives | Understand fractions, Solve simple fraction problems |

Click **Generate Lesson Plan** *(wait ~15–60 seconds)*

**While waiting:**

> Behind the scenes, the gateway calls the lesson orchestrator, which retrieves curriculum chunks from RAG, then asks Ollama to produce a structured plan.

**When plan appears:**

> Here we have a full lesson — objectives, warm-up, core teaching, assessment — and it's **editable**, so the teacher stays in control throughout.
>
> If I expand **Citations**, these are the actual RAG sources — standards and pacing guides — not invented references.
>
> One design choice: we **don't** auto-score on generate. Review is **on-demand** — the teacher evaluates when they're ready. That was a deliberate UX change from our first design in the report.

**Do not** click Evaluate yet unless you're ready to wait another 30–90 seconds.

---

### Step 2 — Pedagogical evaluation *(~1.5 min)*

> Now I'll click **Evaluate Pedagogical Quality**.

**Action:** Click **Evaluate Pedagogical Quality** *(wait ~30–90 seconds)*

> Two layers here.
>
> First, the **heuristic scorecard** — seven transparent dimensions: objective clarity, curriculum alignment, Bloom's level, engagement, assessment, inclusiveness, and sequencing. These are explainable rules, not a black box.
>
> Second, **LLM-as-Judge** — the same model independently scores and gives reasons. That helps when heuristics and human intuition might disagree.
>
> Down here are **actionable suggestions** for what to improve next.

---

### Step 3 — Refinement with score deltas *(~1.5 min)*

> Suppose the teacher wants a change. I'll type: *Add a collaborative group activity for the middle section*.

**Action:** In **Refine with Text or Voice**, type:

```
Add a collaborative group activity for the middle section
```

Click **Apply Refinement**

> The plan updates — you can see the new collaborative section in the lesson.
>
> The evaluation panel opens again, and importantly you see **score deltas** — overall score and per-dimension **was X, now Y**, with up or down arrows. That closes the feedback loop for the teacher.
>
> One implementation detail worth mentioning: after refine, the **fast heuristic re-score** runs automatically. Full **LLM-as-Judge** only runs when I click Evaluate again — that keeps refinement responsive.

**Optional — voice *(~10 sec)*:**

> Voice works the same way — there's a mic next to the refinement box. We use **faster-whisper** locally for speech-to-text.

*(Only if time permits — click mic, speak one short instruction, apply.)*

---

### Step 4 — Teaching resources *(~45 sec)*

> Finally, **Generate Quiz, Activity and Worksheet** — all grounded in the same lesson context.

**Action:** Click **Generate Quiz, Activity & Worksheet** → briefly show quiz, activity, and worksheet.

> Same plan drives all three resource types — quiz, hands-on activity, and worksheet — so they stay instructionally aligned. That's one workflow end to end.

---

### Step 5 — Bridge back to slides *(~30 sec)*

> That completes the live walkthrough. Let me return to **Slide 12** for the benchmark numbers — latency, retrieval hit-rate, and ROUGE scores — all reproducible under `artifacts/benchmark-results`.

**Action:** Alt-tab to PowerPoint → Slide 12 (Preliminary Results)

**Say (from slide transcript):**

> June baseline was sub-millisecond with the local template; July Ollama run shows real inference at about ten seconds P50, ROUGE-L 0.23, relevance 0.84, and ninety percent RAG hit-at-three.

---

## Short demo (~4 min) — if time is tight

| Step | Action | One line to say |
|------|--------|-----------------|
| 1 | Generate Fractions plan | "RAG-grounded generation with citations." |
| 2 | Evaluate | "Heuristic plus LLM judge — seven dimensions." |
| 3 | Refine one line | "Plan updates with score deltas." |
| Skip | Resources, voice, import | "Resources and voice are in the same workspace — happy to show in Q&A." |
| 4 | Slide 12 | "Here are the benchmark numbers." |

---

## Fallback script (if something breaks)

Say calmly — don't apologize excessively.

| Issue | What to say | What to do |
|-------|-------------|------------|
| Ollama slow | "Real local inference — about ten seconds on this hardware. That's reflected in our July benchmarks." | Continue waiting or proceed |
| Ollama down / 404 | "The gateway has a circuit breaker to a local template fallback — let me show the architecture slides and UI screenshots while we check the model." | Show Slides 7–9; run `ollama list` |
| Generation timeout | "We can trade quality for speed with a smaller model — that's part of our evaluation trade-off discussion." | Switch to backup screenshots |
| Empty citations | "The RAG index needs a rebuild — `make rag-index` — the architecture is still valid." | Show Slide 7 + citation screenshot |
| Wrong topic | "Our corpus is scoped to Fractions for this demo — expanding the corpus is in Phase Four future work." | Stay on Fractions only |
| Browser / dashboard down | "Let me walk through the captured UI on Slides 9 and 11." | `make restart` or use screenshots |

---

## Expected pass criteria (self-check)

| Check | Pass |
|-------|------|
| Generation | Title mentions Fractions + Grade 6; 4+ sections |
| RAG | Citations list is non-empty |
| Evaluate | 7 heuristic dimensions + LLM judge (if Ollama up) |
| Refine | Plan content changes; score deltas visible |
| Resources | Quiz + activity + worksheet returned |

---

## Post-demo Q&A — quick answers

| Question | Answer |
|----------|--------|
| Why microservices? | Independent scaling and clear dissertation boundaries — generation, review, and voice are separate concerns. |
| How is curriculum grounding done? | Local hybrid RAG index — BM25 plus dense retrieval over nine curated documents. |
| Rule-based or AI review? | **Both** — seven heuristic modules plus optional LLM-as-Judge. |
| Why not auto-review on generate? | UX iteration: on-demand evaluation reduces overload; refine uses fast heuristic re-score. |
| Real voice? | faster-whisper STT in voice-runtime; inline mic in the refinement panel. |
| Data privacy? | Local Ollama and local RAG — no cloud API in the demo setup. |
| Main limitation? | Small corpus, Fractions-focused demo, teacher pilot still pending for Phase Four. |

---

## Acknowledge design changes (if asked)

| Report / abstract said | Implementation does |
|------------------------|---------------------|
| Auto-review on generate | **On-demand** Evaluate button |
| Voice as separate mode | **Inline** mic next to refinement box |
| Future prototype | **Built and running** today |

**Frame it:**

> Based on UX iteration during implementation, we moved from push-review to pull-review while keeping the same seven-dimension evaluation framework.

---

## Full session map

```
Slide 1–2    Intro + agenda           (~30 sec)
Slide 3–6    Problem → progress       (~3–4 min)
Slide 7–8    Architecture + workflow  (~1 min)
    ↓
  LIVE DEMO (this document)           (~6–7 min)
    ↓
Slide 12     Preliminary results      (~30 sec)
Slide 13–14  Highlights + future      (~40 sec)
Slide 15     Thank you / Q&A
─────────────────────────────────────────────
Slides + demo: ~12–14 min (Q&A usually separate)
```
