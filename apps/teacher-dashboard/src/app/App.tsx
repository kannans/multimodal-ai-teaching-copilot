import { ChangeEvent, FormEvent, useRef, useState } from 'react';
import {
  AudioTranscriptionResponse,
  fetchConversationHistory,
  generateTeachingResources,
  generateLessonPlan,
  GenerateResponse,
  LessonPlan,
  LessonRequest,
  preprocessWorkflow,
  refineLessonPlan,
  reviewLessonPlan,
  transcribeAudio,
  transcribeVoice
} from '../services/api-client/copilotApi';
import '../styles/app.css';

const defaultRequest: LessonRequest = {
  subject: 'Mathematics',
  grade_level: '6',
  topic: 'Fractions',
  duration_minutes: 45,
  learning_objectives: ['Understand fractions', 'Solve simple fraction problems'],
  language: 'en',
  reference_material_text: ''
};

function lessonPlanToMarkdown(plan: LessonPlan): string {
  const body = plan.sections.map((section) => `## ${section.heading}\n\n${section.content}`).join('\n\n');
  return `# ${plan.title}\n\n${body}\n`;
}

function lessonPlanToSpeech(plan: LessonPlan): string {
  const body = plan.sections.map((section) => `${section.heading}. ${section.content}`).join(' ');
  return `${plan.title}. ${body}`;
}

function parseLessonPlanMarkdown(title: string, raw: string): LessonPlan {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { title, sections: [] };
  }

  const parts = trimmed.split(/^##\s+/m).filter(Boolean);
  if (parts.length <= 1 && !trimmed.includes('##')) {
    return {
      title,
      sections: [{ heading: 'Lesson Content', content: trimmed }]
    };
  }

  return {
    title,
    sections: parts.map((part) => {
      const lines = part.split('\n');
      const heading = lines[0]?.trim() || 'Section';
      const content = lines.slice(1).join('\n').trim();
      return { heading, content };
    })
  };
}

