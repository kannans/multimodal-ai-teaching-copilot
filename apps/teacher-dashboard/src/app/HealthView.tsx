import { useCallback, useEffect, useState } from 'react';

import { fetchSystemHealth, SystemHealthSummary } from '../services/api-client/copilotApi';

interface HealthViewProps {
  onBack: () => void;
}

const SERVICE_LABELS: Record<string, string> = {
  'api-gateway': 'API Gateway',
  'lesson-orchestrator': 'Lesson Orchestrator',
  'review-engine': 'Review Engine',
  'voice-runtime': 'Voice Runtime'
};

function formatServiceName(name: string): string {
  return SERVICE_LABELS[name] ?? name;
}

function overallLabel(overall: SystemHealthSummary['overall']): string {
  if (overall === 'healthy') return 'All services responding';
  if (overall === 'degraded') return 'Some services are down';
  return 'All services unreachable';
}

export default function HealthView({ onBack }: HealthViewProps) {
  const [health, setHealth] = useState<SystemHealthSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadHealth = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const payload = await fetchSystemHealth();
      setHealth(payload);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load system health');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadHealth();
  }, [loadHealth]);

  const maxLatency = Math.max(...(health?.services.map((service) => service.latency_ms ?? 0) ?? [1]), 1);

  return (
    <section className="health-view">
      <div className="reports-toolbar">
        <button type="button" className="back-link" onClick={onBack}>
          ← Back to workspace
        </button>
        <div className="reports-toolbar-actions">
          <button type="button" onClick={() => void loadHealth()} disabled={loading}>
            {loading ? 'Refreshing…' : 'Refresh'}
          </button>
        </div>
      </div>

      <div className="card health-intro">
        <h2>System Health</h2>
        <p>
          Live status and latency for each backend service. Reports liveness at the moment it is checked;
          there is no history, alerting, or metric retention.
        </p>
      </div>

      {error ? <p className="error">{error}</p> : null}
      {loading && !health ? <p className="reports-loading">Checking service health…</p> : null}

      {health ? (
        <>
          <div className={`health-banner health-banner-${health.overall}`}>
            <strong>{overallLabel(health.overall)}</strong>
            <span>Checked {new Date(health.generated_at).toLocaleString()}</span>
          </div>

          <div className="health-grid">
            {health.services.map((service) => (
              <article className={`card health-card health-card-${service.status}`} key={service.name}>
                <div className="health-card-header">
                  <h3>{formatServiceName(service.name)}</h3>
                  <span className={`health-status health-status-${service.status}`}>
                    {service.status === 'up' ? 'Up' : 'Down'}
                  </span>
                </div>
                <p className="health-url">
                  <code>{service.url}</code>
                </p>
                <dl className="health-meta">
                  <div>
                    <dt>Latency</dt>
                    <dd>{service.latency_ms !== null ? `${service.latency_ms} ms` : '—'}</dd>
                  </div>
                  <div>
                    <dt>Detail</dt>
                    <dd>{service.detail ?? '—'}</dd>
                  </div>
                </dl>
                {service.latency_ms !== null ? (
                  <div className="health-latency-bar" aria-hidden="true">
                    <div
                      className="health-latency-fill"
                      style={{ width: `${Math.max(8, (service.latency_ms / maxLatency) * 100)}%` }}
                    />
                  </div>
                ) : null}
              </article>
            ))}
          </div>
        </>
      ) : null}
    </section>
  );
}
