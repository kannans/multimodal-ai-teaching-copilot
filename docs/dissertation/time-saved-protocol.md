# Time-Saved Study Protocol

Measure preparation time for the same lesson-planning task with and without the copilot.

## Task definition

Create a 45-minute Grade 6 Mathematics lesson on **Fractions** with these objectives:

1. Understand fractions as parts of a whole
2. Compare and order simple fractions

## Arms

### Manual arm

1. Use a blank document (Google Doc or Word).
2. Start timer when reading the task.
3. Stop timer when a draft lesson plan is ready for classroom use.
4. Record:
   - Prep time (minutes)
   - Edit/review time (minutes)
   - Total time (minutes)

### AI-assisted arm

1. Open the teacher dashboard (`http://localhost:5173`).
2. Start timer when reading the task.
3. Generate lesson plan, review scorecard, apply one refinement.
4. Stop timer when draft is ready for classroom use.
5. Record the same three timing fields.

## Sample size

- Ideal: 5–10 participants
- Minimum pilot: 3 participants, or N=1 self-study with explicit limitation note

## Analysis

Compute per participant:

- `time_saved_minutes = manual_total - ai_total`
- `time_saved_percent = (time_saved_minutes / manual_total) * 100`

Report mean, median, and range in `docs/dissertation/results-template.md`.

## Reproducibility notes

- Use the same topic/objectives for all participants.
- Run manual arm before AI arm to avoid learning transfer (or counterbalance across participants).
- Capture date, participant ID (anonymous), and environment (`LLM_PROVIDER` value).

## Ethics

Do not collect names or school identifiers in benchmark CSVs. Store anonymous participant IDs only.
