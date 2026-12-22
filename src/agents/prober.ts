import type { Probe, ProbeResult } from '../types.ts';

function buildCurl(baseUrl: string, probe: Probe): string {
  const url = `${baseUrl}${probe.path}`;
  if (probe.body === null) {
    return `curl -i "${url}"`;
  }
  return `curl -i -X ${probe.method} "${url}" -H "Content-Type: application/json" -d '${JSON.stringify(probe.body)}'`;
}

function detectAnomaly(status: number, data: unknown): string | null {
  if (status >= 500) {
    const errMessage =
      typeof data === 'object' && data !== null && 'error' in data
        ? String((data as { error: unknown }).error)
        : 'unknown server error';
    return `Server crashed with HTTP ${status}: ${errMessage}`;
  }

  if (status >= 200 && status < 300 && typeof data === 'object' && data !== null) {
    for (const [key, value] of Object.entries(data)) {
      if (value === null && /(amount|total|price|perPerson|rate|score)/i.test(key)) {
        return `Suspicious null numeric field "${key}" returned with HTTP ${status}`;
      }
      if (typeof value === 'number' && !Number.isFinite(value)) {
        return `Non-finite numeric value for "${key}" returned with HTTP ${status}`;
      }
    }
  }

  return null;
}

export async function runProbe(baseUrl: string, probe: Probe): Promise<ProbeResult> {
  const url = `${baseUrl}${probe.path}`;
  const options: RequestInit = {
    method: probe.method,
    headers: probe.body ? { 'Content-Type': 'application/json' } : {},
    body: probe.body ? JSON.stringify(probe.body) : undefined,
    signal: AbortSignal.timeout(5000),
  };

  try {
    const response = await fetch(url, options);
    const text = await response.text();
    let data: unknown = null;
    try {
      data = JSON.parse(text);
    } catch {
      data = { raw: text };
    }

    const anomaly = detectAnomaly(response.status, data);
    if (!anomaly) {
      return { ok: true, status: response.status, finding: null };
    }

    return {
      ok: false,
      status: response.status,
      finding: {
        probeId: probe.id,
        route: `${probe.method} ${probe.path}`,
        status: response.status,
        reason: anomaly,
        note: probe.note,
        reproCurl: buildCurl(baseUrl, probe),
        foundAt: new Date().toISOString(),
      },
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Network error';
    return {
      ok: false,
      status: 0,
      finding: {
        probeId: probe.id,
        route: `${probe.method} ${probe.path}`,
        status: 0,
        reason: `Request failed: ${message}`,
        note: probe.note,
        reproCurl: buildCurl(baseUrl, probe),
        foundAt: new Date().toISOString(),
      },
    };
  }
}
