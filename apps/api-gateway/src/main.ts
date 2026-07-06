import cors from 'cors';
import dotenv from 'dotenv';
import express, { Request, Response } from 'express';

dotenv.config({ path: '../../.env' });

interface GatewayConfig {
  orchestratorUrl: string;
  reviewEngineUrl: string;
  voiceRuntimeUrl: string;
}

export function createApp(config?: Partial<GatewayConfig>) {
  const app = express();
  app.use(cors());
  // 25mb allows base64-encoded voice recordings of a few minutes
  app.use(express.json({ limit: '25mb' }));

  const orchestratorUrl = config?.orchestratorUrl || process.env.ORCHESTRATOR_URL || 'http://localhost:8001';
  const reviewEngineUrl = config?.reviewEngineUrl || process.env.REVIEW_ENGINE_URL || 'http://localhost:8002';
  const voiceRuntimeUrl = config?.voiceRuntimeUrl || process.env.VOICE_RUNTIME_URL || 'http://localhost:8003';

  app.get('/health', (_req: Request, res: Response) => {
    res.json({ ok: true, service: 'api-gateway' });
  });

  app.post('/v1/lesson-plans/generate', async (req: Request, res: Response) => {
    try {
      const generateRes = await fetch(`${orchestratorUrl}/v1/generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(req.body)
      });

      if (!generateRes.ok) {
        const text = await generateRes.text();
        return res.status(502).json({ error: 'Generation failed', details: text });
      }

      const generated = await generateRes.json();

      const reviewRes = await fetch(`${reviewEngineUrl}/v1/review`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ lesson_plan: generated.lesson_plan })
      });

      if (!reviewRes.ok) {
        const text = await reviewRes.text();
        return res.status(502).json({ error: 'Review failed', details: text });
      }

      const review = await reviewRes.json();

      res.json({
        lesson_plan: generated.lesson_plan,
        citations: generated.citations,
        pedagogical_scorecard: review.pedagogical_scorecard,
        suggestions: review.suggestions,
        suggestions_source: review.suggestions_source,
        llm_scorecard: review.llm_scorecard,
        llm_reasons: review.llm_reasons,
        llm_judge_available: review.llm_judge_available
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error';
      res.status(500).json({ error: 'Gateway error', details: message });
    }
  });

  app.post('/v1/workflow/preprocess', async (req: Request, res: Response) => {
    try {
      const preprocessRes = await fetch(`${orchestratorUrl}/v1/preprocess`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(req.body)
      });

      if (!preprocessRes.ok) {
        const text = await preprocessRes.text();
        return res.status(502).json({ error: 'Preprocess failed', details: text });
      }

      const payload = await preprocessRes.json();
      res.json(payload);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error';
      res.status(500).json({ error: 'Gateway error', details: message });
    }
  });

  app.post('/v1/lesson-plans/review', async (req: Request, res: Response) => {
    try {
      const reviewRes = await fetch(`${reviewEngineUrl}/v1/review`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(req.body)
      });

      if (!reviewRes.ok) {
        const text = await reviewRes.text();
        return res.status(502).json({ error: 'Review failed', details: text });
      }

      const review = await reviewRes.json();
      res.json({
        lesson_plan: req.body.lesson_plan,
        pedagogical_scorecard: review.pedagogical_scorecard,
        suggestions: review.suggestions,
        suggestions_source: review.suggestions_source,
        llm_scorecard: review.llm_scorecard,
        llm_reasons: review.llm_reasons,
        llm_judge_available: review.llm_judge_available
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error';
      res.status(500).json({ error: 'Gateway error', details: message });
    }
  });

  app.post('/v1/lesson-plans/refine', async (req: Request, res: Response) => {
    try {
      const refineRes = await fetch(`${orchestratorUrl}/v1/refine`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(req.body)
      });

      if (!refineRes.ok) {
        const text = await refineRes.text();
        return res.status(502).json({ error: 'Refine failed', details: text });
      }

      const refined = await refineRes.json();

      const reviewRes = await fetch(`${reviewEngineUrl}/v1/review`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ lesson_plan: refined.lesson_plan })
      });

      if (!reviewRes.ok) {
        const text = await reviewRes.text();
        return res.status(502).json({ error: 'Review failed after refine', details: text });
      }

      const review = await reviewRes.json();
      res.json({
        lesson_plan: refined.lesson_plan,
        notes: refined.notes,
        conversation_id: refined.conversation_id,
        refinement_count: refined.refinement_count,
        pedagogical_scorecard: review.pedagogical_scorecard,
        suggestions: review.suggestions,
        suggestions_source: review.suggestions_source,
        llm_scorecard: review.llm_scorecard,
        llm_reasons: review.llm_reasons,
        llm_judge_available: review.llm_judge_available
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error';
      res.status(500).json({ error: 'Gateway error', details: message });
    }
  });

  app.get('/v1/conversations/:conversationId', async (req: Request, res: Response) => {
    try {
      const response = await fetch(`${orchestratorUrl}/v1/conversations/${req.params.conversationId}`);

      if (!response.ok) {
        const text = await response.text();
        return res.status(502).json({ error: 'Conversation history failed', details: text });
      }

      const payload = await response.json();
      res.json(payload);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error';
      res.status(500).json({ error: 'Gateway error', details: message });
    }
  });

  app.post('/v1/voice/transcribe', async (req: Request, res: Response) => {
    try {
      const sttRes = await fetch(`${voiceRuntimeUrl}/v1/stt`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(req.body)
      });

      if (!sttRes.ok) {
        const text = await sttRes.text();
        return res.status(502).json({ error: 'Voice transcription failed', details: text });
      }

      const payload = await sttRes.json();
      res.json(payload);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error';
      res.status(500).json({ error: 'Gateway error', details: message });
    }
  });

  app.post('/v1/voice/transcribe-audio', async (req: Request, res: Response) => {
    try {
      const sttRes = await fetch(`${voiceRuntimeUrl}/v1/stt-audio`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(req.body)
      });

      if (!sttRes.ok) {
        const text = await sttRes.text();
        return res.status(502).json({ error: 'Audio transcription failed', details: text });
      }

      const payload = await sttRes.json();
      res.json(payload);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error';
      res.status(500).json({ error: 'Gateway error', details: message });
    }
  });

  app.post('/v1/teaching-resources/generate', async (req: Request, res: Response) => {
    try {
      const resourcesRes = await fetch(`${orchestratorUrl}/v1/generate-resources`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(req.body)
      });

      if (!resourcesRes.ok) {
        const text = await resourcesRes.text();
        return res.status(502).json({ error: 'Resource generation failed', details: text });
      }

      const payload = await resourcesRes.json();
      res.json(payload);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error';
      res.status(500).json({ error: 'Gateway error', details: message });
    }
  });

  return app;
}

export function startServer() {
  const app = createApp();
  const port = Number(process.env.API_GATEWAY_PORT || 8000);
  app.listen(port, () => {
    console.log(`api-gateway listening on ${port}`);
  });
}

if (import.meta.url === `file://${process.argv[1]}`) {
  startServer();
}
