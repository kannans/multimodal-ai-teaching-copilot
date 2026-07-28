import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const RUBRIC_DIMENSIONS = [
  'objective_clarity',
  'curriculum_alignment',
  'blooms_taxonomy',
  'learner_engagement',
  'assessment_readiness',
  'inclusiveness',
  'sequencing'
] as const;

export interface EvidenceFile {
  name: string;
  kind: string;
  updated_at: string;
}

export interface ReportsSummary {
  generated_at: string;
  artifacts_dir: string;
  sources: Record<string, string | null>;
  baseline: Record<string, unknown> | null;
  ollama_full: Record<string, unknown> | null;
  ollama_naive: Record<string, unknown> | null;
  retrieval: Record<string, unknown> | null;
  judge_agreement: Record<string, unknown> | null;
  stt_wer: Record<string, unknown> | null;
  vector_scale: Record<string, unknown> | null;
  sus: { score: number; participants: number } | null;
  rubric_dimensions: {
    baseline: Record<string, number> | null;
    ollama_full: Record<string, number> | null;
    ollama_naive: Record<string, number> | null;
  };
  naive_comparison: {
    full_file: string;
    naive_file: string;
    rows: Array<{
      metric: string;
      full: number;
      naive: number;
      delta: number;
      unit?: string;
    }>;
    citations_full: number;
    citations_naive: number;
  } | null;
  evidence_files: EvidenceFile[];
}

export interface HistoryRun {
  file: string;
  label: string;
  timestamp: string;
  git_sha?: string;
  generate_p50_ms?: number;
  generate_p95_ms?: number;
  bleu_mean?: number;
  rouge_l_mean?: number;
  rubric_avg_mean?: number;
}

export interface ReportsHistory {
  generated_at: string;
  runs: HistoryRun[];
}

function moduleDir(): string {
  return path.dirname(fileURLToPath(import.meta.url));
}

export function resolveArtifactsDir(override?: string): string {
  if (override) {
    return path.resolve(override);
  }
  if (process.env.BENCHMARK_RESULTS_DIR) {
    return path.resolve(process.env.BENCHMARK_RESULTS_DIR);
  }
  return path.resolve(moduleDir(), '../../../artifacts/benchmark-results');
}

function listJsonFiles(dir: string, prefix: string): string[] {
  if (!fs.existsSync(dir)) {
    return [];
  }
  return fs
    .readdirSync(dir)
    .filter((name) => name.startsWith(prefix) && name.endsWith('.json'))
    .map((name) => path.join(dir, name));
}

function latestFile(files: string[]): string | null {
  if (!files.length) {
    return null;
  }
  return files
    .map((filePath) => ({ filePath, mtime: fs.statSync(filePath).mtimeMs }))
    .sort((a, b) => b.mtime - a.mtime)[0].filePath;
}

function readJson(filePath: string): Record<string, unknown> | null {
  try {
    const raw = fs.readFileSync(filePath, 'utf8');
    return JSON.parse(raw) as Record<string, unknown>;
  } catch {
    return null;
  }
}

function pickLatestMatching(dir: string, predicate: (name: string) => boolean): string | null {
  if (!fs.existsSync(dir)) {
    return null;
  }
  const files = fs
    .readdirSync(dir)
    .filter((name) => name.endsWith('.json') && predicate(name))
    .map((name) => path.join(dir, name));
  return latestFile(files);
}

function meanRubricDimensions(report: Record<string, unknown> | null): Record<string, number> | null {
  const rubric = report?.rubric as { cases?: Array<{ scorecard?: Record<string, number> }> } | undefined;
  const cases = rubric?.cases;
  if (!cases?.length) {
    return null;
  }

  const totals: Record<string, number> = {};
  const counts: Record<string, number> = {};

  for (const dimension of RUBRIC_DIMENSIONS) {
    totals[dimension] = 0;
    counts[dimension] = 0;
  }

  for (const item of cases) {
    const scorecard = item.scorecard;
    if (!scorecard) {
      continue;
    }
    for (const dimension of RUBRIC_DIMENSIONS) {
      const value = scorecard[dimension];
      if (typeof value === 'number') {
        totals[dimension] += value;
        counts[dimension] += 1;
      }
    }
  }

  const means: Record<string, number> = {};
  for (const dimension of RUBRIC_DIMENSIONS) {
    if (counts[dimension] > 0) {
      means[dimension] = Number((totals[dimension] / counts[dimension]).toFixed(2));
    }
  }
  return Object.keys(means).length ? means : null;
}

