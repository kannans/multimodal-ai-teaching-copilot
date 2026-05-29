import cors from 'cors';
import dotenv from 'dotenv';
import express, { Request, Response } from 'express';

dotenv.config({ path: '../../.env' });

const app = express();
app.use(cors());
app.use(express.json());

const orchestratorUrl = process.env.ORCHESTRATOR_URL || 'http://localhost:8001';
const reviewEngineUrl = process.env.REVIEW_ENGINE_URL || 'http://localhost:8002';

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
      suggestions: review.suggestions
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
    res.json(refined);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    res.status(500).json({ error: 'Gateway error', details: message });
  }
});

const port = Number(process.env.API_GATEWAY_PORT || 8080);
app.listen(port, () => {
  console.log(`api-gateway listening on ${port}`);
});
