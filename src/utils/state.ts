import fs from 'node:fs';
import path from 'node:path';
import type { RunState } from '../types.ts';

export const STATE_DIR = path.resolve('state');
export const RUNS_DIR = path.resolve('runs');
export const CHECKPOINT_PATH = path.join(STATE_DIR, 'checkpoint.json');
export const LOG_PATH = path.join(RUNS_DIR, 'night-shift.log');

export function ensureDirs(): void {
  fs.mkdirSync(STATE_DIR, { recursive: true });
  fs.mkdirSync(RUNS_DIR, { recursive: true });
}

export function logEvent(agent: string, message: string): void {
  ensureDirs();
  const line = `[${new Date().toISOString()}] [${agent}] ${message}`;
  console.log(line);
  fs.appendFileSync(LOG_PATH, `${line}\n`, 'utf8');
}

export function createInitialState(): RunState {
  const now = new Date().toISOString();
  return {
    startedAt: now,
    resumes: 0,
    phase: 'MAP',
    plan: [],
    completedProbeIds: [],
    findings: [],
    fixAttempts: [],
    gateResults: [],
    cyclesCompleted: 0,
    lastUpdatedAt: now,
  };
}

export function loadState(): { state: RunState; resumed: boolean } {
  ensureDirs();
  if (!fs.existsSync(CHECKPOINT_PATH)) {
    return { state: createInitialState(), resumed: false };
  }
  const parsed = JSON.parse(fs.readFileSync(CHECKPOINT_PATH, 'utf8')) as RunState;
  parsed.resumes = (parsed.resumes || 0) + 1;
  return { state: parsed, resumed: true };
}

export function saveState(state: RunState): void {
  ensureDirs();
  state.lastUpdatedAt = new Date().toISOString();
  const tmpPath = `${CHECKPOINT_PATH}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(state, null, 2), 'utf8');
  fs.renameSync(tmpPath, CHECKPOINT_PATH);
}
