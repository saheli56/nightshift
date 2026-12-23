export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

export interface RouteDefinition {
  method: HttpMethod;
  path: string;
  queryParams?: string[];
  bodyFields?: Record<string, string>;
}

export interface Probe {
  id: string;
  method: HttpMethod;
  path: string;
  body: Record<string, unknown> | null;
  note: string;
}

export interface Finding {
  probeId: string;
  route: string;
  status: number;
  reason: string;
  note: string;
  reproCurl: string;
  foundAt: string;
  latencyMs?: number;
  signature?: string;
  occurrences?: number;
}

export interface ProbeResult {
  ok: boolean;
  status: number;
  finding: Finding | null;
}

export interface FixAttempt {
  probeId: string;
  mode: 'dry-run' | 'tirion-headless';
  status: 'queued-for-tirion' | 'applied' | 'failed';
  prompt?: string;
  summary?: string;
  diff?: string;
  attemptedAt: string;
}

export interface GateResult {
  checkedAt: string;
  testsPassed: boolean;
  sonarStatus: string;
  sonarReason: string;
}

export interface SonarGateStatus {
  checked: boolean;
  status: string;
  reason: string;
  url: string;
}

export interface RunState {
  startedAt: string;
  resumes: number;
  phase: 'MAP' | 'PROBE' | 'REPORT';
  plan: Probe[];
  completedProbeIds: string[];
  findings: Finding[];
  fixAttempts: FixAttempt[];
  gateResults: GateResult[];
  cyclesCompleted: number;
  lastUpdatedAt: string;
}
