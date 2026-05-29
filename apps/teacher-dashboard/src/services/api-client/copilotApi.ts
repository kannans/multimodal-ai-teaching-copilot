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