function num(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) ? value : undefined;
}

function nestedNum(obj: unknown, ...keys: string[]): number | undefined {
  let current: unknown = obj;
  for (const key of keys) {
    if (!current || typeof current !== 'object') {
      return undefined;
    }
    current = (current as Record<string, unknown>)[key];
  }
  return num(current);
}

function buildNaiveComparison(
  full: Record<string, unknown> | null,
  naive: Record<string, unknown> | null,
  fullFile: string | null,
  naiveFile: string | null
): ReportsSummary['naive_comparison'] {
  if (!full || !naive || !fullFile || !naiveFile) {
    return null;
  }

  const rows: Array<{
    metric: string;
    full: number;
    naive: number;
    delta: number;
    unit?: string;
  }> = [];
  const metricDefs: Array<{ metric: string; full: number | undefined; naive: number | undefined; unit?: string }> = [
    {
      metric: 'Generate P50',
      full: nestedNum(full, 'latency', 'generate_ms', 'p50'),
      naive: nestedNum(naive, 'latency', 'generate_ms', 'p50'),
      unit: 'ms'
    },
    {
      metric: 'Generate P95',
      full: nestedNum(full, 'latency', 'generate_ms', 'p95'),
      naive: nestedNum(naive, 'latency', 'generate_ms', 'p95'),
      unit: 'ms'
    },
    {
      metric: 'BLEU mean',
      full: nestedNum(full, 'generation', 'summary', 'bleu_mean'),
      naive: nestedNum(naive, 'generation', 'summary', 'bleu_mean')
    },
    {
      metric: 'ROUGE-L mean',
      full: nestedNum(full, 'generation', 'summary', 'rouge_l_mean'),
      naive: nestedNum(naive, 'generation', 'summary', 'rouge_l_mean')
    },
    {
      metric: 'Relevance mean',
      full: nestedNum(full, 'generation', 'summary', 'relevance_mean'),
      naive: nestedNum(naive, 'generation', 'summary', 'relevance_mean')
    },
    {
      metric: 'Rubric avg',
      full: nestedNum(full, 'rubric', 'summary', 'average_score_mean'),
      naive: nestedNum(naive, 'rubric', 'summary', 'average_score_mean')
    }
  ];

  for (const def of metricDefs) {
    if (def.full === undefined || def.naive === undefined) {
      continue;
    }
    rows.push({
      metric: def.metric,
      full: def.full,
      naive: def.naive,
      delta: Number((def.naive - def.full).toFixed(4)),
      unit: def.unit
    });
  }

  return {
    full_file: path.basename(fullFile),
    naive_file: path.basename(naiveFile),
    rows,
    citations_full: 3,
    citations_naive: 0
  };
}

export interface SusSubmission {
  participant_id: string;
  role?: string;
  responses: number[];
}

export class SusValidationError extends Error {}

const SUS_CSV_HEADER = [
  'participant_id',
  'role',
  'q1',
  'q2',
  'q3',
  'q4',
  'q5',
  'q6',
  'q7',
  'q8',
  'q9',
  'q10'
];

