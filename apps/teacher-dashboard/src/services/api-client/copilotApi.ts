export interface LessonRequest {
  subject: string;
  grade_level: string;
  topic: string;
  duration_minutes: number;
  learning_objectives: string[];
  language?: string;
  reference_material_text?: string;
  skip_retrieval?: boolean;
  /** Preset: standard | five_e | gradual_release | short_review | custom */
  template_id?: string;
  /** Pasted school outline when template_id is custom (## headings or one per line) */
  custom_template_text?: string;
}

export interface LessonPlan {
  title: string;
  sections: Array<{ heading: string; content: string }>;
}

export interface ReviewResponse {
  lesson_plan: LessonPlan;
  pedagogical_scorecard: Record<string, number>;
  suggestions: string[];
  suggestions_source?: string;
  llm_scorecard?: Record<string, number> | null;
  llm_reasons?: Record<string, string> | null;
  llm_judge_available?: boolean;
}

export interface GenerateResponse {
  lesson_plan: {
    title: string;
    sections: Array<{ heading: string; content: string }>;
  };
  pedagogical_scorecard: Record<string, number>;
  suggestions: string[];
  suggestions_source?: string;
  citations: Array<{ id: string; source: string }>;
  llm_scorecard?: Record<string, number> | null;
  llm_reasons?: Record<string, string> | null;
  llm_judge_available?: boolean;
}

export interface RefineResponse {
  lesson_plan: {
    title: string;
    sections: Array<{ heading: string; content: string }>;
  };
  notes: string[];
  conversation_id: string;
  refinement_count: number;
  pedagogical_scorecard: Record<string, number>;
  suggestions: string[];
  suggestions_source?: string;
  llm_scorecard?: Record<string, number> | null;
  llm_reasons?: Record<string, string> | null;
  llm_judge_available?: boolean;
}

export interface ConversationHistoryResponse {
  history: Array<{ refinement_input: string; created_at: string }>;
}

export interface VoiceTranscriptionResponse {
  session_id: string;
  language: string;
  normalized_text: string;
}

export interface AudioTranscriptionResponse {
  session_id: string;
  language: string;
  language_probability: number;
  normalized_text: string;
  duration_seconds: number;
  model: string;
}

export interface WorkflowPreprocessResponse {
  intent: string;
  context: string;
  constraints: string[];
}

export interface ResourceGenerationResponse {
  resources: Array<{ type: string; content: string }>;
}

export interface LatencyStats {
  samples?: number;
  p50?: number;
  p95?: number;
  mean?: number;
}

export interface BenchmarkRun {
  timestamp?: string;
  git_sha?: string;
  label?: string;
  mode?: string;
  latency?: {
    generate_ms?: LatencyStats;
    refine_ms?: LatencyStats;
  };
  generation?: {
    summary?: {
      bleu_mean?: number;
      rouge_l_mean?: number;
      relevance_mean?: number;
    };
  };
  rubric?: {
    summary?: {
      average_score_mean?: number;
    };
  };
}

export interface ReportsSummary {
  generated_at: string;
  artifacts_dir: string;
  sources: Record<string, string | null>;
  baseline: BenchmarkRun | null;
  ollama_full: BenchmarkRun | null;
  ollama_naive: BenchmarkRun | null;
  retrieval: {
    summary?: Record<string, Record<string, number>>;
    records?: number;
    queries?: number;
  } | null;
  judge_agreement: {
    plans_scored?: number;
    overall_mean_abs_diff?: number;
    overall_mean_abs_diff_std?: number;
    per_dimension?: Record<
      string,
      { heuristic_mean: number; llm_mean: number; pearson_r: number; mean_abs_diff: number }
    >;
  } | null;
  stt_wer: {
    model?: string;
    mean_wer?: number;
    samples?: number;
  } | null;
  vector_scale: {
    results?: Array<{
      corpus_size: number;
      linear_scan: { p50_ms: number };
      chroma: { p50_ms: number };
    }>;
  } | null;
  sus: { score: number; participants: number } | null;
  rubric_dimensions: {
    baseline: Record<string, number> | null;
    ollama_full: Record<string, number> | null;
    ollama_naive: Record<string, number> | null;
  };
  naive_comparison: {
    full_file: string;
    naive_file: string;
    rows: Array<{
      metric: string;
      full: number;
      naive: number;
      delta: number;
      unit?: string;
    }>;
    citations_full: number;
    citations_naive: number;
  } | null;
  evidence_files: Array<{ name: string; kind: string; updated_at: string }>;
}

