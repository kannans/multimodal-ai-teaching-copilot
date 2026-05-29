import { FormEvent, useState } from 'react';
import { generateLessonPlan, GenerateResponse, LessonRequest } from '../services/api-client/copilotApi';
import '../styles/app.css';

const defaultRequest: LessonRequest = {
  subject: 'Mathematics',
  grade_level: '6',
  topic: 'Fractions',
  duration_minutes: 45,
  learning_objectives: ['Understand fractions', 'Solve simple fraction problems'],
  language: 'en'
};

export default function App() {
  const [request, setRequest] = useState<LessonRequest>(defaultRequest);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<GenerateResponse | null>(null);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const response = await generateLessonPlan(request);
      setResult(response);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="app">
      <h1>Multimodal AI Teaching Copilot</h1>
      <p>Standalone dissertation prototype with lesson generation and pedagogical review.</p>

      <form className="card" onSubmit={onSubmit}>
        <div className="grid">
          <label>
            Subject
            <input value={request.subject} onChange={(e) => setRequest({ ...request, subject: e.target.value })} />
          </label>
          <label>
            Grade
            <input value={request.grade_level} onChange={(e) => setRequest({ ...request, grade_level: e.target.value })} />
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
            rows={3}
            value={request.learning_objectives.join(', ')}
            onChange={(e) =>
              setRequest({
                ...request,
                learning_objectives: e.target.value
                  .split(',')
                  .map((item) => item.trim())
                  .filter(Boolean)
              })
            }
          />
        </label>

        <button disabled={loading} type="submit">
          {loading ? 'Generating...' : 'Generate Lesson Plan'}
        </button>
        {error ? <p>{error}</p> : null}
      </form>

      {result ? (
        <section className="card">
          <h2>{result.lesson_plan.title}</h2>
          {result.lesson_plan.sections.map((section) => (
            <article key={section.heading}>
              <h3>{section.heading}</h3>
              <p>{section.content}</p>
            </article>
          ))}

          <h3>Pedagogical Scorecard</h3>
          <div className="grid">
            {Object.entries(result.pedagogical_scorecard).map(([dimension, score]) => (
              <div className="score" key={dimension}>
                <strong>{dimension}</strong>
                <div>{score}/10</div>
              </div>
            ))}
          </div>

          <h3>Suggestions</h3>
          <ul>
            {result.suggestions.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </section>
      ) : null}
    </main>
  );
}
