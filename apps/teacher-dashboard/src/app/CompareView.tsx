import { FormEvent, useState } from 'react';

import { generateLessonPlan, GenerateResponse, LessonRequest } from '../services/api-client/copilotApi';

interface CompareViewProps {
  onBack: () => void;
  defaultRequest: LessonRequest;
}

interface CompareResult {
  grounded: GenerateResponse;
  naive: GenerateResponse;
  groundedMs: number;
  naiveMs: number;
}

function formatDuration(ms: number): string {
  if (ms < 1000) {
    return `${Math.round(ms)} ms`;
  }
  return `${(ms / 1000).toFixed(1)} s`;
}

function PlanPanel({
  title,
  subtitle,
  response,
  durationMs,
  variant
}: {
  title: string;
  subtitle: string;
  response: GenerateResponse;
  durationMs: number;
  variant: 'grounded' | 'naive';
}) {
  const citations = response.citations ?? [];

  return (
    <article className={`compare-panel compare-panel-${variant}`}>
      <header className="compare-panel-header">
        <div>
          <h3>{title}</h3>
          <p className="compare-panel-subtitle">{subtitle}</p>
        </div>
        <span className={`compare-badge compare-badge-${variant}`}>
          {variant === 'grounded' ? 'RAG-grounded' : 'Naive LLM'}
        </span>
      </header>

      <dl className="compare-meta">
        <div>
          <dt>Citations</dt>
          <dd>{citations.length}</dd>
        </div>
        <div>
          <dt>Latency</dt>
          <dd>{formatDuration(durationMs)}</dd>
        </div>
        <div>
          <dt>Sections</dt>
          <dd>{response.lesson_plan.sections.length}</dd>
        </div>
      </dl>

      {citations.length ? (
        <div className="compare-citations">
          <h4>Sources retrieved</h4>
          <ul>
            {citations.map((citation) => (
              <li key={citation.id}>
                <code>{citation.source}</code>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <p className="compare-empty-citations">No curriculum sources attached — nothing was retrieved.</p>
      )}

      <div className="compare-plan-body">
        <h4>{response.lesson_plan.title}</h4>
        {response.lesson_plan.sections.map((section) => (
          <section className="compare-section" key={section.heading}>
            <h5>{section.heading}</h5>
            <p>{section.content}</p>
          </section>
        ))}
      </div>
    </article>
  );
}

export default function CompareView({ onBack, defaultRequest }: CompareViewProps) {
  const [request, setRequest] = useState<LessonRequest>(defaultRequest);
  const [learningObjectivesInput, setLearningObjectivesInput] = useState(
    defaultRequest.learning_objectives.join(', ')
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<CompareResult | null>(null);

  async function onCompareSubmit(event: FormEvent) {
    event.preventDefault();
    setLoading(true);
    setError(null);
    setResult(null);

    const payload: LessonRequest = {
      ...request,
      learning_objectives: learningObjectivesInput
        .split(',')
        .map((item) => item.trim())
        .filter(Boolean)
    };

    try {
      const [grounded, naive] = await Promise.all([
        (async () => {
          const start = performance.now();
          const response = await generateLessonPlan(payload);
          return { response, ms: performance.now() - start };
        })(),
        (async () => {
          const start = performance.now();
          const response = await generateLessonPlan({ ...payload, skip_retrieval: true });
          return { response, ms: performance.now() - start };
        })()
      ]);

      setResult({
        grounded: grounded.response,
        naive: naive.response,
        groundedMs: grounded.ms,
        naiveMs: naive.ms
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Comparison failed');
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="compare-view">
      <button type="button" className="back-link" onClick={onBack}>
        ← Back
      </button>

      <div className="card compare-intro">
        <h2>Copilot vs Naive LLM</h2>
        <p>
          Run the <strong>same prompt</strong> through both paths: RAG-grounded Copilot (retrieves curriculum
          sources and attaches citations) and a naive LLM baseline with <code>skip_retrieval=true</code> (no
          corpus context). This is the live alternate-approaches demo from Phase A1.
        </p>
      </div>

      <form className="card compare-form" onSubmit={(event) => void onCompareSubmit(event)}>
        <div className="grid">
          <label>
            Subject
            <input value={request.subject} onChange={(e) => setRequest({ ...request, subject: e.target.value })} />
          </label>
          <label>
            Grade
            <input
              value={request.grade_level}
              onChange={(e) => setRequest({ ...request, grade_level: e.target.value })}
            />
          </label>
          <label>
            Topic
            <input value={request.topic} onChange={(e) => setRequest({ ...request, topic: e.target.value })} />
          </label>
          <label>
            Duration (minutes)
            <input
              type="number"
              value={request.duration_minutes}
              onChange={(e) => setRequest({ ...request, duration_minutes: Number(e.target.value) })}
            />
          </label>
        </div>

        <label>
          Learning objectives (comma separated)
          <textarea
            rows={2}
            value={learningObjectivesInput}
            onChange={(e) => setLearningObjectivesInput(e.target.value)}
          />
        </label>

        <button type="submit" disabled={loading}>
          {loading ? 'Running both paths…' : 'Compare side by side'}
        </button>
      </form>

      {error ? <p className="error">{error}</p> : null}

      {loading ? (
        <section className="compare-loading card" aria-live="polite">
          <div className="spinner" aria-hidden="true" />
          <p>Generating grounded Copilot plan and naive-LLM baseline in parallel…</p>
        </section>
      ) : null}

      {result ? (
        <>
          <p className="compare-summary card">
            Same LLM, same prompt — structural difference:{' '}
            <strong>{result.grounded.citations?.length ?? 0} citations</strong> (grounded) vs{' '}
            <strong>{result.naive.citations?.length ?? 0}</strong> (naive).
          </p>
          <div className="compare-grid">
            <PlanPanel
              title="Teaching Copilot"
              subtitle="Hybrid RAG retrieval + curriculum citations"
              response={result.grounded}
              durationMs={result.groundedMs}
              variant="grounded"
            />
            <PlanPanel
              title="Naive LLM baseline"
              subtitle="skip_retrieval=true — no corpus grounding"
              response={result.naive}
              durationMs={result.naiveMs}
              variant="naive"
            />
          </div>
        </>
      ) : null}
    </section>
  );
}
