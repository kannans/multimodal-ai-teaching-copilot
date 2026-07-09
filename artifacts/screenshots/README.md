# Dashboard Screenshots

Fresh captures for the Mid-Semester Viva deck:

```bash
make start
node scripts/capture_viva_screenshots.mjs
python3 scripts/build_mid_semester_viva_pptx.py
```

Files:

- `00-landing-choices.png` — landing page choice cards
- `01-generate-form.png` — generate lesson form
- `01-generate-lesson.png` — workspace with generated plan + citations
- `02-pedagogical-scorecard.png` — evaluation panel (heuristic + LLM judge)
- `03-refinement-history.png` — refinement with score deltas
- `04-teaching-resources.png` — quiz / activity / worksheet outputs

Used by `docs/submissions/Mid-Semester-Viva.pptx`.
