import { useCallback, useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from 'recharts';

import { fetchReportsHistory, fetchReportsSummary, ReportsHistory, ReportsSummary } from '../services/api-client/copilotApi';

const DIMENSION_LABELS: Record<string, string> = {
  objective_clarity: 'Objective',
  curriculum_alignment: 'Curriculum',
  blooms_taxonomy: "Bloom's",
  learner_engagement: 'Engagement',
  assessment_readiness: 'Assessment',
  inclusiveness: 'Inclusive',
  sequencing: 'Sequencing'
};

const RETRIEVAL_LABELS: Record<string, string> = {
  'keyword-overlap': 'Keyword',
  bm25: 'BM25',
  'dense-bge-small': 'Dense',
  'hybrid-rrf': 'Hybrid RRF',
  'langchain-ensemble': 'LangChain'
};

function formatDimension(key: string): string {
  return DIMENSION_LABELS[key] ?? key.replace(/_/g, ' ');
}

function formatRetrieval(key: string): string {
  return RETRIEVAL_LABELS[key] ?? key;
}

function susBand(score: number): { label: string; className: string } {
  if (score < 50) return { label: 'Below average usability', className: 'sus-low' };
  if (score < 68) return { label: 'Average usability', className: 'sus-mid' };
  return { label: 'Above average usability', className: 'sus-high' };
}

interface ReportsViewProps {
  onBack: () => void;
  onOpenSurvey?: () => void;
}

export default function ReportsView({ onBack, onOpenSurvey }: ReportsViewProps) {
  const [summary, setSummary] = useState<ReportsSummary | null>(null);
  const [history, setHistory] = useState<ReportsHistory | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadReports = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [summaryPayload, historyPayload] = await Promise.all([
        fetchReportsSummary(),
        fetchReportsHistory()
      ]);
      setSummary(summaryPayload);
      setHistory(historyPayload);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load reports');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadReports();
  }, [loadReports]);

  const latencyData = summary
    ? [
        {
          name: 'Generate P50',
          baseline: summary.baseline?.latency?.generate_ms?.p50 ?? 0,
          ollama: summary.ollama_full?.latency?.generate_ms?.p50 ?? 0
        },
        {
          name: 'Generate P95',
          baseline: summary.baseline?.latency?.generate_ms?.p95 ?? 0,
          ollama: summary.ollama_full?.latency?.generate_ms?.p95 ?? 0
        },
        {
          name: 'Refine P50',
          baseline: summary.baseline?.latency?.refine_ms?.p50 ?? 0,
          ollama: summary.ollama_full?.latency?.refine_ms?.p50 ?? 0
        }
      ]
    : [];

  const qualityData = summary
    ? [
        {
          metric: 'BLEU',
          baseline: summary.baseline?.generation?.summary?.bleu_mean ?? 0,
          ollama: summary.ollama_full?.generation?.summary?.bleu_mean ?? 0
        },
        {
          metric: 'ROUGE-L',
          baseline: summary.baseline?.generation?.summary?.rouge_l_mean ?? 0,
          ollama: summary.ollama_full?.generation?.summary?.rouge_l_mean ?? 0
        },
        {
          metric: 'Relevance',
          baseline: summary.baseline?.generation?.summary?.relevance_mean ?? 0,
          ollama: summary.ollama_full?.generation?.summary?.relevance_mean ?? 0
        }
      ]
    : [];

  const rubricRadar = summary?.rubric_dimensions.ollama_full
    ? Object.entries(summary.rubric_dimensions.ollama_full).map(([key, value]) => ({
        dimension: formatDimension(key),
        score: value
      }))
    : [];

  const retrievalData = summary?.retrieval?.summary
    ? Object.entries(summary.retrieval.summary as Record<string, Record<string, number>>).map(
        ([method, metrics]) => ({
          method: formatRetrieval(method),
          hitRate: metrics.hit_rate_at_3,
          mrr: metrics.mrr
        })
      )
    : [];

  const judgeData = summary?.judge_agreement?.per_dimension
    ? Object.entries(
        summary.judge_agreement.per_dimension as Record<
          string,
          { heuristic_mean: number; llm_mean: number; pearson_r: number; mean_abs_diff: number }
        >
      ).map(([key, value]) => ({
        dimension: formatDimension(key),
        heuristic: value.heuristic_mean,
        llm: value.llm_mean,
        pearson: value.pearson_r,
        mad: value.mean_abs_diff
      }))
    : [];

  const vectorScaleData =
    (summary?.vector_scale?.results as Array<{
      corpus_size: number;
      linear_scan: { p50_ms: number };
      chroma: { p50_ms: number };
    }>)?.map((row) => ({
      size: row.corpus_size,
      linear: row.linear_scan.p50_ms,
      chroma: row.chroma.p50_ms
    })) ?? [];

  const historyTrend =
    history?.runs
      .filter((run) => run.generate_p50_ms !== undefined)
      .slice(0, 12)
      .reverse()
      .map((run) => ({
        label: run.label,
        p50: run.generate_p50_ms,
        bleu: run.bleu_mean,
        rubric: run.rubric_avg_mean
      })) ?? [];

  return (
    <section className="reports-view">
      <div className="reports-toolbar">
        <button type="button" className="back-link" onClick={onBack}>
          ← Back to workspace
        </button>
        <div className="reports-toolbar-actions">
          <button type="button" onClick={() => void loadReports()} disabled={loading}>
            {loading ? 'Refreshing…' : 'Refresh'}
          </button>
        </div>
      </div>

      <div className="reports-intro card">
        <h2>Reports &amp; Evaluation</h2>
        <p>
          Benchmark evidence read from the committed artefacts in{' '}
          <code>artifacts/benchmark-results/</code>. Re-run <code>make benchmark</code> and click Refresh to
          reload the charts from the regenerated files.
        </p>
        {summary ? (
          <p className="reports-meta">
            Loaded at {new Date(summary.generated_at).toLocaleString()}
            {summary.sources.ollama_full ? ` · Ollama run: ${summary.sources.ollama_full}` : ''}
          </p>
        ) : null}
      </div>

      {error ? <p className="error">{error}</p> : null}
      {loading && !summary ? <p className="reports-loading">Loading evaluation evidence…</p> : null}

      {summary ? (
        <div className="reports-grid">
          <article className="card reports-chart-card">
            <h3>Latency (ms)</h3>
            <p className="chart-caption">Local template baseline vs latest Ollama full (RAG-grounded) run.</p>
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={latencyData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#dbe4f0" />
                <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip />
                <Legend />
                <Bar dataKey="baseline" name="Local baseline" fill="#94d2bd" radius={[4, 4, 0, 0]} />
                <Bar dataKey="ollama" name="Ollama full" fill="#005f73" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </article>

          <article className="card reports-chart-card">
            <h3>Generation quality</h3>
            <p className="chart-caption">BLEU, ROUGE-L, and retrieval relevance means.</p>
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={qualityData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#dbe4f0" />
                <XAxis dataKey="metric" tick={{ fontSize: 12 }} />
                <YAxis domain={[0, 1]} tick={{ fontSize: 12 }} />
                <Tooltip />
                <Legend />
                <Bar dataKey="baseline" name="Local baseline" fill="#94d2bd" radius={[4, 4, 0, 0]} />
                <Bar dataKey="ollama" name="Ollama full" fill="#005f73" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </article>

          {rubricRadar.length ? (
            <article className="card reports-chart-card">
              <h3>Pedagogical rubric (7 dimensions)</h3>
              <p className="chart-caption">Mean heuristic scores from latest Ollama full rubric sweep.</p>
              <ResponsiveContainer width="100%" height={300}>
                <RadarChart data={rubricRadar}>
                  <PolarGrid stroke="#dbe4f0" />
                  <PolarAngleAxis dataKey="dimension" tick={{ fontSize: 11 }} />
                  <PolarRadiusAxis domain={[0, 10]} tick={{ fontSize: 10 }} />
                  <Radar dataKey="score" stroke="#005f73" fill="#005f73" fillOpacity={0.35} />
                  <Tooltip />
                </RadarChart>
              </ResponsiveContainer>
            </article>
          ) : null}

          {retrievalData.length ? (
            <article className="card reports-chart-card reports-chart-wide">
              <h3>Retrieval comparison (5 arms)</h3>
              <p className="chart-caption">
                Hit-Rate@3 and MRR across keyword, BM25, dense, hybrid-RRF, and LangChain ensemble.
              </p>
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={retrievalData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#dbe4f0" />
                  <XAxis dataKey="method" tick={{ fontSize: 11 }} />
                  <YAxis domain={[0, 1]} tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="hitRate" name="Hit-Rate@3" fill="#0a9396" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="mrr" name="MRR" fill="#ee9b00" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </article>
          ) : null}

          {judgeData.length ? (
            <article className="card reports-chart-card reports-chart-wide">
              <h3>Judge agreement</h3>
              <p className="chart-caption">
                Heuristic vs LLM-as-judge means (n={summary.judge_agreement?.plans_scored ?? '—'}). Overall MAD:{' '}
                {summary.judge_agreement?.overall_mean_abs_diff ?? '—'} ±{' '}
                {summary.judge_agreement?.overall_mean_abs_diff_std ?? '—'}.
              </p>
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={judgeData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#dbe4f0" />
                  <XAxis dataKey="dimension" tick={{ fontSize: 11 }} />
                  <YAxis domain={[0, 10]} tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="heuristic" name="Heuristic" fill="#94d2bd" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="llm" name="LLM judge" fill="#005f73" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
              <div className="pearson-table-wrap">
                <table className="evidence-table">
                  <thead>
                    <tr>
                      <th>Dimension</th>
                      <th>Pearson r</th>
                      <th>MAD</th>
                    </tr>
                  </thead>
                  <tbody>
                    {judgeData.map((row) => (
                      <tr key={row.dimension}>
                        <td>{row.dimension}</td>
                        <td>{row.pearson.toFixed(3)}</td>
                        <td>{row.mad.toFixed(2)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </article>
          ) : null}

          {summary.naive_comparison ? (
            <article className="card reports-chart-card reports-chart-wide">
              <h3>Copilot (RAG) vs naive LLM</h3>
              <p className="chart-caption">
                Same LLM, same goldens — grounded run returns {summary.naive_comparison.citations_full} citations;
                naive returns {summary.naive_comparison.citations_naive}.
              </p>
              <ResponsiveContainer width="100%" height={280}>
                <BarChart
                  data={summary.naive_comparison.rows.map((row) => ({
                    metric: row.metric,
                    full: row.full,
                    naive: row.naive
                  }))}
                  margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#dbe4f0" />
                  <XAxis dataKey="metric" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="full" name="RAG-grounded" fill="#005f73" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="naive" name="Naive LLM" fill="#ca6702" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </article>
          ) : null}

          {vectorScaleData.length ? (
            <article className="card reports-chart-card reports-chart-wide">
              <h3>Vector DB scalability</h3>
              <p className="chart-caption">Dense query P50 (ms): linear JSON scan vs persisted Chroma collection.</p>
              <ResponsiveContainer width="100%" height={280}>
                <LineChart data={vectorScaleData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#dbe4f0" />
                  <XAxis
                    dataKey="size"
                    tick={{ fontSize: 12 }}
                    label={{ value: 'Corpus chunks', position: 'insideBottom', offset: -2 }}
                  />
                  <YAxis tick={{ fontSize: 12 }} label={{ value: 'P50 ms', angle: -90, position: 'insideLeft' }} />
                  <Tooltip />
                  <Legend />
                  <Line type="monotone" dataKey="linear" name="Linear scan" stroke="#005f73" strokeWidth={2} dot />
                  <Line type="monotone" dataKey="chroma" name="Chroma" stroke="#ee9b00" strokeWidth={2} dot />
                </LineChart>
              </ResponsiveContainer>
            </article>
          ) : null}

          <article className="card reports-chart-card">
            <h3>SUS usability</h3>
            {summary.sus ? (
              <>
                <div className={`sus-gauge ${susBand(summary.sus.score).className}`}>
                  <span className="sus-score">{summary.sus.score.toFixed(1)}</span>
                  <span className="sus-label">{susBand(summary.sus.score).label}</span>
                  <span className="sus-participants">{summary.sus.participants} participant(s)</span>
                </div>
                <p className="chart-caption">Bands: &lt;50 below average · 50–68 average · 68+ above average.</p>
              </>
            ) : (
              <p className="empty-hint">No survey responses yet. Be the first to add one.</p>
            )}
            {onOpenSurvey ? (
              <button type="button" className="ghost sus-survey-link" onClick={onOpenSurvey}>
                {summary.sus ? 'Add another response' : 'Take the usability survey'}
              </button>
            ) : null}
          </article>

          {summary.stt_wer ? (
            <article className="card reports-chart-card">
              <h3>Speech-to-text (WER)</h3>
              <p className="chart-caption">
                Model: {summary.stt_wer.model as string} · mean WER:{' '}
                {(summary.stt_wer.mean_wer as number).toFixed(3)} · samples: {summary.stt_wer.samples as number}
              </p>
            </article>
          ) : null}

          {historyTrend.length > 1 ? (
            <article className="card reports-chart-card reports-chart-wide">
              <h3>Benchmark history</h3>
              <p className="chart-caption">Generate P50 across timestamped baseline and Ollama runs.</p>
              <ResponsiveContainer width="100%" height={260}>
                <LineChart data={historyTrend} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#dbe4f0" />
                  <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Legend />
                  <Line type="monotone" dataKey="p50" name="Generate P50 (ms)" stroke="#005f73" strokeWidth={2} dot />
                </LineChart>
              </ResponsiveContainer>
            </article>
          ) : null}

          <article className="card reports-evidence-card reports-chart-wide">
            <h3>Raw evidence files</h3>
            <div className="evidence-table-wrap">
              <table className="evidence-table">
                <thead>
                  <tr>
                    <th>File</th>
                    <th>Kind</th>
                    <th>Updated</th>
                  </tr>
                </thead>
                <tbody>
                  {summary.evidence_files.map((file) => (
                    <tr key={file.name}>
                      <td>
                        <code>{file.name}</code>
                      </td>
                      <td>{file.kind}</td>
                      <td>{new Date(file.updated_at).toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </article>
        </div>
      ) : null}
    </section>
  );
}
