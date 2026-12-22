import fs from 'node:fs';
import path from 'node:path';
import type { HttpMethod, Probe, RouteDefinition } from '../types.ts';

const EDGE_STRINGS = ['', ' ', '(invalid[', '🚀'.repeat(32)];
const EDGE_NUMBERS = [0, -1, -100, 150, Number.MAX_SAFE_INTEGER];

interface OpenApiSpec {
  paths?: Record<string, Record<string, OpenApiOperation>>;
}

interface OpenApiOperation {
  parameters?: Array<{ name: string; in: string }>;
  requestBody?: {
    content?: {
      'application/json'?: {
        schema?: {
          properties?: Record<string, { type?: string }>;
        };
      };
    };
  };
}

function isHttpMethod(value: string): value is HttpMethod {
  return ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'].includes(value);
}

function slugifyId(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

async function loadOpenApiSpec(specLocation: string): Promise<OpenApiSpec> {
  if (specLocation.startsWith('http://') || specLocation.startsWith('https://')) {
    const response = await fetch(specLocation, { signal: AbortSignal.timeout(10_000) });
    if (!response.ok) {
      throw new Error(`Failed to fetch OpenAPI spec: HTTP ${response.status}`);
    }
    return (await response.json()) as OpenApiSpec;
  }
  return JSON.parse(fs.readFileSync(path.resolve(specLocation), 'utf8')) as OpenApiSpec;
}

function routesFromOpenApi(spec: OpenApiSpec): RouteDefinition[] {
  const routes: RouteDefinition[] = [];
  for (const [routePath, methods] of Object.entries(spec.paths ?? {})) {
    for (const [rawMethod, operation] of Object.entries(methods)) {
      const method = rawMethod.toUpperCase();
      if (!isHttpMethod(method)) {
        continue;
      }
      const queryParams = (operation.parameters ?? [])
        .filter((param) => param.in === 'query')
        .map((param) => param.name);

      const props = operation.requestBody?.content?.['application/json']?.schema?.properties ?? {};
      const bodyFields: Record<string, string> = {};
      for (const [field, schema] of Object.entries(props)) {
        bodyFields[field] = schema.type ?? 'string';
      }

      routes.push({ method, path: routePath, queryParams, bodyFields });
    }
  }
  return routes;
}

function discoverRoutesFromSource(sourceDir: string): RouteDefinition[] {
  const resolved = path.resolve(sourceDir);
  if (!fs.existsSync(resolved)) {
    return [];
  }

  const files = fs
    .readdirSync(resolved)
    .filter((name) => /\.(js|ts|mjs|cjs)$/.test(name) && !name.includes('.test.'))
    .map((name) => path.join(resolved, name));

  const seen = new Set<string>();
  const routes: RouteDefinition[] = [];
  const patterns = [
    /req\.method === '(GET|POST|PUT|PATCH|DELETE)' && url\.pathname === '([^']+)'/g,
    /\.(get|post|put|patch|delete)\(\s*['"](\/[^'"]*)['"]/gi,
  ];

  for (const file of files) {
    const content = fs.readFileSync(file, 'utf8');
    for (const regex of patterns) {
      let match = regex.exec(content);
      while (match !== null) {
        const method = match[1].toUpperCase();
        const routePath = match[2];
        const key = `${method} ${routePath}`;
        if (isHttpMethod(method) && !seen.has(key)) {
          seen.add(key);
          routes.push({ method, path: routePath });
        }
        match = regex.exec(content);
      }
    }
  }

  return routes;
}

function buildProbesForRoute(route: RouteDefinition): Probe[] {
  const baseId = slugifyId(`${route.method}-${route.path}`);
  const probes: Probe[] = [];

  if (route.method === 'GET' || route.method === 'DELETE') {
    probes.push({
      id: `${baseId}-baseline`,
      method: route.method,
      path: route.path,
      body: null,
      note: 'Baseline reachability check',
    });

    const params = route.queryParams?.length ? route.queryParams : ['q', 'id'];
    for (const param of params) {
      probes.push({
        id: `${baseId}-query-${slugifyId(param)}-regex`,
        method: route.method,
        path: `${route.path}?${encodeURIComponent(param)}=${encodeURIComponent('(invalid[')}`,
        body: null,
        note: `Malformed regex input on query param "${param}"`,
      });
      probes.push({
        id: `${baseId}-query-${slugifyId(param)}-empty`,
        method: route.method,
        path: `${route.path}?${encodeURIComponent(param)}=`,
        body: null,
        note: `Empty value on query param "${param}"`,
      });
    }
    return probes;
  }

  probes.push({
    id: `${baseId}-empty-object`,
    method: route.method,
    path: route.path,
    body: {},
    note: 'Empty JSON object payload',
  });

  const fields = Object.entries(route.bodyFields ?? {});
  if (fields.length === 0) {
    probes.push({
      id: `${baseId}-null-payload`,
      method: route.method,
      path: route.path,
      body: { value: null, name: null, items: 'not-an-array', amount: -1, percent: 150, people: 0 },
      note: 'Generic boundary and type-confusion payload',
    });
    probes.push({
      id: `${baseId}-edge-number`,
      method: route.method,
      path: route.path,
      body: { id: -1, count: 0, total: -50, people: -2, amount: 50, percent: -25, name: 12345 },
      note: 'Generic negative and type-mismatch payload',
    });
    return probes;
  }

  for (const [field, fieldType] of fields) {
    probes.push({
      id: `${baseId}-${slugifyId(field)}-null`,
      method: route.method,
      path: route.path,
      body: { [field]: null },
      note: `Null value for field "${field}"`,
    });

    if (fieldType === 'number' || fieldType === 'integer') {
      for (const value of EDGE_NUMBERS.slice(0, 3)) {
        probes.push({
          id: `${baseId}-${slugifyId(field)}-num-${value}`,
          method: route.method,
          path: route.path,
          body: { [field]: value },
          note: `Boundary number ${value} for field "${field}"`,
        });
      }
    } else if (fieldType === 'array') {
      probes.push({
        id: `${baseId}-${slugifyId(field)}-wrong-type`,
        method: route.method,
        path: route.path,
        body: { [field]: 'not-an-array' },
        note: `String passed where array expected for "${field}"`,
      });
    } else {
      for (const value of EDGE_STRINGS.slice(0, 2)) {
        probes.push({
          id: `${baseId}-${slugifyId(field)}-str-${value.length}`,
          method: route.method,
          path: route.path,
          body: { [field]: value },
          note: `Edge string (len=${value.length}) for field "${field}"`,
        });
      }
    }
  }

  return probes;
}

export interface BuildPlanOptions {
  specPath?: string;
  sourceDir?: string;
}

export async function buildProbePlan(
  options: BuildPlanOptions = {}
): Promise<{ discoveredRoutes: RouteDefinition[]; probes: Probe[] }> {
  let discoveredRoutes: RouteDefinition[] = [];

  if (options.specPath) {
    const spec = await loadOpenApiSpec(options.specPath);
    discoveredRoutes = routesFromOpenApi(spec);
  } else {
    discoveredRoutes = discoverRoutesFromSource(options.sourceDir ?? 'target-app');
  }

  const probes = discoveredRoutes.flatMap((route) => buildProbesForRoute(route));
  return { discoveredRoutes, probes };
}
