import cors from 'cors';
import dotenv from 'dotenv';
import express, { Request, Response } from 'express';
import path from 'path';
import { pathToFileURL } from 'url';

import {
  CorpusValidationError,
  deleteCorpusDocument,
  listCorpusStatus,
  readCorpusDocument,
  reindexCorpus,
  resolveCorpusDocumentFile,
  saveCorpusDocument
} from './corpus.js';
import { buildSystemHealth } from './health.js';
import {
  appendSusResponse,
  buildReportsHistory,
  buildReportsSummary,
  SusValidationError,
  validateSusSubmission
} from './reports.js';

dotenv.config({ path: '../../.env' });

interface GatewayConfig {
  orchestratorUrl: string;
  reviewEngineUrl: string;
  voiceRuntimeUrl: string;
  gatewayUrl?: string;
  benchmarkResultsDir?: string;
  repoRoot?: string;
  curatedDir?: string;
  indexPath?: string;
}

export function createApp(config?: Partial<GatewayConfig>) {
  const app = express();
  app.use(cors());
  // 25mb allows base64-encoded voice recordings of a few minutes
  app.use(express.json({ limit: '25mb' }));

  const orchestratorUrl = config?.orchestratorUrl || process.env.ORCHESTRATOR_URL || 'http://localhost:8001';
  const reviewEngineUrl = config?.reviewEngineUrl || process.env.REVIEW_ENGINE_URL || 'http://localhost:8002';
  const voiceRuntimeUrl = config?.voiceRuntimeUrl || process.env.VOICE_RUNTIME_URL || 'http://localhost:8003';
  const gatewayUrl =
    config?.gatewayUrl ||
    process.env.API_GATEWAY_URL ||
    `http://127.0.0.1:${process.env.API_GATEWAY_PORT || 8000}`;
  const benchmarkResultsDir = config?.benchmarkResultsDir || process.env.BENCHMARK_RESULTS_DIR;
  const repoRoot = config?.repoRoot;
  const curatedDir = config?.curatedDir;
  const indexPath = config?.indexPath;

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
      res.json(generated);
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
      res.json(refined);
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

  app.get('/v1/reports/summary', (_req: Request, res: Response) => {
    try {
      res.json(buildReportsSummary(benchmarkResultsDir));
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error';
      res.status(500).json({ error: 'Failed to load reports summary', details: message });
    }
  });

  app.get('/v1/reports/history', (_req: Request, res: Response) => {
    try {
      res.json(buildReportsHistory(benchmarkResultsDir));
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error';
      res.status(500).json({ error: 'Failed to load reports history', details: message });
    }
  });

  app.post('/v1/reports/sus-responses', (req: Request, res: Response) => {
    try {
      const submission = validateSusSubmission(req.body);
      const sus = appendSusResponse(benchmarkResultsDir, submission);
      res.status(201).json({ ok: true, sus });
    } catch (error) {
      if (error instanceof SusValidationError) {
        return res.status(400).json({ error: 'Invalid SUS submission', details: error.message });
      }
      const message = error instanceof Error ? error.message : 'Unknown error';
      res.status(500).json({ error: 'Failed to record SUS response', details: message });
    }
  });

  app.get('/v1/system/health', async (_req: Request, res: Response) => {
    try {
      const summary = await buildSystemHealth({
        gatewayUrl,
        orchestratorUrl,
        reviewEngineUrl,
        voiceRuntimeUrl
      });
      res.json(summary);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error';
      res.status(500).json({ error: 'Failed to load system health', details: message });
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

  app.get('/v1/admin/corpus', (_req: Request, res: Response) => {
    try {
      res.json(listCorpusStatus({ repoRoot, curatedDir, indexPath }));
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error';
      res.status(500).json({ error: 'Failed to list corpus', details: message });
    }
  });

  app.post('/v1/admin/corpus/documents', (req: Request, res: Response) => {
    try {
      const filename = typeof req.body?.filename === 'string' ? req.body.filename : '';
      const content = typeof req.body?.content === 'string' ? req.body.content : '';
      const encoding =
        req.body?.encoding === 'base64' || filename.toLowerCase().endsWith('.pdf')
          ? 'base64'
          : 'utf8';
      const saved = saveCorpusDocument(filename, content, { repoRoot, curatedDir, encoding });
      res.status(201).json({
        ok: true,
        file: saved,
        status: listCorpusStatus({ repoRoot, curatedDir, indexPath })
      });
    } catch (error) {
      if (error instanceof CorpusValidationError) {
        return res.status(400).json({ error: 'Invalid corpus document', details: error.message });
      }
      const message = error instanceof Error ? error.message : 'Unknown error';
      res.status(500).json({ error: 'Failed to save corpus document', details: message });
    }
  });

  app.get('/v1/admin/corpus/documents/:filename/raw', (req: Request, res: Response) => {
    try {
      const file = resolveCorpusDocumentFile(req.params.filename, { repoRoot, curatedDir });
      res.setHeader('Content-Type', file.contentType);
      res.setHeader('Content-Disposition', `inline; filename="${file.name}"`);
      res.setHeader('Cache-Control', 'private, max-age=30');
      res.sendFile(file.absolutePath);
    } catch (error) {
      if (error instanceof CorpusValidationError) {
        return res.status(400).json({ error: 'Invalid corpus file', details: error.message });
      }
      const message = error instanceof Error ? error.message : 'Unknown error';
      res.status(500).json({ error: 'Failed to open corpus document', details: message });
    }
  });

  app.get('/v1/admin/corpus/documents/:filename', (req: Request, res: Response) => {
    try {
      res.json(readCorpusDocument(req.params.filename, { repoRoot, curatedDir }));
    } catch (error) {
      if (error instanceof CorpusValidationError) {
        return res.status(400).json({ error: 'Invalid corpus preview', details: error.message });
      }
      const message = error instanceof Error ? error.message : 'Unknown error';
      res.status(500).json({ error: 'Failed to preview corpus document', details: message });
    }
  });

  app.delete('/v1/admin/corpus/documents/:filename', (req: Request, res: Response) => {
    try {
      deleteCorpusDocument(req.params.filename, { repoRoot, curatedDir });
      res.json({
        ok: true,
        status: listCorpusStatus({ repoRoot, curatedDir, indexPath })
      });
    } catch (error) {
      if (error instanceof CorpusValidationError) {
        return res.status(400).json({ error: 'Invalid corpus delete', details: error.message });
      }
      const message = error instanceof Error ? error.message : 'Unknown error';
      res.status(500).json({ error: 'Failed to delete corpus document', details: message });
    }
  });

  app.post('/v1/admin/corpus/reindex', async (_req: Request, res: Response) => {
    try {
      const result = await reindexCorpus({ repoRoot, curatedDir, indexPath });
      res.json({
        ...result,
        status: listCorpusStatus({ repoRoot, curatedDir, indexPath })
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error';
      res.status(500).json({ error: 'Corpus reindex failed', details: message });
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

const entry = process.argv[1] ? pathToFileURL(path.resolve(process.argv[1])).href : '';
if (entry && import.meta.url === entry) {
  startServer();
}
