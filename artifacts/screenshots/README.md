# Dashboard Screenshots

Source images for the final report figures and the viva deck. Every shot is taken
against a running stack, so the plans, scores and transcripts are really produced
rather than mocked.

```bash
make start
node scripts/capture_viva_screenshots.mjs
python3 scripts/report/build_final_report.py
python3 scripts/build_mid_semester_viva_pptx.py   # viva deck
```

Pass `--only` to re-shoot a subset, matched by filename prefix:

```bash
node scripts/capture_viva_screenshots.mjs --only 05,06,07
```

The voice shot launches a separate Chromium with a fake audio device fed from
`data/eval/stt/sample-01.wav`, so the transcript is produced by the real speech
pipeline. Chromium loops the file, which is why the recording stops at the
sample's own length.

Files, with the final-report figure each one backs:

| File | Figure | Contents |
| --- | --- | --- |
| `00-landing-choices.png` | — | Landing page choice cards (viva deck only) |
| `01-generate-form.png` | 4 | Lesson plan request form |
| `08-generation-progress.png` | 5 | Staged progress during generation |
| `01-generate-lesson.png` | 6 | Generated plan with citations |
| `02-pedagogical-scorecard.png` | 7 | Seven-dimension scorecard |
| `03-refinement-history.png` | 8 | Refinement with per-dimension deltas |
| `10-voice-transcript.png` | 9 | Spoken request transcribed |
| `10-voice-refinement.png` | 10 | Voice refinement applied, session history |
| `04-teaching-resources.png` | 11 | Quiz / activity / worksheet outputs |
| `09-import-review.png` | 12 | Imported teacher-authored plan under review |
| `06-reports-overview.png` | 14 | Evaluation dashboard, first row of metrics |
| `06-reports-retrieval.png` | 15 | Retrieval comparison across five arms |
| `05-compare-copilot-vs-naive.png` | 16 | Grounded vs naive baseline, same prompt |
| `09-judge-explanations.png` | 17 | Heuristic and LLM-judge scorecards |
| `07-system-health.png` | 19 | Per-service health and latency |
| `11-admin-corpus-library.png` | — | Corpus admin library and statistics |
| `11-admin-upload-drawer.png` | — | Corpus upload drawer |
| `12-sus-survey.png` | — | In-app SUS pilot instrument |
| `06-reports-evaluation.png` | — | Whole Reports view; too tall to print |
| `09-import-form.png` | — | Import form; spare |

Figures 1-3, 13 and 18 come from `docs/assets/` rather than from this directory.

`09-judge-explanations.png` is captured at a 940px viewport on purpose: below the
960px breakpoint the workspace stacks and the evaluation panel goes full width,
which is the only layout in which the judge rationales fit a printable aspect
ratio.
