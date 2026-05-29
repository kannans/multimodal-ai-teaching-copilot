import { FormEvent, useState } from 'react';
import {
  fetchConversationHistory,
  generateTeachingResources,
  generateLessonPlan,
  GenerateResponse,
  LessonRequest,
  preprocessWorkflow,
  refineLessonPlan,
  transcribeVoice
} from '../services/api-client/copilotApi';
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
  const [refineLoading, setRefineLoading] = useState(false);
  const [voiceLoading, setVoiceLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<GenerateResponse | null>(null);
  const [refinementInput, setRefinementInput] = useState('Add one collaborative classroom activity.');
  const [voiceDraft, setVoiceDraft] = useState('Please make this lesson more interactive.');
  const [voiceSessionId] = useState('session-001');
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [refinementCount, setRefinementCount] = useState(0);
  const [history, setHistory] = useState<Array<{ refinement_input: string; created_at: string }>>([]);
  const [workflowSummary, setWorkflowSummary] = useState<string>('');
  const [resourceLoading, setResourceLoading] = useState(false);
  const [resources, setResources] = useState<Array<{ type: string; content: string }>>([]);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const workflow = await preprocessWorkflow({
        input_mode: 'text',
        text_input: `${request.subject} ${request.topic} Grade ${request.grade_level}`,
        constraints: [`Duration ${request.duration_minutes} minutes`]
      });
      setWorkflowSummary(`${workflow.intent} | ${workflow.constraints.join('; ')}`);

      const response = await generateLessonPlan(request);
      setResult(response);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setLoading(false);
    }
  }

  async function onRefineSubmit(event: FormEvent) {
    event.preventDefault();
    if (!result || !refinementInput.trim()) {
      return;
    }

    setRefineLoading(true);
    setError(null);

    try {
      const refined = await refineLessonPlan({
        lesson_plan: result.lesson_plan,
        refinement_input: refinementInput,
        conversation_id: conversationId || undefined
      });

      setConversationId(refined.conversation_id);
      setRefinementCount(refined.refinement_count);

      setResult({
        lesson_plan: refined.lesson_plan,
        pedagogical_scorecard: refined.pedagogical_scorecard,
        suggestions: refined.suggestions,
        citations: result.citations
      });

      const historyPayload = await fetchConversationHistory(refined.conversation_id);
      setHistory(historyPayload.history);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setRefineLoading(false);
    }
  }

  async function onVoiceTranscribe(event: FormEvent) {
    event.preventDefault();
    if (!voiceDraft.trim()) {
      return;
    }

    setVoiceLoading(true);
    setError(null);

    try {
      const transcribed = await transcribeVoice({
        session_id: voiceSessionId,
        language: request.language || 'en',
        transcript: voiceDraft
      });
      setRefinementInput(transcribed.normalized_text);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setVoiceLoading(false);
    }
  }

  async function onGenerateResources(event: FormEvent) {
    event.preventDefault();
    if (!result) {
      return;
    }

    setResourceLoading(true);
    setError(null);

    try {
      const payload = await generateTeachingResources({
        lesson_plan: result.lesson_plan,
        resource_types: ['quiz', 'activity', 'worksheet']
      });
      setResources(payload.resources);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setResourceLoading(false);
    }
  }

  return (
    <main className="app">
      <h1>Multimodal AI Teaching Copilot</h1>
      <p>Standalone dissertation prototype with lesson generation and pedagogical review.</p>
      {workflowSummary ? <p><strong>Workflow:</strong> {workflowSummary}</p> : null}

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

      <form className="card" onSubmit={onVoiceTranscribe}>
        <h2>Voice Input Simulator</h2>
        <p>Enter a spoken request draft and transcribe it to refinement text.</p>
        <label>
          Spoken draft
          <textarea rows={2} value={voiceDraft} onChange={(e) => setVoiceDraft(e.target.value)} />
        </label>
        <button disabled={voiceLoading} type="submit">
          {voiceLoading ? 'Transcribing...' : 'Transcribe to Refinement'}
        </button>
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

          <h3>Citations</h3>
          <ul>
            {result.citations.map((item) => (
              <li key={item.id}>
                {item.id}: {item.source}
              </li>
            ))}
          </ul>

          <h3>Refinement Session</h3>
          <p>Conversation ID: {conversationId || 'Not started yet'}</p>
          <p>Refinement count: {refinementCount}</p>
          {history.length ? (
            <ul>
              {history.map((item, index) => (
                <li key={`${item.created_at}-${index}`}>
                  {item.created_at}: {item.refinement_input}
                </li>
              ))}
            </ul>
          ) : null}

          <form className="card subcard" onSubmit={onRefineSubmit}>
            <h3>Refine Lesson</h3>
            <label>
              Refinement request
              <textarea rows={2} value={refinementInput} onChange={(e) => setRefinementInput(e.target.value)} />
            </label>
            <button disabled={refineLoading} type="submit">
              {refineLoading ? 'Refining...' : 'Apply Refinement'}
            </button>
          </form>

          <form className="card subcard" onSubmit={onGenerateResources}>
            <h3>Teaching Resource Generation</h3>
            <button disabled={resourceLoading} type="submit">
              {resourceLoading ? 'Generating resources...' : 'Generate Teaching Resources'}
            </button>
            {resources.length ? (
              <ul>
                {resources.map((item, index) => (
                  <li key={`${item.type}-${index}`}>
                    <strong>{item.type}:</strong> {item.content}
                  </li>
                ))}
              </ul>
            ) : null}
          </form>
        </section>
      ) : null}
    </main>
  );
}