function ScorecardPanel({
  scorecard,
  suggestions,
  suggestionsSource,
  previousScorecard,
  llmScorecard,
  llmReasons,
  llmJudgeAvailable
}: {
  scorecard: Record<string, number>;
  suggestions: string[];
  suggestionsSource?: string;
  previousScorecard?: Record<string, number> | null;
  llmScorecard?: Record<string, number> | null;
  llmReasons?: Record<string, string> | null;
  llmJudgeAvailable?: boolean;
}) {
  return (
    <>
      <h3>Pedagogical Scorecard (heuristic)</h3>
      <div className="grid">
        {Object.entries(scorecard).map(([dimension, score]) => {
          const previous = previousScorecard?.[dimension];
          const delta = previous !== undefined ? score - previous : null;
          return (
            <div className="score" key={dimension}>
              <strong>{dimension.replace(/_/g, ' ')}</strong>
              <div>
                {score}/10
                {delta !== null && delta !== 0 ? (
                  <span className={`delta ${delta > 0 ? 'delta-up' : 'delta-down'}`}>
                    {' '}
                    {delta > 0 ? '▲' : '▼'} {Math.abs(delta)}
                  </span>
                ) : null}
              </div>
            </div>
          );
        })}
      </div>

      {llmJudgeAvailable && llmScorecard ? (
        <>
          <h3>LLM-as-Judge Scorecard</h3>
          <p className="empty-hint">
            Independent LLM scoring for the same dimensions, useful for comparing against the heuristic
            rubric above.
          </p>
          <div className="grid">
            {Object.entries(llmScorecard).map(([dimension, score]) => (
              <div className="score llm-score" key={dimension}>
                <strong>{dimension.replace(/_/g, ' ')}</strong>
                <div>{score}/10</div>
                {llmReasons?.[dimension] ? <p className="score-reason">{llmReasons[dimension]}</p> : null}
              </div>
            ))}
          </div>
        </>
      ) : llmJudgeAvailable === false ? (
        <p className="empty-hint">
          LLM-as-judge scoring is unavailable (set LLM_PROVIDER=ollama on review-engine to enable it).
        </p>
      ) : null}

      <h3>
        Suggestions
        {suggestionsSource ? (
          <span className={`source-badge ${suggestionsSource === 'llm' ? 'source-llm' : 'source-heuristic'}`}>
            {suggestionsSource === 'llm' ? 'LLM-generated' : 'rule-based'}
          </span>
        ) : null}
      </h3>
      <ul>
        {suggestions.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </>
  );
}

export default function App() {
  const [request, setRequest] = useState<LessonRequest>(defaultRequest);
  const [loading, setLoading] = useState(false);
  const [refineLoading, setRefineLoading] = useState(false);
  const [reviewLoading, setReviewLoading] = useState(false);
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
  const [reviewTitle, setReviewTitle] = useState('Grade 6 Fractions — Teacher Draft');
  const [reviewDraft, setReviewDraft] = useState(
    '## Learning Objectives\nStudents will compare fractions using visual models.\n\n## Core Teaching\nGuided practice with fraction strips.\n\n## Assessment\nExit ticket with three aligned questions.'
  );
  const [reviewResult, setReviewResult] = useState<{
    lesson_plan: LessonPlan;
    pedagogical_scorecard: Record<string, number>;
    suggestions: string[];
    suggestions_source?: string;
    llm_scorecard?: Record<string, number> | null;
    llm_reasons?: Record<string, string> | null;
    llm_judge_available?: boolean;
  } | null>(null);
  const [previousScorecard, setPreviousScorecard] = useState<Record<string, number> | null>(null);
  const [activeTab, setActiveTab] = useState<'generate' | 'review' | 'voice'>('generate');
  const [recording, setRecording] = useState(false);
  const [audioTranscribing, setAudioTranscribing] = useState(false);
  const [audioResult, setAudioResult] = useState<AudioTranscriptionResponse | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const [speaking, setSpeaking] = useState(false);

  function speakLessonPlan(plan: LessonPlan) {
    if (!('speechSynthesis' in window)) {
      setError('Text-to-speech is not supported in this browser.');
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(lessonPlanToSpeech(plan));
    utterance.rate = 1.0;
    utterance.onend = () => setSpeaking(false);
    utterance.onerror = () => setSpeaking(false);
    setSpeaking(true);
    window.speechSynthesis.speak(utterance);
  }

  function stopSpeaking() {
    window.speechSynthesis.cancel();
    setSpeaking(false);
  }

  function downloadLessonPlan(plan: LessonPlan) {
    const markdown = lessonPlanToMarkdown(plan);
    const blob = new Blob([markdown], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `${plan.title.replace(/[^a-z0-9]+/gi, '-').toLowerCase() || 'lesson-plan'}.md`;
    anchor.click();
    URL.revokeObjectURL(url);
  }

  function blobToBase64(blob: Blob): Promise<string> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        const dataUrl = reader.result as string;
        resolve(dataUrl.substring(dataUrl.indexOf(',') + 1));
      };
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(blob);
    });
  }

  async function startRecording() {
    setError(null);
    setAudioResult(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = MediaRecorder.isTypeSupported('audio/webm') ? 'audio/webm' : '';
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      audioChunksRef.current = [];

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      recorder.onstop = async () => {
        stream.getTracks().forEach((track) => track.stop());
        const blob = new Blob(audioChunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        if (blob.size === 0) {
          setError('No audio captured. Try recording again.');
          return;
        }

        setAudioTranscribing(true);
        try {
          const audioBase64 = await blobToBase64(blob);
          const transcription = await transcribeAudio({
            session_id: voiceSessionId,
            audio_base64: audioBase64,
            mime_type: blob.type
          });
          setAudioResult(transcription);
          if (transcription.normalized_text) {
            setRefinementInput(transcription.normalized_text);
            setVoiceDraft(transcription.normalized_text);
          }
        } catch (err) {
          setError(err instanceof Error ? err.message : 'Unknown error');
        } finally {
          setAudioTranscribing(false);
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setRecording(true);
    } catch (err) {
      setError(err instanceof Error ? `Microphone access failed: ${err.message}` : 'Microphone access failed');
    }
  }

  function stopRecording() {
    mediaRecorderRef.current?.stop();
    mediaRecorderRef.current = null;
    setRecording(false);
  }

  async function onReferenceFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }

    const text = await file.text();
    setRequest({ ...request, reference_material_text: text });
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const inputMode = request.reference_material_text?.trim() ? 'document' : 'text';
      const workflow = await preprocessWorkflow({
        input_mode: inputMode,
        text_input: `${request.subject} ${request.topic} Grade ${request.grade_level}`,
        reference_material_text: request.reference_material_text || '',
        constraints: [`Duration ${request.duration_minutes} minutes`]
      });
      setWorkflowSummary(`${workflow.intent} | ${workflow.constraints.join('; ')}`);

      const response = await generateLessonPlan(request);
      setResult(response);
      setReviewResult(null);
      setPreviousScorecard(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setLoading(false);
    }
  }

  async function onReviewSubmit(event: FormEvent) {
    event.preventDefault();
    setReviewLoading(true);
    setError(null);

    try {
      const lessonPlan = parseLessonPlanMarkdown(reviewTitle, reviewDraft);
      const response = await reviewLessonPlan({ lesson_plan: lessonPlan });
      setReviewResult(response);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setReviewLoading(false);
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
      setPreviousScorecard(result.pedagogical_scorecard);

      setResult({
        lesson_plan: refined.lesson_plan,
        pedagogical_scorecard: refined.pedagogical_scorecard,
        suggestions: refined.suggestions,
        citations: result.citations,
        llm_scorecard: refined.llm_scorecard,
        llm_reasons: refined.llm_reasons,
        llm_judge_available: refined.llm_judge_available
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
      <p>
        Standards-grounded lesson generation, teacher plan review, and multimodal refinement for
        dissertation and standalone product evaluation.
      </p>
      {workflowSummary ? <p><strong>Workflow:</strong> {workflowSummary}</p> : null}
      {error ? <p className="error">{error}</p> : null}

      <nav className="tabs" role="tablist" aria-label="Copilot workspace">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'generate'}
          className={`tab ${activeTab === 'generate' ? 'active' : ''}`}
          onClick={() => setActiveTab('generate')}
        >
          Generate Lesson Plan
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'review'}
          className={`tab ${activeTab === 'review' ? 'active' : ''}`}
          onClick={() => setActiveTab('review')}
        >
          Review Existing Plan
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'voice'}
          className={`tab ${activeTab === 'voice' ? 'active' : ''}`}
          onClick={() => setActiveTab('voice')}
        >
          Voice Input
        </button>
      </nav>

      {activeTab === 'generate' ? (
      <>
      <form className="card" onSubmit={onSubmit}>
        <h2>Generate Lesson Plan</h2>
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

        <label>
          Reference material (standards, pacing guide, textbook excerpt)
          <textarea
            rows={4}
            value={request.reference_material_text || ''}
            onChange={(e) => setRequest({ ...request, reference_material_text: e.target.value })}
            placeholder="Paste district standards or unit guidance to ground generation."
          />
        </label>

        <label>
          Upload reference file (.md or .txt)
          <input accept=".md,.txt,text/plain,text/markdown" type="file" onChange={onReferenceFileChange} />
        </label>

        <button disabled={loading} type="submit">
          {loading ? 'Generating...' : 'Generate Lesson Plan'}
        </button>
      </form>

      {result ? (
        <section className="card" id="lesson-output">
          <div className="lesson-header">
            <h2>{result.lesson_plan.title}</h2>
            <div className="lesson-actions">
              {speaking ? (
                <button type="button" className="ghost" onClick={stopSpeaking}>
                  Stop Reading
                </button>
              ) : (
                <button type="button" className="ghost" onClick={() => speakLessonPlan(result.lesson_plan)}>
                  Read Aloud
                </button>
              )}
              <button type="button" className="ghost" onClick={() => downloadLessonPlan(result.lesson_plan)}>
                Export .md
              </button>
            </div>
          </div>
          {result.lesson_plan.sections.map((section) => (
            <article key={section.heading}>
              <h3>{section.heading}</h3>
              <p>{section.content}</p>
            </article>
          ))}

          <ScorecardPanel
            scorecard={result.pedagogical_scorecard}
            suggestions={result.suggestions}
            suggestionsSource={result.suggestions_source}
            previousScorecard={previousScorecard}
            llmScorecard={result.llm_scorecard}
            llmReasons={result.llm_reasons}
            llmJudgeAvailable={result.llm_judge_available}
          />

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
      ) : (
        <p className="empty-hint">Fill in the lesson details above and generate a plan to see the lesson, pedagogical scorecard, citations, and refinement tools here.</p>
      )}
      </>
      ) : null}

      {activeTab === 'review' ? (
      <form className="card" onSubmit={onReviewSubmit}>
        <h2>Review Existing Plan</h2>
        <p>Score any teacher-authored lesson plan without generating a new one.</p>
        <label>
          Plan title
          <input value={reviewTitle} onChange={(e) => setReviewTitle(e.target.value)} />
        </label>
        <label>
          Plan content (use ## headings for sections)
          <textarea rows={8} value={reviewDraft} onChange={(e) => setReviewDraft(e.target.value)} />
        </label>
        <button disabled={reviewLoading} type="submit">
          {reviewLoading ? 'Reviewing...' : 'Review Lesson Plan'}
        </button>
        {reviewResult ? (
          <div className="subcard" id="review-output">
            <ScorecardPanel
              scorecard={reviewResult.pedagogical_scorecard}
              suggestions={reviewResult.suggestions}
              suggestionsSource={reviewResult.suggestions_source}
              llmScorecard={reviewResult.llm_scorecard}
              llmReasons={reviewResult.llm_reasons}
              llmJudgeAvailable={reviewResult.llm_judge_available}
            />
          </div>
        ) : null}
      </form>
      ) : null}

      {activeTab === 'voice' ? (
      <>
      <div className="card">
        <h2>Record Voice Request</h2>
        <p>
          Record a spoken lesson request or refinement with your microphone. Audio is transcribed by
          the on-device Whisper model and sent to the Refine Lesson box on the Generate tab.
        </p>
        <div className="recorder-controls">
          {!recording ? (
            <button type="button" disabled={audioTranscribing} onClick={startRecording}>
              {audioTranscribing ? 'Transcribing audio...' : 'Start Recording'}
            </button>
          ) : (
            <button type="button" className="recording" onClick={stopRecording}>
              Stop Recording
            </button>
          )}
          {recording ? <span className="recording-indicator">Recording... speak now</span> : null}
        </div>
        {audioResult ? (
          <div className="subcard">
            <h3>Transcription</h3>
            <p>“{audioResult.normalized_text}”</p>
            <p className="empty-hint">
              Language: {audioResult.language} ({Math.round(audioResult.language_probability * 100)}% confidence)
              {' · '}Audio length: {audioResult.duration_seconds}s{' · '}Model: whisper-{audioResult.model}
            </p>
          </div>
        ) : null}
      </div>

      <form className="card" onSubmit={onVoiceTranscribe}>
        <h2>Typed Voice Draft (fallback)</h2>
        <p>No microphone? Type the spoken request and send it to the Refine Lesson box instead.</p>
        <label>
          Spoken draft
          <textarea rows={2} value={voiceDraft} onChange={(e) => setVoiceDraft(e.target.value)} />
        </label>
        <button disabled={voiceLoading} type="submit">
          {voiceLoading ? 'Transcribing...' : 'Transcribe to Refinement'}
        </button>
        {refinementInput ? (
          <p className="empty-hint">Latest transcript ready for refinement: “{refinementInput}”</p>
        ) : null}
      </form>
      </>
      ) : null}
    </main>
  );
}
