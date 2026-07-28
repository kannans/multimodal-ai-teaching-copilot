import { ChangeEvent, FormEvent, ReactNode, useRef, useState } from 'react';
import {
  AudioTranscriptionResponse,
  fetchConversationHistory,
  generateTeachingResources,
  generateLessonPlan,
  LessonPlan,
  LessonRequest,
  preprocessWorkflow,
  refineLessonPlan,
  reviewLessonPlan,
  transcribeAudio,
  transcribeVoice
} from '../services/api-client/copilotApi';
import CompareView from './CompareView';
import GenerationProgress, { GenerationStage } from './GenerationProgress';
import HealthView from './HealthView';
import ReportsView from './ReportsView';
import SusSurveyView from './SusSurveyView';
import '../styles/app.css';

type ViewState = 'landing' | 'generating' | 'workspace' | 'reports' | 'compare' | 'health' | 'survey';

const UTILITY_VIEWS: ViewState[] = ['reports', 'health', 'compare', 'survey'];
type LandingMode = 'choose' | 'generate' | 'import';
type DocumentMode = 'edit' | 'preview';

const LESSON_TEMPLATES: Array<{ id: string; label: string; headings: string[] }> = [
  {
    id: 'standard',
    label: 'Standard period lesson',
    headings: [
      'Learning Objectives',
      'Warm-up',
      'Core Teaching',
      'Independent Practice',
      'Assessment and Closure',
      'Differentiation'
    ]
  },
  {
    id: 'five_e',
    label: '5E inquiry (Engage → Evaluate)',
    headings: ['Engage', 'Explore', 'Explain', 'Elaborate', 'Evaluate']
  },
  {
    id: 'gradual_release',
    label: 'Gradual release (I do / We do / You do)',
    headings: [
      'Learning Objectives',
      'I Do (Model)',
      'We Do (Guided Practice)',
      'You Do (Independent Practice)',
      'Assessment'
    ]
  },
  {
    id: 'short_review',
    label: 'Short review lesson',
    headings: ['Do Now', 'Quick Review', 'Guided Practice', 'Exit Ticket']
  },
  {
    id: 'custom',
    label: 'Custom — paste school template',
    headings: []
  }
];

const defaultRequest: LessonRequest = {
  subject: 'Mathematics',
  grade_level: '6',
  topic: 'Fractions',
  duration_minutes: 45,
  learning_objectives: ['Understand fractions', 'Solve simple fraction problems'],
  language: 'en',
  reference_material_text: '',
  template_id: 'standard',
  custom_template_text: ''
};

function parseLearningObjectives(raw: string): string[] {
  return raw
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
}

function isMetaSection(heading: string): boolean {
  return heading.trim().toLowerCase() === 'refinement update';
}

function sanitizeLessonPlan(plan: LessonPlan): LessonPlan {
  return {
    ...plan,
    sections: plan.sections.filter((section) => !isMetaSection(section.heading))
  };
}

function lessonPlanToMarkdown(plan: LessonPlan): string {
  const body = sanitizeLessonPlan(plan)
    .sections.map((section) => `## ${section.heading}\n\n${section.content}`)
    .join('\n\n');
  return `# ${plan.title}\n\n${body}\n`;
}

