export interface LessonRequest {
  subject: string;
  grade_level: string;
  topic: string;
  duration_minutes: number;
  learning_objectives: string[];
  language?: string;
  reference_material_text?: string;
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
