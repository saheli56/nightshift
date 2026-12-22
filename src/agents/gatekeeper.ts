import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import type { SonarGateStatus } from '../types.ts';

const execFileAsync = promisify(execFile);

export async function runTestSuite(): Promise<{ passed: boolean; output: string }> {
  try {
    const { stdout } = await execFileAsync('npm', ['test'], {
      timeout: 60_000,
      maxBuffer: 1024 * 1024,
    });
    return { passed: true, output: stdout.trim().slice(-400) };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Test suite failed';
    return { passed: false, output: message.slice(-400) };
  }
}

export async function checkSonarGate(): Promise<SonarGateStatus> {
  const host = (process.env.SONAR_HOST_URL ?? 'https://sonarcloud.io').replace(/\/$/, '');
  const projectKey = process.env.SONAR_PROJECT_KEY ?? 'saheli56_nightshift';
  const token = process.env.SONAR_TOKEN ?? '';
  const dashboardUrl = `${host}/project/overview?id=${encodeURIComponent(projectKey)}`;

  if (!token) {
    return {
      checked: false,
      status: 'SKIPPED',
      reason: 'SONAR_TOKEN not set; verify quality gate in SonarQube Cloud dashboard.',
      url: dashboardUrl,
    };
  }

  try {
    const endpoint = `${host}/api/qualitygates/project_status?projectKey=${encodeURIComponent(projectKey)}`;
    const auth = Buffer.from(`${token}:`).toString('base64');
    const response = await fetch(endpoint, {
      headers: { Authorization: `Basic ${auth}` },
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) {
      return {
        checked: false,
        status: 'ERROR',
        reason: `SonarQube API returned HTTP ${response.status}`,
        url: dashboardUrl,
      };
    }
    const data = (await response.json()) as { projectStatus?: { status?: string } };
    const status = data.projectStatus?.status ?? 'UNKNOWN';
    return {
      checked: true,
      status,
      reason: `Live SonarQube Cloud quality gate: ${status}`,
      url: dashboardUrl,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'SonarQube check failed';
    return {
      checked: false,
      status: 'ERROR',
      reason: message,
      url: dashboardUrl,
    };
  }
}
