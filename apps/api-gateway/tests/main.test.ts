import fs from 'fs';
import os from 'os';
import path from 'path';

import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { createApp } from '../src/main';

function jsonResponse(payload: unknown, status = 200): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { 'Content-Type': 'application/json' }
  });
}

describe('api-gateway routes', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('returns health status', async () => {
    const app = createApp();
    const response = await request(app).get('/health');

    expect(response.status).toBe(200);
    expect(response.body.ok).toBe(true);
    expect(response.body.service).toBe('api-gateway');
  });

  it('generates lesson plan from orchestrator', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        jsonResponse({
          lesson_plan: { title: 'Fractions', sections: [{ heading: 'Warm-up', content: 'Start recap' }] },
          citations: [{ id: 'CURR-1', source: 'sample.md' }]
        })
      );

    vi.stubGlobal('fetch', fetchMock);

    const app = createApp({
      orchestratorUrl: 'http://orchestrator.local',
      reviewEngineUrl: 'http://review.local',
      voiceRuntimeUrl: 'http://voice.local'
    });

    const response = await request(app).post('/v1/lesson-plans/generate').send({
      subject: 'Math',
      grade_level: '6',
      topic: 'Fractions',
      duration_minutes: 45,
      learning_objectives: ['Understand fractions']
    });

    expect(response.status).toBe(200);
    expect(response.body.lesson_plan.title).toBe('Fractions');
    expect(response.body.citations).toHaveLength(1);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('returns 502 when generation upstream fails', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(jsonResponse({ error: 'bad request' }, 400)));

    const app = createApp();
    const response = await request(app).post('/v1/lesson-plans/generate').send({});

    expect(response.status).toBe(502);
    expect(response.body.error).toBe('Generation failed');
  });

  it('refines lesson and includes conversation metadata', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(
      jsonResponse({
        lesson_plan: { title: 'Fractions', sections: [{ heading: 'Refinement Update', content: 'Teacher requested update' }] },
        notes: ['Refinement appended'],
        conversation_id: 'conv-1',
        refinement_count: 2
      })
    );

    vi.stubGlobal('fetch', fetchMock);

    const app = createApp();
    const response = await request(app).post('/v1/lesson-plans/refine').send({
      lesson_plan: { title: 'Fractions', sections: [] },
      refinement_input: 'Add collaborative activity',
      conversation_id: 'conv-1'
    });

    expect(response.status).toBe(200);
    expect(response.body.conversation_id).toBe('conv-1');
    expect(response.body.refinement_count).toBe(2);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('proxies conversation history', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValueOnce(
        jsonResponse({
          history: [{ refinement_input: 'Add recap', created_at: '2026-05-29 10:00:00' }]
        })
      )
    );

    const app = createApp();
    const response = await request(app).get('/v1/conversations/conv-1');

    expect(response.status).toBe(200);
    expect(response.body.history).toHaveLength(1);
  });

  it('proxies voice transcription', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValueOnce(
        jsonResponse({
          session_id: 'session-1',
          language: 'en',
          normalized_text: 'Please include recap'
        })
      )
    );

    const app = createApp();
    const response = await request(app).post('/v1/voice/transcribe').send({
      session_id: 'session-1',
      language: 'en',
      transcript: 'Please include recap'
    });

    expect(response.status).toBe(200);
    expect(response.body.normalized_text).toBe('Please include recap');
  });

  it('proxies audio transcription', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValueOnce(
        jsonResponse({
          session_id: 'session-1',
          language: 'en',
          language_probability: 0.98,
          normalized_text: 'Add a collaborative activity',
          duration_seconds: 3.2,
          model: 'base'
        })
      )
    );

    const app = createApp();
    const response = await request(app).post('/v1/voice/transcribe-audio').send({
      session_id: 'session-1',
      audio_base64: 'aGVsbG8=',
      mime_type: 'audio/webm'
    });

    expect(response.status).toBe(200);
    expect(response.body.normalized_text).toBe('Add a collaborative activity');
    expect(response.body.language).toBe('en');
  });

  it('returns 502 when audio transcription upstream fails', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValueOnce(jsonResponse({ detail: 'faster-whisper is not installed' }, 503))
    );

    const app = createApp();
    const response = await request(app).post('/v1/voice/transcribe-audio').send({
      session_id: 'session-1',
      audio_base64: 'aGVsbG8=',
      mime_type: 'audio/webm'
    });

    expect(response.status).toBe(502);
    expect(response.body.error).toBe('Audio transcription failed');
  });

  it('proxies workflow preprocess', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValueOnce(
        jsonResponse({
          intent: 'Generate lesson from text',
          context: 'Math Fractions',
          constraints: ['Duration 45 minutes']
        })
      )
    );

    const app = createApp();
    const response = await request(app).post('/v1/workflow/preprocess').send({
      input_mode: 'text',
      text_input: 'Math Fractions Grade 6'
    });

    expect(response.status).toBe(200);
    expect(response.body.intent).toContain('Generate');
  });

  it('reviews an existing lesson plan', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValueOnce(
        jsonResponse({
          pedagogical_scorecard: { objective_clarity: 7, sequencing: 8 },
          suggestions: ['Add one formative checkpoint.']
        })
      )
    );

    const app = createApp();
    const response = await request(app).post('/v1/lesson-plans/review').send({
      lesson_plan: {
        title: 'Teacher Draft',
        sections: [{ heading: 'Objectives', content: 'Students will analyze fractions.' }]
      }
    });

    expect(response.status).toBe(200);
    expect(response.body.lesson_plan.title).toBe('Teacher Draft');
    expect(response.body.pedagogical_scorecard.objective_clarity).toBe(7);
  });

  it('proxies teaching resource generation', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValueOnce(
        jsonResponse({
          resources: [
            { type: 'quiz', content: 'Quiz content' },
            { type: 'activity', content: 'Activity content' }
          ]
        })
      )
    );

    const app = createApp();
    const response = await request(app).post('/v1/teaching-resources/generate').send({
      lesson_plan: { title: 'Fractions', sections: [] },
      resource_types: ['quiz', 'activity']
    });

    expect(response.status).toBe(200);
    expect(response.body.resources).toHaveLength(2);
  });

  it('returns reports summary from benchmark artifacts', async () => {
    const app = createApp();
    const response = await request(app).get('/v1/reports/summary');

    expect(response.status).toBe(200);
    expect(response.body.generated_at).toBeTruthy();
    expect(response.body.sources).toBeTruthy();
    expect(Array.isArray(response.body.evidence_files)).toBe(true);
  });

  it('returns reports history from benchmark artifacts', async () => {
    const app = createApp();
    const response = await request(app).get('/v1/reports/history');

    expect(response.status).toBe(200);
    expect(Array.isArray(response.body.runs)).toBe(true);
    if (response.body.runs.length > 0) {
      expect(response.body.runs[0].file).toBeTruthy();
      expect(response.body.runs[0].label).toBeTruthy();
    }
  });

  it('returns system health summary', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse({ ok: true, service: 'api-gateway' }))
      .mockResolvedValueOnce(jsonResponse({ ok: true }))
      .mockResolvedValueOnce(jsonResponse({ ok: true }))
      .mockResolvedValueOnce(jsonResponse({ ok: true }));

    vi.stubGlobal('fetch', fetchMock);

    const app = createApp({
      gatewayUrl: 'http://gateway.local',
      orchestratorUrl: 'http://orchestrator.local',
      reviewEngineUrl: 'http://review.local',
      voiceRuntimeUrl: 'http://voice.local'
    });

    const response = await request(app).get('/v1/system/health');

    expect(response.status).toBe(200);
    expect(response.body.overall).toBe('healthy');
    expect(response.body.services).toHaveLength(4);
    expect(fetchMock).toHaveBeenCalledTimes(4);
  });

  describe('POST /v1/reports/sus-responses', () => {
    let tempDir: string;

    beforeEach(() => {
      tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sus-test-'));
    });

    afterEach(() => {
      fs.rmSync(tempDir, { recursive: true, force: true });
    });

    it('appends a valid submission and returns the recalculated score', async () => {
      const app = createApp({ benchmarkResultsDir: tempDir });
      const response = await request(app)
        .post('/v1/reports/sus-responses')
        .send({
          participant_id: 'T-001',
          role: 'teacher',
          responses: [4, 2, 4, 2, 4, 2, 4, 2, 4, 2]
        });

      expect(response.status).toBe(201);
      expect(response.body.ok).toBe(true);
      expect(response.body.sus.participants).toBe(1);
      expect(response.body.sus.score).toBeGreaterThan(0);

      const csvPath = path.join(tempDir, 'sus-responses.csv');
      const contents = fs.readFileSync(csvPath, 'utf8');
      expect(contents).toContain('participant_id,role,q1,q2,q3,q4,q5,q6,q7,q8,q9,q10');
      expect(contents).toContain('T-001,teacher,4,2,4,2,4,2,4,2,4,2');
    });

    it('accumulates participants across multiple submissions', async () => {
      const app = createApp({ benchmarkResultsDir: tempDir });
      await request(app)
        .post('/v1/reports/sus-responses')
        .send({ participant_id: 'T-001', responses: [4, 2, 4, 2, 4, 2, 4, 2, 4, 2] });

      const response = await request(app)
        .post('/v1/reports/sus-responses')
        .send({ participant_id: 'T-002', responses: [5, 1, 5, 1, 5, 1, 5, 1, 5, 1] });

      expect(response.status).toBe(201);
      expect(response.body.sus.participants).toBe(2);
    });

    it('rejects a submission with a missing participant_id', async () => {
      const app = createApp({ benchmarkResultsDir: tempDir });
      const response = await request(app)
        .post('/v1/reports/sus-responses')
        .send({ responses: [4, 2, 4, 2, 4, 2, 4, 2, 4, 2] });

      expect(response.status).toBe(400);
      expect(response.body.error).toBe('Invalid SUS submission');
    });

    it('rejects a submission with out-of-range responses', async () => {
      const app = createApp({ benchmarkResultsDir: tempDir });
      const response = await request(app)
        .post('/v1/reports/sus-responses')
        .send({ participant_id: 'T-003', responses: [4, 2, 4, 2, 4, 2, 4, 2, 4, 9] });

      expect(response.status).toBe(400);
    });

    it('rejects a submission without exactly 10 responses', async () => {
      const app = createApp({ benchmarkResultsDir: tempDir });
      const response = await request(app)
        .post('/v1/reports/sus-responses')
        .send({ participant_id: 'T-004', responses: [4, 2, 4] });

      expect(response.status).toBe(400);
    });
  });

  describe('admin corpus routes', () => {
    let curatedDir: string;
    let indexPath: string;

    beforeEach(() => {
      const root = fs.mkdtempSync(path.join(os.tmpdir(), 'corpus-test-'));
      curatedDir = path.join(root, 'curated');
      indexPath = path.join(root, 'rag_index.json');
      fs.mkdirSync(curatedDir, { recursive: true });
    });

    afterEach(() => {
      fs.rmSync(path.dirname(curatedDir), { recursive: true, force: true });
    });

    it('lists an empty corpus folder', async () => {
      const app = createApp({ curatedDir, indexPath });
      const response = await request(app).get('/v1/admin/corpus');
      expect(response.status).toBe(200);
      expect(response.body.document_count).toBe(0);
      expect(response.body.files).toEqual([]);
    });

    it('uploads a markdown document and lists it', async () => {
      const app = createApp({ curatedDir, indexPath });
      const response = await request(app)
        .post('/v1/admin/corpus/documents')
        .send({
          filename: 'standards-grade5-geometry.md',
          content: '# Geometry\n\nStudents identify shapes.\n'
        });

      expect(response.status).toBe(201);
      expect(response.body.file.name).toBe('standards-grade5-geometry.md');
      expect(response.body.status.document_count).toBe(1);
      expect(fs.existsSync(path.join(curatedDir, 'standards-grade5-geometry.md'))).toBe(true);
    });

    it('rejects unsupported file types', async () => {
      const app = createApp({ curatedDir, indexPath });
      const response = await request(app)
        .post('/v1/admin/corpus/documents')
        .send({ filename: 'plan.docx', content: 'not supported' });
      expect(response.status).toBe(400);
    });

    it('uploads a PDF as base64', async () => {
      const app = createApp({ curatedDir, indexPath });
      const pdfBytes = Buffer.from('%PDF-1.4 minimal test');
      const response = await request(app)
        .post('/v1/admin/corpus/documents')
        .send({
          filename: 'standards-grade6-sample.pdf',
          content: pdfBytes.toString('base64'),
          encoding: 'base64'
        });

      expect(response.status).toBe(201);
      expect(response.body.file.name).toBe('standards-grade6-sample.pdf');
      expect(fs.existsSync(path.join(curatedDir, 'standards-grade6-sample.pdf'))).toBe(true);
    });

    it('previews an uploaded markdown document', async () => {
      const app = createApp({ curatedDir, indexPath });
      await request(app)
        .post('/v1/admin/corpus/documents')
        .send({
          filename: 'preview-me.md',
          content: '# Preview title\n\nBody for preview.\n'
        });

      const response = await request(app).get('/v1/admin/corpus/documents/preview-me.md');
      expect(response.status).toBe(200);
      expect(response.body.name).toBe('preview-me.md');
      expect(response.body.kind).toBe('markdown');
      expect(response.body.content).toContain('Preview title');
      expect(response.body.truncated).toBe(false);
    });

    it('streams a PDF for inline visual preview', async () => {
      const app = createApp({ curatedDir, indexPath });
      const pdfBytes = Buffer.from('%PDF-1.4 visual preview bytes');
      await request(app)
        .post('/v1/admin/corpus/documents')
        .send({
          filename: 'visual-preview.pdf',
          content: pdfBytes.toString('base64'),
          encoding: 'base64'
        });

      const response = await request(app).get('/v1/admin/corpus/documents/visual-preview.pdf/raw');
      expect(response.status).toBe(200);
      expect(response.headers['content-type']).toMatch(/application\/pdf/);
      expect(Buffer.isBuffer(response.body) ? response.body : Buffer.from(response.body)).toEqual(pdfBytes);
    });

    it('deletes an uploaded document', async () => {
      const app = createApp({ curatedDir, indexPath });
      await request(app)
        .post('/v1/admin/corpus/documents')
        .send({ filename: 'temp-note.txt', content: 'temporary note' });

      const response = await request(app).delete('/v1/admin/corpus/documents/temp-note.txt');
      expect(response.status).toBe(200);
      expect(response.body.status.document_count).toBe(0);
    });
  });
});