function lessonPlanToSpeech(plan: LessonPlan): string {
  const body = sanitizeLessonPlan(plan)
    .sections.map((section) => `${section.heading}. ${section.content}`)
    .join(' ');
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

function markdownToLessonPlan(raw: string, fallbackTitle: string): LessonPlan {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { title: fallbackTitle, sections: [] };
  }

  const titleMatch = trimmed.match(/^#\s+(.+?)(?:\r?\n|$)/);
  if (titleMatch) {
    const title = titleMatch[1].trim();
    const body = trimmed.slice(titleMatch[0].length).trim();
    return parseLessonPlanMarkdown(title, body);
  }

  return parseLessonPlanMarkdown(fallbackTitle, trimmed);
}

type ContentBlock =
  | { type: 'subheading'; text: string }
  | { type: 'paragraph'; text: string }
  | { type: 'list'; items: string[] };

function isSubheadingLine(line: string): boolean {
  if (/^#{2,4}\s+/.test(line)) {
    return true;
  }
  if (/^\*\*.+\*\*:?$/.test(line)) {
    return true;
  }
  if (/^Example\s+\d+:/i.test(line)) {
    return true;
  }
  if (/^[A-Z][^.!?]{0,80}:$/.test(line) && line.length < 90) {
    return true;
  }
  return false;
}

function normalizeSubheading(line: string): string {
  return line
    .replace(/^#{2,4}\s+/, '')
    .replace(/^\*\*|\*\*:?$/g, '')
    .trim();
}

function parseSectionContent(content: string): ContentBlock[] {
  const lines = content.split('\n');
  const blocks: ContentBlock[] = [];
  let index = 0;

  while (index < lines.length) {
    const line = lines[index].trim();
    if (!line) {
      index += 1;
      continue;
    }

    if (isSubheadingLine(line)) {
      blocks.push({ type: 'subheading', text: normalizeSubheading(line) });
      index += 1;
      continue;
    }

    if (/^[-*•]\s+/.test(line)) {
      const items: string[] = [];
      while (index < lines.length && /^[-*•]\s+/.test(lines[index].trim())) {
        items.push(lines[index].trim().replace(/^[-*•]\s+/, ''));
        index += 1;
      }
      blocks.push({ type: 'list', items });
      continue;
    }

    const paragraphLines: string[] = [];
    while (index < lines.length) {
      const current = lines[index].trim();
      if (!current) {
        break;
      }
      if (isSubheadingLine(current) || /^[-*•]\s+/.test(current)) {
        break;
      }
      paragraphLines.push(current);
      index += 1;
    }

    blocks.push({ type: 'paragraph', text: paragraphLines.join(' ') });
  }

  return blocks;
}

function renderInlineText(text: string): ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*)/g).map((part, partIndex) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return <strong key={partIndex}>{part.slice(2, -2)}</strong>;
    }
    return part;
  });
}

function LessonSectionContent({ content }: { content: string }) {
  const blocks = parseSectionContent(content);

  if (!blocks.length) {
    return null;
  }

  return (
    <div className="section-content">
      {blocks.map((block, blockIndex) => {
        if (block.type === 'subheading') {
          return (
            <h4 className="plan-subheading" key={`sub-${blockIndex}`}>
              {block.text}
            </h4>
          );
        }

        if (block.type === 'list') {
          return (
            <ul className="plan-list" key={`list-${blockIndex}`}>
              {block.items.map((item, itemIndex) => (
                <li key={itemIndex}>{renderInlineText(item)}</li>
              ))}
            </ul>
          );
        }

        return (
          <p className="plan-paragraph" key={`para-${blockIndex}`}>
            {renderInlineText(block.text)}
          </p>
        );
      })}
    </div>
  );
}

function LessonPlanPreview({ plan }: { plan: LessonPlan }) {
  const sections = sanitizeLessonPlan(plan).sections;

  if (!sections.length) {
    return <p className="empty-hint">No sections to preview yet.</p>;
  }

  return (
    <div className="document-preview">
      {sections.map((section, sectionIndex) => (
        <section className="plan-section" key={`${section.heading}-${sectionIndex}`}>
          <h3 className="plan-section-heading">{section.heading}</h3>
          <LessonSectionContent content={section.content} />
        </section>
      ))}
    </div>
  );
}

function averageScore(scorecard: Record<string, number>): number {
  const values = Object.values(scorecard);
  if (!values.length) {
    return 0;
  }
  return Math.round((values.reduce((sum, value) => sum + value, 0) / values.length) * 10) / 10;
}

