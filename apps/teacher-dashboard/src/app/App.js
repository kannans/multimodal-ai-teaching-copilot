import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useState } from 'react';
import { generateLessonPlan } from '../services/api-client/copilotApi';
import '../styles/app.css';
const defaultRequest = {
    subject: 'Mathematics',
    grade_level: '6',
    topic: 'Fractions',
    duration_minutes: 45,
    learning_objectives: ['Understand fractions', 'Solve simple fraction problems'],
    language: 'en'
};
export default function App() {
    const [request, setRequest] = useState(defaultRequest);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);
    const [result, setResult] = useState(null);
    async function onSubmit(event) {
        event.preventDefault();
        setLoading(true);
        setError(null);
        try {
            const response = await generateLessonPlan(request);
            setResult(response);
        }
        catch (err) {
            setError(err instanceof Error ? err.message : 'Unknown error');
        }
        finally {
            setLoading(false);
        }
    }
    return (_jsxs("main", { className: "app", children: [_jsx("h1", { children: "Multimodal AI Teaching Copilot" }), _jsx("p", { children: "Standalone dissertation prototype with lesson generation and pedagogical review." }), _jsxs("form", { className: "card", onSubmit: onSubmit, children: [_jsxs("div", { className: "grid", children: [_jsxs("label", { children: ["Subject", _jsx("input", { value: request.subject, onChange: (e) => setRequest({ ...request, subject: e.target.value }) })] }), _jsxs("label", { children: ["Grade", _jsx("input", { value: request.grade_level, onChange: (e) => setRequest({ ...request, grade_level: e.target.value }) })] }), _jsxs("label", { children: ["Topic", _jsx("input", { value: request.topic, onChange: (e) => setRequest({ ...request, topic: e.target.value }) })] }), _jsxs("label", { children: ["Duration (minutes)", _jsx("input", { type: "number", value: request.duration_minutes, onChange: (e) => setRequest({ ...request, duration_minutes: Number(e.target.value) }) })] })] }), _jsxs("label", { children: ["Learning objectives (comma separated)", _jsx("textarea", { rows: 3, value: request.learning_objectives.join(', '), onChange: (e) => setRequest({
                                    ...request,
                                    learning_objectives: e.target.value
                                        .split(',')
                                        .map((item) => item.trim())
                                        .filter(Boolean)
                                }) })] }), _jsx("button", { disabled: loading, type: "submit", children: loading ? 'Generating...' : 'Generate Lesson Plan' }), error ? _jsx("p", { children: error }) : null] }), result ? (_jsxs("section", { className: "card", children: [_jsx("h2", { children: result.lesson_plan.title }), result.lesson_plan.sections.map((section) => (_jsxs("article", { children: [_jsx("h3", { children: section.heading }), _jsx("p", { children: section.content })] }, section.heading))), _jsx("h3", { children: "Pedagogical Scorecard" }), _jsx("div", { className: "grid", children: Object.entries(result.pedagogical_scorecard).map(([dimension, score]) => (_jsxs("div", { className: "score", children: [_jsx("strong", { children: dimension }), _jsxs("div", { children: [score, "/10"] })] }, dimension))) }), _jsx("h3", { children: "Suggestions" }), _jsx("ul", { children: result.suggestions.map((item) => (_jsx("li", { children: item }, item))) })] })) : null] }));
}
