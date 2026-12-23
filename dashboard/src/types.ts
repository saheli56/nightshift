export interface Probe {
  id: string;
  method: string;
  path: string;
}

export interface Finding {
  probeId: string;
  route: string;
  status: number;
  reason: string;
  reproCurl: string;
  foundAt: string;
  latencyMs?: number;
  occurrences?: number;
}

export interface FixAttempt {
  probeId: string;
  mode: string;
  status: 'queued-for-tirion' | 'applied' | 'failed';
  summary?: string;
  diff?: string;
}

export interface GateResult {
  checkedAt: string;
  testsPassed: boolean;
  sonarStatus: string;
  sonarReason?: string;
}

export interface RunState {
  startedAt: string;
  lastUpdatedAt: string;
  resumes: number;
  cyclesCompleted: number;
  plan: Probe[];
  completedProbeIds: string[];
  findings: Finding[];
  fixAttempts: FixAttempt[];
  gateResults: GateResult[];
}

export interface DashboardPayload {
  checkpoint: RunState | null;
  logs: string[];
}
