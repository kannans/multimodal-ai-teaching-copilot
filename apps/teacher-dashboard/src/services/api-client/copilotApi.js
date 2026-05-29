const baseUrl = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080';
export async function generateLessonPlan(payload) {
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