function roundTo1(value: number): number {
  return Math.round(value * 10) / 10;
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
  const overall = averageScore(scorecard);
  const previousOverall = previousScorecard ? averageScore(previousScorecard) : null;
  const overallDelta = previousOverall !== null ? roundTo1(overall - previousOverall) : null;

  return (
    <>
      {previousScorecard ? (
        <p className="score-summary" aria-live="polite">
          Overall score: <strong>{overall}/10</strong>
          <span className="score-was"> (was {previousOverall}/10)</span>
          {overallDelta !== null && overallDelta !== 0 ? (
            <span className={`delta ${overallDelta > 0 ? 'delta-up' : 'delta-down'}`}>
              {' '}
              {overallDelta > 0 ? '▲' : '▼'} {Math.abs(overallDelta).toFixed(1)}
            </span>
          ) : overallDelta === 0 ? (
            <span className="score-unchanged"> · unchanged</span>
          ) : null}
        </p>
      ) : null}
      <h3>Pedagogical Scorecard (heuristic)</h3>
      <div className="grid">
        {Object.entries(scorecard).map(([dimension, score]) => {
          const previous = previousScorecard?.[dimension];
          const delta = previous !== undefined ? roundTo1(score - previous) : null;
          return (
            <div className="score" key={dimension}>
              <strong>{dimension.replace(/_/g, ' ')}</strong>
              <div>
                {score}/10
                {previous !== undefined ? <span className="score-was"> (was {previous})</span> : null}
                {delta !== null && delta !== 0 ? (
                  <span className={`delta ${delta > 0 ? 'delta-up' : 'delta-down'}`}>
                    {' '}
                    {delta > 0 ? '▲' : '▼'} {Math.abs(delta).toFixed(1)}
                  </span>
                ) : delta === 0 && previous !== undefined ? (
                  <span className="score-unchanged"> · same</span>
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
  const [viewState, setViewState] = useState<ViewState>('landing');
  const [landingMode, setLandingMode] = useState<LandingMode>('choose');

  const [request, setRequest] = useState<LessonRequest>(defaultRequest);
  const [learningObjectivesInput, setLearningObjectivesInput] = useState(
    defaultRequest.learning_objectives.join(', ')
  );
  const [importTitle, setImportTitle] = useState('Grade 6 Fractions — Teacher Draft');
  const [importDraft, setImportDraft] = useState(
    '## Learning Objectives\nStudents will compare fractions using visual models.\n\n## Core Teaching\nGuided practice with fraction strips.\n\n## Assessment\nExit ticket with three aligned questions.'
  );

  const [currentPlan, setCurrentPlan] = useState<LessonPlan | null>(null);
  const [planMarkdown, setPlanMarkdown] = useState('');
  const [documentMode, setDocumentMode] = useState<DocumentMode>('edit');
  const [citations, setCitations] = useState<Array<{ id: string; source: string }>>([]);

  const [reviewLoading, setReviewLoading] = useState(false);
  const [reviewResult, setReviewResult] = useState<{
    pedagogical_scorecard: Record<string, number>;
    suggestions: string[];
    suggestions_source?: string;
    llm_scorecard?: Record<string, number> | null;
    llm_reasons?: Record<string, string> | null;
    llm_judge_available?: boolean;
  } | null>(null);
  const [previousScorecard, setPreviousScorecard] = useState<Record<string, number> | null>(null);
  const [reviewPanelOpen, setReviewPanelOpen] = useState(false);

  const [refinementInput, setRefinementInput] = useState('Add one collaborative classroom activity.');
  const [refineLoading, setRefineLoading] = useState(false);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [refinementCount, setRefinementCount] = useState(0);
  const [history, setHistory] = useState<Array<{ refinement_input: string; created_at: string }>>([]);

  const [resourceLoading, setResourceLoading] = useState(false);
  const [resources, setResources] = useState<Array<{ type: string; content: string }>>([]);
  const [workflowSummary, setWorkflowSummary] = useState<string>('');

  const [error, setError] = useState<string | null>(null);
  const [speaking, setSpeaking] = useState(false);
  const [generationStage, setGenerationStage] = useState<GenerationStage>('preprocess');

  const [recording, setRecording] = useState(false);
  const [audioTranscribing, setAudioTranscribing] = useState(false);
  const [audioResult, setAudioResult] = useState<AudioTranscriptionResponse | null>(null);
  const [voiceSessionId] = useState('session-001');
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);

  function resetReviewState() {
    setReviewResult(null);
    setPreviousScorecard(null);
    setReviewPanelOpen(false);
  }

  function applyPlanUpdate(plan: LessonPlan) {
    const cleanPlan = sanitizeLessonPlan(plan);
    setCurrentPlan(cleanPlan);
    setPlanMarkdown(lessonPlanToMarkdown(cleanPlan));
    return cleanPlan;
  }

  function enterWorkspace(plan: LessonPlan, planCitations: Array<{ id: string; source: string }> = []) {
    applyPlanUpdate(plan);
    setDocumentMode('edit');
    setCitations(planCitations);
    resetReviewState();
    setResources([]);
    setConversationId(null);
    setRefinementCount(0);
    setHistory([]);
    setViewState('workspace');
  }

  function handlePlanMarkdownChange(event: ChangeEvent<HTMLTextAreaElement>) {
    const value = event.target.value;
    setPlanMarkdown(value);
    setCurrentPlan(sanitizeLessonPlan(markdownToLessonPlan(value, currentPlan?.title ?? 'Lesson Plan')));
    if (reviewResult) {
      resetReviewState();
    }
  }

  function returnToLanding() {
    setViewState('landing');
    setLandingMode('choose');
    setError(null);
    stopSpeaking();
  }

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
            const normalized = await transcribeVoice({
              session_id: voiceSessionId,
              language: request.language || 'en',
              transcript: transcription.normalized_text
            });
            setRefinementInput(normalized.normalized_text);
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

  function toggleRecording() {
    if (recording) {
      stopRecording();
    } else {
      void startRecording();
    }
  }

  async function onReferenceFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }
    const text = await file.text();
    setRequest({ ...request, reference_material_text: text });
  }

  async function onGenerateSubmit(event: FormEvent) {
    event.preventDefault();
    if (
      request.template_id === 'custom' &&
      !(request.custom_template_text || '').trim()
    ) {
      setError('Paste your school template headings, or choose a predefined template.');
      return;
    }

    setViewState('generating');
    setGenerationStage('preprocess');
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

      setGenerationStage('retrieve');
      const stageTimer = window.setTimeout(() => setGenerationStage('generate'), 1200);
      const response = await generateLessonPlan({
        ...request,
        learning_objectives: parseLearningObjectives(learningObjectivesInput),
        template_id: request.template_id || 'standard',
        custom_template_text: request.custom_template_text || ''
      });
      window.clearTimeout(stageTimer);
      enterWorkspace(response.lesson_plan, response.citations);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
      setViewState('landing');
      setLandingMode('generate');
    }
  }

  function onImportSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    const plan = parseLessonPlanMarkdown(importTitle, importDraft);
    setWorkflowSummary('');
    enterWorkspace(plan);
  }

  async function onEvaluateQuality() {
    if (!currentPlan) {
      return;
    }

    setReviewLoading(true);
    setError(null);

    try {
      const response = await reviewLessonPlan({ lesson_plan: currentPlan });
      setPreviousScorecard(reviewResult?.pedagogical_scorecard ?? null);
      setReviewResult({
        pedagogical_scorecard: response.pedagogical_scorecard,
        suggestions: response.suggestions,
        suggestions_source: response.suggestions_source,
        llm_scorecard: response.llm_scorecard,
        llm_reasons: response.llm_reasons,
        llm_judge_available: response.llm_judge_available
      });
      setReviewPanelOpen(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setReviewLoading(false);
    }
  }

  async function onRefineSubmit(event: FormEvent) {
    event.preventDefault();
    if (!currentPlan || !refinementInput.trim()) {
      return;
    }

    const priorScorecard = reviewResult?.pedagogical_scorecard ?? null;

    setRefineLoading(true);
    setError(null);

    try {
      const refined = await refineLessonPlan({
        lesson_plan: currentPlan,
        refinement_input: refinementInput,
        conversation_id: conversationId || undefined
      });

      setConversationId(refined.conversation_id);
      setRefinementCount(refined.refinement_count);
      const updatedPlan = applyPlanUpdate(refined.lesson_plan);
      setRefinementInput('');

      const historyPayload = await fetchConversationHistory(refined.conversation_id);
      setHistory(historyPayload.history);

      const response = await reviewLessonPlan({
        lesson_plan: updatedPlan,
        include_llm_judge: false
      });
      setPreviousScorecard(priorScorecard);
      setReviewResult({
        pedagogical_scorecard: response.pedagogical_scorecard,
        suggestions: response.suggestions,
        suggestions_source: response.suggestions_source,
        llm_scorecard: null,
        llm_reasons: null,
        llm_judge_available: response.llm_judge_available
      });
      setReviewPanelOpen(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setRefineLoading(false);
    }
  }

  async function onGenerateResources() {
    if (!currentPlan) {
      return;
    }

    setResourceLoading(true);
    setError(null);

    try {
      const payload = await generateTeachingResources({
        lesson_plan: currentPlan,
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
      <header className="app-header">
        <div>
          <h1>Multimodal AI Teaching Copilot</h1>
          <p className="tagline">
            One workspace for lesson creation, voice refinement, and on-demand pedagogical evaluation.
          </p>
        </div>
        <nav className="app-nav" aria-label="Main navigation">
          {!UTILITY_VIEWS.includes(viewState) ? (
            <>
              <button type="button" className="ghost" onClick={() => setViewState('reports')}>
                Reports
              </button>
              <button type="button" className="ghost" onClick={() => setViewState('health')}>
                System Health
              </button>
              <button type="button" className="ghost" onClick={() => setViewState('survey')}>
                Usability Survey
              </button>
            </>
          ) : viewState !== 'compare' ? (
            <button type="button" className="ghost" onClick={returnToLanding}>
              Back to lessons
            </button>
          ) : null}
          {viewState === 'workspace' ? (
            <button type="button" className="ghost" onClick={returnToLanding}>
              Start New Session
            </button>
          ) : null}
        </nav>
      </header>

      {workflowSummary && viewState === 'workspace' ? (
        <p className="workflow-banner">
          <strong>Workflow:</strong> {workflowSummary}
        </p>
      ) : null}
      {error ? <p className="error">{error}</p> : null}

      {viewState === 'reports' ? (
        <ReportsView onBack={returnToLanding} onOpenSurvey={() => setViewState('survey')} />
      ) : null}

      {viewState === 'health' ? <HealthView onBack={returnToLanding} /> : null}

      {viewState === 'survey' ? (
        <SusSurveyView onBack={returnToLanding} onViewReports={() => setViewState('reports')} />
      ) : null}

      {viewState === 'compare' ? (
        <CompareView onBack={returnToLanding} defaultRequest={defaultRequest} />
      ) : null}

      {viewState === 'generating' ? (
        <GenerationProgress stage={generationStage} />
      ) : null}

      {viewState === 'landing' ? (
        <section className="landing">
          {landingMode === 'choose' ? (
            <div className="landing-choices">
              <h2>What would you like to do today?</h2>
              <div className="choice-grid">
                <button type="button" className="choice-card" onClick={() => setLandingMode('generate')}>
                  <span className="choice-icon" aria-hidden="true">
                    ✦
                  </span>
                  <strong>Generate New Lesson Plan</strong>
                  <span>Build a standards-grounded plan from subject, grade, topic, and duration.</span>
                </button>
                <button type="button" className="choice-card" onClick={() => setLandingMode('import')}>
                  <span className="choice-icon" aria-hidden="true">
                    ↗
                  </span>
                  <strong>Import &amp; Evaluate Existing Plan</strong>
                  <span>Paste a draft you already have and refine it in the unified workspace.</span>
                </button>
                <button type="button" className="choice-card" onClick={() => setViewState('compare')}>
                  <span className="choice-icon" aria-hidden="true">
                    ⇄
                  </span>
                  <strong>Compare Copilot vs Naive LLM</strong>
                  <span>
                    Same prompt through RAG-grounded generation and a no-retrieval baseline — citations vs none.
                  </span>
                </button>
              </div>
            </div>
          ) : null}

          {landingMode === 'generate' ? (
            <form className="card landing-form" onSubmit={onGenerateSubmit}>
              <button type="button" className="back-link" onClick={() => setLandingMode('choose')}>
                ← Back
              </button>
              <h2>Generate New Lesson Plan</h2>
              <div className="grid">
                <label>
                  Subject
                  <input
                    value={request.subject}
                    onChange={(e) => setRequest({ ...request, subject: e.target.value })}
                  />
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
                  rows={3}
                  value={learningObjectivesInput}
                  onChange={(e) => setLearningObjectivesInput(e.target.value)}
                />
              </label>

              <label>
                Lesson plan template
                <select
                  value={request.template_id || 'standard'}
                  onChange={(e) =>
                    setRequest({
                      ...request,
                      template_id: e.target.value,
                      custom_template_text:
                        e.target.value === 'custom' ? request.custom_template_text || '' : ''
                    })
                  }
                >
                  {LESSON_TEMPLATES.map((template) => (
                    <option key={template.id} value={template.id}>
                      {template.label}
                    </option>
                  ))}
                </select>
              </label>

              {request.template_id === 'custom' ? (
                <label>
                  Paste your school template (use ## headings, or one section name per line)
                  <textarea
                    className="import-textarea"
                    rows={8}
                    value={request.custom_template_text || ''}
                    onChange={(e) => setRequest({ ...request, custom_template_text: e.target.value })}
                    placeholder={
                      '## Learning outcomes\n## Prior knowledge\n## Teaching points\n## Activities\n## Assessment\n## Homework'
                    }
                    required
                  />
                </label>
              ) : (
                <p className="template-preview empty-hint">
                  Sections that will be generated:{' '}
                  {(
                    LESSON_TEMPLATES.find((t) => t.id === (request.template_id || 'standard'))
                      ?.headings || []
                  ).join(' · ')}
                </p>
              )}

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

              <button type="submit">Generate Lesson Plan</button>
            </form>
          ) : null}

          {landingMode === 'import' ? (
            <form className="card landing-form" onSubmit={onImportSubmit}>
              <button type="button" className="back-link" onClick={() => setLandingMode('choose')}>
                ← Back
              </button>
              <h2>Import Existing Plan</h2>
              <p>Paste your lesson plan below. Use ## headings to separate sections.</p>
              <label>
                Plan title
                <input value={importTitle} onChange={(e) => setImportTitle(e.target.value)} />
              </label>
              <label>
                Plan content
                <textarea
                  className="import-textarea"
                  rows={14}
                  value={importDraft}
                  onChange={(e) => setImportDraft(e.target.value)}
                  placeholder="## Learning Objectives&#10;...&#10;&#10;## Core Teaching&#10;..."
                />
              </label>
              <button type="submit">Open in Workspace</button>
            </form>
          ) : null}
        </section>
      ) : null}

      {viewState === 'workspace' && currentPlan ? (
        <section className={`workspace ${reviewPanelOpen ? 'workspace-with-panel' : ''}`}>
          <div className="workspace-main">
            <article className="card document-panel" id="lesson-output">
              <div className="lesson-header">
                <h2>{currentPlan.title}</h2>
                <div className="lesson-actions">
                  {speaking ? (
                    <button type="button" className="ghost" onClick={stopSpeaking} disabled={refineLoading}>
                      Stop Reading
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="ghost"
                      onClick={() => speakLessonPlan(currentPlan)}
                      disabled={refineLoading}
                    >
                      Read Aloud
                    </button>
                  )}
                  <button
                    type="button"
                    className={`ghost ${documentMode === 'preview' ? 'ghost-active' : ''}`}
                    onClick={() => setDocumentMode(documentMode === 'preview' ? 'edit' : 'preview')}
                    disabled={refineLoading}
                    aria-pressed={documentMode === 'preview'}
                  >
                    {documentMode === 'preview' ? 'Edit' : 'Preview'}
                  </button>
                  <button
                    type="button"
                    className="ghost"
                    onClick={() => downloadLessonPlan(currentPlan)}
                    disabled={refineLoading}
                  >
                    Export .md
                  </button>
                </div>
              </div>

              {documentMode === 'edit' ? (
                <label className="plan-editor-label">
                  <span className="plan-editor-hint">
                    Edit your lesson plan directly. Use <code>#</code> for the title and <code>##</code> for section
                    headings.
                  </span>
                  <textarea
                    className="plan-editor"
                    value={planMarkdown}
                    onChange={handlePlanMarkdownChange}
                    disabled={refineLoading}
                    rows={24}
                    aria-label="Lesson plan document"
                    spellCheck
                  />
                </label>
              ) : (
                <LessonPlanPreview plan={currentPlan} />
              )}

              {refineLoading ? (
                <p className="plan-updating-hint" aria-live="polite">
                  AI is updating your plan — document editing is temporarily locked.
                </p>
              ) : null}

              <div className="evaluate-row">
                <button
                  type="button"
                  className="evaluate-btn"
                  disabled={reviewLoading || refineLoading}
                  onClick={() => void onEvaluateQuality()}
                >
                  {reviewLoading ? 'Evaluating…' : 'Evaluate Pedagogical Quality'}
                </button>
                {reviewResult && !reviewPanelOpen ? (
                  <button type="button" className="ghost" onClick={() => setReviewPanelOpen(true)}>
                    Show Evaluation
                  </button>
                ) : null}
                {!reviewResult ? (
                  <span className="evaluate-hint">
                    Review is on-demand — scores update automatically after each refinement.
                  </span>
                ) : null}
              </div>

              {citations.length ? (
                <details className="citations-details">
                  <summary>Citations ({citations.length})</summary>
                  <ul>
                    {citations.map((item) => (
                      <li key={item.id}>
                        {item.id}: {item.source}
                      </li>
                    ))}
                  </ul>
                </details>
              ) : null}
            </article>

            <form className={`card refinement-panel ${refineLoading ? 'is-loading' : ''}`} onSubmit={onRefineSubmit}>
              <h3>Refine with Text or Voice</h3>
              <p className="refinement-hint">
                Describe how you would like to improve this plan. Use the microphone to speak your request.
              </p>

              <div className="refinement-input-row">
                <label className="refinement-label">
                  Refinement request
                  <textarea
                    rows={3}
                    value={refinementInput}
                    onChange={(e) => setRefinementInput(e.target.value)}
                    disabled={refineLoading}
                    placeholder="e.g. Add a collaborative group activity for the middle section."
                  />
                </label>
                <button
                  type="button"
                  className={`mic-btn ${recording ? 'mic-btn-recording' : ''}`}
                  disabled={audioTranscribing || refineLoading}
                  onClick={toggleRecording}
                  aria-label={recording ? 'Stop recording' : 'Record voice refinement'}
                  title={recording ? 'Stop recording' : 'Record voice refinement'}
                >
                  {audioTranscribing ? '…' : recording ? '■' : '🎤'}
                </button>
              </div>

              {recording ? <p className="recording-indicator">Recording… speak your refinement request</p> : null}
              {audioResult ? (
                <p className="transcript-hint">
                  Transcribed ({audioResult.language}, {Math.round(audioResult.language_probability * 100)}%
                  confidence)
                </p>
              ) : null}

              <div className="refinement-actions">
                <button disabled={refineLoading || !refinementInput.trim()} type="submit">
                  {refineLoading ? 'AI is updating your plan…' : 'Apply Refinement'}
                </button>
              </div>

              {(conversationId || history.length > 0) && (
                <details className="session-details">
                  <summary>
                    Refinement session · {refinementCount} change{refinementCount === 1 ? '' : 's'}
                  </summary>
                  <p className="session-meta">Conversation ID: {conversationId}</p>
                  {history.length ? (
                    <ul>
                      {history.map((item, index) => (
                        <li key={`${item.created_at}-${index}`}>
                          {item.created_at}: {item.refinement_input}
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </details>
              )}
            </form>

            <div className="card resources-panel">
              <h3>Teaching Resources</h3>
              <p className="refinement-hint">
                Generate supplementary quiz, activity, and worksheet materials. These appear separately and do not
                modify your lesson plan.
              </p>
              <button
                type="button"
                disabled={resourceLoading || refineLoading}
                onClick={() => void onGenerateResources()}
              >
                {resourceLoading ? 'Generating resources…' : 'Generate Quiz, Activity & Worksheet'}
              </button>
            </div>

            {resources.length ? (
              <section className="card generated-resources-panel" aria-label="Generated resources">
                <h3>Generated Resources</h3>
                <p className="generated-resources-intro">
                  Supplementary materials based on your current lesson plan.
                </p>
                <div className="resource-cards">
                  {resources.map((item, index) => (
                    <article className="resource-card" key={`${item.type}-${index}`}>
                      <span className="resource-type">{item.type}</span>
                      <p>{item.content}</p>
                    </article>
                  ))}
                </div>
              </section>
            ) : null}
          </div>

          {reviewPanelOpen && reviewResult ? (
            <aside className="review-panel card" id="review-output" aria-label="Pedagogical evaluation">
              <div className="review-panel-header">
                <h2>Evaluation</h2>
                <button type="button" className="ghost panel-close" onClick={() => setReviewPanelOpen(false)}>
                  Close
                </button>
              </div>
              <ScorecardPanel
                scorecard={reviewResult.pedagogical_scorecard}
                suggestions={reviewResult.suggestions}
                suggestionsSource={reviewResult.suggestions_source}
                previousScorecard={previousScorecard}
                llmScorecard={reviewResult.llm_scorecard}
                llmReasons={reviewResult.llm_reasons}
                llmJudgeAvailable={reviewResult.llm_judge_available}
              />
            </aside>
          ) : null}
        </section>
      ) : null}
    </main>
  );
}
