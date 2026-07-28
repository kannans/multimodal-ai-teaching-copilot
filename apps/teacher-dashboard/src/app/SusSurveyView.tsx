import { FormEvent, useState } from 'react';

import { submitSusResponse } from '../services/api-client/copilotApi';

const SUS_QUESTIONS = [
  'I think that I would like to use this system frequently.',
  'I found the system unnecessarily complex.',
  'I thought the system was easy to use.',
  'I think that I would need the support of a technical person to use this system.',
  'I found the various functions in this system were well integrated.',
  'I thought there was too much inconsistency in this system.',
  'I would imagine that most people would learn to use this system very quickly.',
  'I found the system very cumbersome to use.',
  'I felt very confident using the system.',
  'I needed to learn a lot of things before I could get going with this system.'
];

const SCALE = [1, 2, 3, 4, 5];

interface SusSurveyViewProps {
  onBack: () => void;
  onViewReports: () => void;
}

function susBand(score: number): string {
  if (score < 50) return 'below average usability';
  if (score < 68) return 'average usability';
  return 'above average usability';
}

export default function SusSurveyView({ onBack, onViewReports }: SusSurveyViewProps) {
  const [participantId, setParticipantId] = useState('');
  const [role, setRole] = useState('');
  const [responses, setResponses] = useState<Array<number | null>>(Array(10).fill(null));
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ score: number; participants: number } | null>(null);

  const allAnswered = responses.every((value) => value !== null);

  function setAnswer(index: number, value: number) {
    setResponses((prev) => prev.map((existing, i) => (i === index ? value : existing)));
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (!participantId.trim() || !allAnswered) {
      setError('Enter a participant ID and answer all 10 questions before submitting.');
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const payload = {
        participant_id: participantId.trim(),
        role: role.trim() || undefined,
        responses: responses as number[]
      };
      const response = await submitSusResponse(payload);
      setResult(response.sus);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to submit survey');
    } finally {
      setSubmitting(false);
    }
  }

  function startOver() {
    setParticipantId('');
    setRole('');
    setResponses(Array(10).fill(null));
    setResult(null);
    setError(null);
  }

  return (
    <section className="sus-survey-view">
      <button type="button" className="back-link" onClick={onBack}>
        ← Back to lessons
      </button>

      <div className="reports-intro card">
        <h2>Usability Survey (System Usability Scale)</h2>
        <p>
          After you generate a lesson plan, review its scorecard, and apply at least one refinement, tell us
          honestly how the experience felt. Responses are anonymised by participant ID and feed directly into
          the Reports tab.
        </p>
      </div>

      {result ? (
        <div className="card sus-survey-success">
          <h3>Thank you — response recorded</h3>
          <p>
            Current average SUS score: <strong>{result.score.toFixed(1)}</strong> ({susBand(result.score)}) across{' '}
            {result.participants} participant{result.participants === 1 ? '' : 's'}.
          </p>
          <div className="sus-survey-success-actions">
            <button type="button" onClick={onViewReports}>
              View in Reports
            </button>
            <button type="button" className="ghost" onClick={startOver}>
              Submit another response
            </button>
          </div>
        </div>
      ) : (
        <form className="card sus-survey-form" onSubmit={onSubmit}>
          <div className="grid">
            <label>
              Participant ID (anonymous, e.g. T-014)
              <input value={participantId} onChange={(e) => setParticipantId(e.target.value)} required />
            </label>
            <label>
              Role / background (optional)
              <input
                value={role}
                onChange={(e) => setRole(e.target.value)}
                placeholder="e.g. teacher, CS postgrad"
              />
            </label>
          </div>

          <p className="likert-scale-hint">For each statement, choose 1 (Strongly disagree) to 5 (Strongly agree).</p>

          {SUS_QUESTIONS.map((question, index) => (
            <fieldset className="likert-row" key={question}>
              <legend>
                Q{index + 1}. {question}
              </legend>
              <div className="likert-options">
                {SCALE.map((value) => (
                  <label key={value} className="likert-option">
                    <input
                      type="radio"
                      name={`sus-q${index + 1}`}
                      value={value}
                      checked={responses[index] === value}
                      onChange={() => setAnswer(index, value)}
                      required
                    />
                    <span>{value}</span>
                  </label>
                ))}
              </div>
              <div className="likert-endpoints">
                <span>Strongly disagree</span>
                <span>Strongly agree</span>
              </div>
            </fieldset>
          ))}

          {error ? <p className="error">{error}</p> : null}

          <button type="submit" disabled={submitting || !allAnswered || !participantId.trim()}>
            {submitting ? 'Submitting…' : 'Submit Survey'}
          </button>
        </form>
      )}
    </section>
  );
}