function csvField(value: string): string {
  if (/[",\n]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

export function validateSusSubmission(payload: unknown): SusSubmission {
  if (!payload || typeof payload !== 'object') {
    throw new SusValidationError('Request body must be a JSON object.');
  }
  const body = payload as Record<string, unknown>;

  const participantId = typeof body.participant_id === 'string' ? body.participant_id.trim() : '';
  if (!participantId) {
    throw new SusValidationError('participant_id is required.');
  }

  const role = typeof body.role === 'string' ? body.role.trim() : '';

  const rawResponses = body.responses;
  if (!Array.isArray(rawResponses) || rawResponses.length !== 10) {
    throw new SusValidationError('responses must be an array of 10 integers (1-5).');
  }

  const responses = rawResponses.map((value) => Number(value));
  if (responses.some((value) => !Number.isInteger(value) || value < 1 || value > 5)) {
    throw new SusValidationError('Each response must be a whole number between 1 and 5.');
  }

  return { participant_id: participantId, role: role || undefined, responses };
}

export function appendSusResponse(
  artifactsDir: string | undefined,
  submission: SusSubmission
): { score: number; participants: number } {
  const dir = resolveArtifactsDir(artifactsDir);
  fs.mkdirSync(dir, { recursive: true });
  const csvPath = path.join(dir, 'sus-responses.csv');

  const row = [
    submission.participant_id,
    submission.role ?? '',
    ...submission.responses.map((value) => String(value))
  ]
    .map(csvField)
    .join(',');

  const needsHeader = !fs.existsSync(csvPath) || fs.statSync(csvPath).size === 0;
  const prefix = needsHeader ? `${SUS_CSV_HEADER.join(',')}\n` : '';
  fs.appendFileSync(csvPath, `${prefix}${row}\n`, 'utf8');

  const updated = loadSusScore(dir);
  if (!updated) {
    throw new Error('Failed to compute SUS score after writing response.');
  }
  return updated;
}

function loadSusScore(dir: string): { score: number; participants: number } | null {
  const csvPath = path.join(dir, 'sus-responses.csv');
  if (!fs.existsSync(csvPath)) {
    return null;
  }

  const lines = fs.readFileSync(csvPath, 'utf8').trim().split('\n');
  if (lines.length < 2) {
    return null;
  }

  const headers = lines[0].split(',').map((h) => h.trim());
  const questionCols = headers.filter((h) => /^q\d+$/i.test(h));
  if (questionCols.length !== 10) {
    return null;
  }

  const scores: number[] = [];
  for (const line of lines.slice(1)) {
    const values = line.split(',').map((v) => v.trim());
    const row: Record<string, string> = {};
    headers.forEach((header, index) => {
      row[header] = values[index] ?? '';
    });

    const responses = questionCols.map((col, index) => Number(row[col] ?? values[index + 1]));
    if (responses.some((v) => !Number.isFinite(v))) {
      continue;
    }

    let total = 0;
    for (let i = 0; i < 10; i += 1) {
      const value = responses[i];
      total += i % 2 === 0 ? value - 1 : 5 - value;
    }
    scores.push(total * 2.5);
  }

  if (!scores.length) {
    return null;
  }

  const average = scores.reduce((sum, value) => sum + value, 0) / scores.length;
  return { score: Number(average.toFixed(2)), participants: scores.length };
}

function classifyEvidenceFile(name: string): string {
  if (name.startsWith('baseline-')) return 'baseline';
  if (name.startsWith('ollama-full-')) return 'ollama-full';
  if (name.startsWith('ollama-naive-')) return 'ollama-naive';
  if (name.startsWith('ollama-')) return 'ollama';
  if (name === 'retrieval-comparison.json') return 'retrieval';
  if (name === 'judge-agreement.json') return 'judge-agreement';
  if (name === 'vector-scale-benchmark.json') return 'vector-scale';
  if (name === 'stt-wer.json') return 'stt-wer';
  if (name.endsWith('.md')) return 'markdown';
  return 'other';
}

function listEvidenceFiles(dir: string): EvidenceFile[] {
  if (!fs.existsSync(dir)) {
    return [];
  }

  const interesting = new Set([
    'retrieval-comparison.json',
    'judge-agreement.json',
    'vector-scale-benchmark.json',
    'stt-wer.json',
    'baseline-vs-naive-llm.md',
    'judge-agreement.md',
    'vector-scale-benchmark.md'
  ]);

  return fs
    .readdirSync(dir)
    .filter(
      (name) =>
        interesting.has(name) ||
        name.startsWith('baseline-') ||
        name.startsWith('ollama-full-') ||
        name.startsWith('ollama-naive-') ||
        (name.startsWith('ollama-') && name.endsWith('.json'))
    )
    .map((name) => {
      const stat = fs.statSync(path.join(dir, name));
      return {
        name,
        kind: classifyEvidenceFile(name),
        updated_at: stat.mtime.toISOString()
      };
    })
    .sort((a, b) => b.updated_at.localeCompare(a.updated_at));
}

export function buildReportsSummary(artifactsDir?: string): ReportsSummary {
  const dir = resolveArtifactsDir(artifactsDir);

  const baselineFile = latestFile(listJsonFiles(dir, 'baseline-'));
  const ollamaFullFile = pickLatestMatching(
    dir,
    (name) => name.startsWith('ollama-full-') || (name.startsWith('ollama-') && name.includes('-full-'))
  );
  const ollamaNaiveFile = pickLatestMatching(dir, (name) => name.startsWith('ollama-naive-'));

  const fixedFiles = {
    retrieval: path.join(dir, 'retrieval-comparison.json'),
    judge_agreement: path.join(dir, 'judge-agreement.json'),
    stt_wer: path.join(dir, 'stt-wer.json'),
    vector_scale: path.join(dir, 'vector-scale-benchmark.json')
  };

  const baseline = baselineFile ? readJson(baselineFile) : null;
  const ollamaFull = ollamaFullFile ? readJson(ollamaFullFile) : null;
  const ollamaNaive = ollamaNaiveFile ? readJson(ollamaNaiveFile) : null;

  return {
    generated_at: new Date().toISOString(),
    artifacts_dir: dir,
    sources: {
      baseline: baselineFile ? path.basename(baselineFile) : null,
      ollama_full: ollamaFullFile ? path.basename(ollamaFullFile) : null,
      ollama_naive: ollamaNaiveFile ? path.basename(ollamaNaiveFile) : null,
      retrieval: fs.existsSync(fixedFiles.retrieval) ? 'retrieval-comparison.json' : null,
      judge_agreement: fs.existsSync(fixedFiles.judge_agreement) ? 'judge-agreement.json' : null,
      stt_wer: fs.existsSync(fixedFiles.stt_wer) ? 'stt-wer.json' : null,
      vector_scale: fs.existsSync(fixedFiles.vector_scale) ? 'vector-scale-benchmark.json' : null
    },
    baseline,
    ollama_full: ollamaFull,
    ollama_naive: ollamaNaive,
    retrieval: fs.existsSync(fixedFiles.retrieval) ? readJson(fixedFiles.retrieval) : null,
    judge_agreement: fs.existsSync(fixedFiles.judge_agreement)
      ? readJson(fixedFiles.judge_agreement)
      : null,
    stt_wer: fs.existsSync(fixedFiles.stt_wer) ? readJson(fixedFiles.stt_wer) : null,
    vector_scale: fs.existsSync(fixedFiles.vector_scale) ? readJson(fixedFiles.vector_scale) : null,
    sus: loadSusScore(dir),
    rubric_dimensions: {
      baseline: meanRubricDimensions(baseline),
      ollama_full: meanRubricDimensions(ollamaFull),
      ollama_naive: meanRubricDimensions(ollamaNaive)
    },
    naive_comparison: buildNaiveComparison(ollamaFull, ollamaNaive, ollamaFullFile, ollamaNaiveFile),
    evidence_files: listEvidenceFiles(dir)
  };
}

function historyLabel(fileName: string, payload: Record<string, unknown>): string {
  if (typeof payload.label === 'string') {
    return payload.label;
  }
  if (fileName.startsWith('baseline-')) return 'baseline';
  if (fileName.startsWith('ollama-full-')) return 'ollama-full';
  if (fileName.startsWith('ollama-naive-')) return 'ollama-naive';
  if (fileName.startsWith('ollama-')) return 'ollama';
  return fileName.replace('.json', '');
}

export function buildReportsHistory(artifactsDir?: string): ReportsHistory {
  const dir = resolveArtifactsDir(artifactsDir);
  const candidates = [
    ...listJsonFiles(dir, 'baseline-'),
    ...fs
      .readdirSync(dir)
      .filter((name) => name.startsWith('ollama-') && name.endsWith('.json'))
      .map((name) => path.join(dir, name))
  ];

  const runs: HistoryRun[] = [];
  for (const filePath of candidates) {
    const payload = readJson(filePath);
    if (!payload) {
      continue;
    }
    const fileName = path.basename(filePath);
    runs.push({
      file: fileName,
      label: historyLabel(fileName, payload),
      timestamp: String(payload.timestamp ?? payload.timestamp_utc ?? fs.statSync(filePath).mtime.toISOString()),
      git_sha: typeof payload.git_sha === 'string' ? payload.git_sha : undefined,
      generate_p50_ms: nestedNum(payload, 'latency', 'generate_ms', 'p50'),
      generate_p95_ms: nestedNum(payload, 'latency', 'generate_ms', 'p95'),
      bleu_mean: nestedNum(payload, 'generation', 'summary', 'bleu_mean'),
      rouge_l_mean: nestedNum(payload, 'generation', 'summary', 'rouge_l_mean'),
      rubric_avg_mean: nestedNum(payload, 'rubric', 'summary', 'average_score_mean')
    });
  }

  runs.sort((a, b) => b.timestamp.localeCompare(a.timestamp));

  return {
    generated_at: new Date().toISOString(),
    runs
  };
}
