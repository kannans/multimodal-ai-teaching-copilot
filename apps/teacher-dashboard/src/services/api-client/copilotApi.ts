export interface LessonRequest {
  subject: string;
  grade_level: string;
  topic: string;
  duration_minutes: number;
  learning_objectives: string[];
  language?: string;
}

export interface GenerateResponse {
  lesson_plan: {
    title: string;
    sections: Array<{ heading: string; content: string }>;
  };
  pedagogical_scorecard: Record<string, number>;
  suggestions: string[];
  citations: Array<{ id: string; source: string }>;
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
}

export interface ConversationHistoryResponse {
  history: Array<{ refinement_input: string; created_at: string }>;
}

export interface VoiceTranscriptionResponse {
  session_id: string;
  language: string;
  normalized_text: string;
}

const baseUrl = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080';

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
