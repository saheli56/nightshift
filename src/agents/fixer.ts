import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import type { Finding, FixAttempt } from '../types.ts';

const execFileAsync = promisify(execFile);

export interface TirionFixOptions {
  enableAutofix?: boolean;
  timeoutMs?: number;
}

export function buildTirionPrompt(finding: Finding): string {
  return [
    'Fix this real runtime failure caught by Nightwatch.',
    `Route: ${finding.route}`,
    `Failure: ${finding.reason}`,
    `Repro: ${finding.reproCurl}`,
    'Requirements:',
    '1. Validate input and return a 4xx status with a clear error instead of crashing or returning invalid math.',
    '2. Add a regression test covering this exact case.',
    '3. Keep all existing tests passing and SonarQube checks clean.',
  ].join('\n');
}

export async function runTirionFix(
  finding: Finding,
  options: TirionFixOptions = {}
): Promise<FixAttempt> {
  const enableAutofix = options.enableAutofix === true;
  const timeoutMs = options.timeoutMs ?? 120_000;
  const prompt = buildTirionPrompt(finding);

  if (!enableAutofix) {
    return {
      probeId: finding.probeId,
      mode: 'dry-run',
      status: 'queued-for-tirion',
      prompt,
      attemptedAt: new Date().toISOString(),
    };
  }

  try {
    const { stdout, stderr } = await execFileAsync('tirion', ['--prompt', prompt], {
      timeout: timeoutMs,
      maxBuffer: 2 * 1024 * 1024,
    });
    let diff: string | undefined;
    try {
      const diffResult = await execFileAsync('git', ['diff'], {
        timeout: 10_000,
        maxBuffer: 1024 * 1024,
      });
      if (diffResult.stdout.trim()) {
        diff = diffResult.stdout.trim().slice(0, 8000);
      }
    } catch {
      diff = undefined;
    }
    return {
      probeId: finding.probeId,
      mode: 'tirion-headless',
      status: 'applied',
      summary: (stdout || stderr || 'Tirion completed with no output').trim().slice(0, 400),
      diff,
      attemptedAt: new Date().toISOString(),
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Tirion execution failed';
    return {
      probeId: finding.probeId,
      mode: 'tirion-headless',
      status: 'failed',
      summary: message.slice(0, 400),
      attemptedAt: new Date().toISOString(),
    };
  }
}
