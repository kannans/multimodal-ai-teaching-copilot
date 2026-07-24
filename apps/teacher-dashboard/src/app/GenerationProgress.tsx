import { useEffect, useState } from 'react';

const STEPS = [
  { key: 'preprocess', label: 'Understanding your request' },
  { key: 'retrieve', label: 'Retrieving curriculum sources' },
  { key: 'generate', label: 'Generating lesson plan with LLM' }
] as const;

export type GenerationStage = (typeof STEPS)[number]['key'];

interface GenerationProgressProps {
  stage: GenerationStage;
  title?: string;
  subtitle?: string;
}

export default function GenerationProgress({
  stage,
  title = 'Generating your lesson plan…',
  subtitle = 'Grounding content in your subject, grade level, and reference materials.'
}: GenerationProgressProps) {
  const [elapsed, setElapsed] = useState(0);
  const stageIndex = STEPS.findIndex((step) => step.key === stage);
  const progress = Math.max(12, ((stageIndex + 1) / STEPS.length) * 100);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setElapsed((value) => value + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  return (
    <section className="generating-view card" aria-live="polite">
      <div className="spinner" aria-hidden="true" />
      <h2>{title}</h2>
      <p>{subtitle}</p>

      <div className="progress-track" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress}>
        <div className="progress-fill" style={{ width: `${progress}%` }} />
      </div>

      <ol className="generation-steps">
        {STEPS.map((step, index) => {
          const status = index < stageIndex ? 'done' : index === stageIndex ? 'active' : 'pending';
          return (
            <li key={step.key} className={`generation-step generation-step-${status}`}>
              <span className="generation-step-marker" aria-hidden="true">
                {status === 'done' ? '✓' : index + 1}
              </span>
              <span>{step.label}</span>
            </li>
          );
        })}
      </ol>

      <p className="generation-elapsed">
        {elapsed}s elapsed
        {stage === 'generate' ? ' · Local LLM inference with Ollama typically takes 10–20s' : ''}
      </p>
    </section>
  );
}

interface CompareGenerationProgressProps {
  title?: string;
}

export function CompareGenerationProgress({
  title = 'Running Copilot vs naive LLM comparison…'
}: CompareGenerationProgressProps) {
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setElapsed((value) => value + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  return (
    <section className="generating-view card compare-loading" aria-live="polite">
      <div className="spinner" aria-hidden="true" />
      <h2>{title}</h2>
      <p>Generating grounded Copilot plan and naive-LLM baseline in parallel.</p>
      <div className="progress-track progress-track-indeterminate" role="progressbar" aria-busy="true">
        <div className="progress-fill progress-fill-indeterminate" />
      </div>
      <p className="generation-elapsed">{elapsed}s elapsed · two LLM calls in parallel</p>
    </section>
  );
}
