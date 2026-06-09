# Results Template

Baseline captured on 2026-06-09 (`baseline-20260609-113322.json`, `LLM_PROVIDER=local`).

## Automated metrics

- **Generation relevance:** 1.0 mean keyword coverage across 5 golden cases (topic, subject, grade, objectives present in output)
- **Pedagogical quality:** 7.01 mean score across 10 topic/grade rubric cases; all 7 dimensions present in every case
- **ASR accuracy:** Not measured in baseline (voice runtime uses transcript simulator; defer WER/CER until real STT)
- **Latency:**
  - Generate P50: 5.51 ms
  - Generate P95: 6.48 ms
  - Refine P50: 5.40 ms
  - Refine P95: 6.16 ms
- **BLEU mean:** 0.0523 (local template generator vs golden references)
- **ROUGE-L mean:** 0.1736

## Human pilot (optional — fill when available)

- **SUS score:** _Pending pilot — use `docs/dissertation/sus-instrument.md` and `scripts/score_sus.py`_
- **Time saved:** _Pending pilot — use `docs/dissertation/time-saved-protocol.md`_

## Notes

- Re-run with `LLM_PROVIDER=ollama` after Ollama is available to compare quality/latency against local baseline.
- Low BLEU/ROUGE with local provider is expected; template output differs lexically from golden prose while retaining relevance.