export interface ReportsHistory {
  generated_at: string;
  runs: Array<{
    file: string;
    label: string;
    timestamp: string;
    generate_p50_ms?: number;
    bleu_mean?: number;
    rubric_avg_mean?: number;
  }>;
}

export interface ServiceHealth {
  name: string;
  url: string;
  status: 'up' | 'down';
  latency_ms: number | null;
  detail?: string;
}

export interface SystemHealthSummary {
  generated_at: string;
  overall: 'healthy' | 'degraded' | 'down';
  services: ServiceHealth[];
}

const baseUrl = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000';

export async function reviewLessonPlan(payload: {
  lesson_plan: LessonPlan;
  include_llm_judge?: boolean;
}): Promise<ReviewResponse> {
  const response = await fetch(`${baseUrl}/v1/lesson-plans/review`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Review failed: ${text}`);
  }

  return response.json();
}

export async function generateLessonPlan(payload: LessonRequest): Promise<GenerateResponse> {
  const response = await fetch(`${baseUrl}/v1/lesson-plans/generate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Generate failed: ${text}`);
  }

  return response.json();
}

export async function refineLessonPlan(payload: {
  lesson_plan: GenerateResponse['lesson_plan'];
  refinement_input: string;
  conversation_id?: string;
}): Promise<RefineResponse> {
  const response = await fetch(`${baseUrl}/v1/lesson-plans/refine`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Refine failed: ${text}`);
  }

  return response.json();
}

export async function fetchConversationHistory(conversationId: string): Promise<ConversationHistoryResponse> {
  const response = await fetch(`${baseUrl}/v1/conversations/${conversationId}`);
  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Conversation history failed: ${text}`);
  }
  return response.json();
}

export async function transcribeVoice(payload: {
  session_id: string;
  language: string;
  transcript: string;
}): Promise<VoiceTranscriptionResponse> {
  const response = await fetch(`${baseUrl}/v1/voice/transcribe`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Voice transcription failed: ${text}`);
  }

  return response.json();
}

export async function transcribeAudio(payload: {
  session_id: string;
  language?: string;
  audio_base64: string;
  mime_type: string;
}): Promise<AudioTranscriptionResponse> {
  const response = await fetch(`${baseUrl}/v1/voice/transcribe-audio`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Audio transcription failed: ${text}`);
  }

  return response.json();
}

export async function preprocessWorkflow(payload: {
  input_mode: 'text' | 'voice' | 'document';
  text_input?: string;
  voice_transcript?: string;
  reference_material_text?: string;
  constraints?: string[];
}): Promise<WorkflowPreprocessResponse> {
  const response = await fetch(`${baseUrl}/v1/workflow/preprocess`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Workflow preprocess failed: ${text}`);
  }

  return response.json();
}

export async function generateTeachingResources(payload: {
  lesson_plan: GenerateResponse['lesson_plan'];
  resource_types?: string[];
}): Promise<ResourceGenerationResponse> {
  const response = await fetch(`${baseUrl}/v1/teaching-resources/generate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Teaching resource generation failed: ${text}`);
  }

  return response.json();
}

export async function fetchReportsSummary(): Promise<ReportsSummary> {
  const response = await fetch(`${baseUrl}/v1/reports/summary`);
  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Reports summary failed: ${text}`);
  }
  return response.json();
}

export async function fetchReportsHistory(): Promise<ReportsHistory> {
  const response = await fetch(`${baseUrl}/v1/reports/history`);
  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Reports history failed: ${text}`);
  }
  return response.json();
}

export interface SusSubmissionPayload {
  participant_id: string;
  role?: string;
  responses: number[];
}

export interface SusSubmissionResult {
  ok: boolean;
  sus: { score: number; participants: number };
}

export async function submitSusResponse(payload: SusSubmissionPayload): Promise<SusSubmissionResult> {
  const response = await fetch(`${baseUrl}/v1/reports/sus-responses`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`SUS submission failed: ${text}`);
  }

  return response.json();
}

export async function fetchSystemHealth(): Promise<SystemHealthSummary> {
  const response = await fetch(`${baseUrl}/v1/system/health`);
  if (!response.ok) {
    const text = await response.text();
    throw new Error(`System health failed: ${text}`);
  }
  return response.json();
}

