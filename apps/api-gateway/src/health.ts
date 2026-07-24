import { performance } from 'node:perf_hooks';

export interface ServiceHealth {
  name: string;
  url: string;
  status: 'up' | 'down';
  latency_ms: number | null;
  detail?: string;
}

export interface SystemHealthSummary {
  generated_at: string;
  overall: 'healthy' | 'degraded' | 'down';
  services: ServiceHealth[];
}

interface HealthTarget {
  name: string;
  url: string;
}

const HEALTH_TIMEOUT_MS = 5000;

async function pingService(target: HealthTarget): Promise<ServiceHealth> {
  const started = performance.now();

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), HEALTH_TIMEOUT_MS);

    const response = await fetch(`${target.url}/health`, { signal: controller.signal });
    clearTimeout(timeout);

    const latency_ms = Math.round(performance.now() - started);
    if (!response.ok) {
      return {
        name: target.name,
        url: target.url,
        status: 'down',
        latency_ms,
        detail: `HTTP ${response.status}`
      };
    }

    const body = (await response.json().catch(() => ({}))) as { ok?: boolean; service?: string };
    return {
      name: target.name,
      url: target.url,
      status: body.ok === false ? 'down' : 'up',
      latency_ms,
      detail: body.service
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'unreachable';
    return {
      name: target.name,
      url: target.url,
      status: 'down',
      latency_ms: null,
      detail: message
    };
  }
}

function overallStatus(services: ServiceHealth[]): SystemHealthSummary['overall'] {
  const upCount = services.filter((service) => service.status === 'up').length;
  if (upCount === services.length) {
    return 'healthy';
  }
  if (upCount === 0) {
    return 'down';
  }
  return 'degraded';
}

export async function buildSystemHealth(config: {
  gatewayUrl: string;
  orchestratorUrl: string;
  reviewEngineUrl: string;
  voiceRuntimeUrl: string;
}): Promise<SystemHealthSummary> {
  const targets: HealthTarget[] = [
    { name: 'api-gateway', url: config.gatewayUrl },
    { name: 'lesson-orchestrator', url: config.orchestratorUrl },
    { name: 'review-engine', url: config.reviewEngineUrl },
    { name: 'voice-runtime', url: config.voiceRuntimeUrl }
  ];

  const services = await Promise.all(targets.map((target) => pingService(target)));

  return {
    generated_at: new Date().toISOString(),
    overall: overallStatus(services),
    services
  };
}
