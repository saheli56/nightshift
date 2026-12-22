import fs from 'node:fs';
import path from 'node:path';
import { FileMemoryStore, createMemoryRecord } from '@future-agi/omega-memory';
import type { RunState } from '../types.ts';

export const STATE_DIR = path.resolve('state');
export const RUNS_DIR = path.resolve('runs');
export const CHECKPOINT_PATH = path.join(STATE_DIR, 'checkpoint.json');
export const OMEGA_MEMORY_PATH = path.join(STATE_DIR, 'omega-memory.json');
export const LOG_PATH = path.join(RUNS_DIR, 'night-shift.log');

let memoryStore: FileMemoryStore | null = null;

function getMemoryStore(): FileMemoryStore {
  ensureDirs();
  if (!memoryStore) {
    memoryStore = new FileMemoryStore(OMEGA_MEMORY_PATH);
  }
  return memoryStore;
}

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

export async function recordOmegaEvent(
  agent: string,
  eventType: string,
  content: string,
  tags: string[] = []
): Promise<void> {
  try {
    const store = getMemoryStore();
    const record = createMemoryRecord({
      scope: 'session',
      sessionId: 'nightwatch-shift',
      kind: 'episodic',
      content,
      importance: eventType === 'failure-detected' ? 0.9 : 0.5,
      tags: ['nightwatch', agent, eventType, ...tags],
      metadata: {
        agent,
        eventType,
        recordedAt: new Date().toISOString(),
      },
    });
    await store.put(record);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Omega memory write failed';
    logEvent('system', `Omega memory warning: ${message}`);
  }
}

export function resetState(): void {
  if (fs.existsSync(CHECKPOINT_PATH)) {
    fs.unlinkSync(CHECKPOINT_PATH);
  }
  if (fs.existsSync(OMEGA_MEMORY_PATH)) {
    fs.unlinkSync(OMEGA_MEMORY_PATH);
  }
  memoryStore = null;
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
