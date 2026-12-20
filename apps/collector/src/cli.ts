#!/usr/bin/env node
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { EnvironmentName } from '@driftguard/contracts';
import { collectSnapshot, DEFAULT_IGNORE_PATTERNS } from './collector';

function getArg(flag: string): string | undefined {
  const idx = process.argv.indexOf(flag);
  if (idx >= 0 && idx + 1 < process.argv.length) {
    return process.argv[idx + 1];
  }
  return undefined;
}

function hasFlag(flag: string): boolean {
  return process.argv.includes(flag);
}

async function main() {
  const env = (getArg('--env') ?? 'dev') as EnvironmentName;
  const service = getArg('--service') ?? 'default';
  const sourceLabel = getArg('--label') ?? os.hostname();
  const rootDir = path.resolve(getArg('--dir') ?? process.cwd());
  const outFile = getArg('--out');
  const rawApiUrl = getArg('--api-url')?.replace(/\/+$/, '');
  const apiUrl = rawApiUrl
    ? rawApiUrl.endsWith('/api')
      ? rawApiUrl
      : `${rawApiUrl}/api`
    : undefined;
  const apiKey = getArg('--api-key') ?? process.env.DRIFTGUARD_API_KEY;
  const evaluate = hasFlag('--evaluate');
  const ignoreEnvRaw = getArg('--ignore-env');
  const allowEnvRaw = getArg('--allow-env');
  const ignoreFileRaw = getArg('--ignore-files');

  const snapshot = collectSnapshot({
    environment: env,
    service,
    sourceLabel,
    rootDir,
    envIgnorePatterns: ignoreEnvRaw ? ignoreEnvRaw.split(',').map((s) => s.trim()) : [],
    envAllowList: allowEnvRaw ? allowEnvRaw.split(',').map((s) => s.trim()) : undefined,
    ignorePatterns: ignoreFileRaw
      ? [...DEFAULT_IGNORE_PATTERNS, ...ignoreFileRaw.split(',').map((s) => s.trim())]
      : DEFAULT_IGNORE_PATTERNS,
  });

  if (outFile) {
    fs.writeFileSync(path.resolve(outFile), JSON.stringify(snapshot, null, 2), 'utf-8');
    console.log(`Snapshot written to ${outFile}`);
  }

  if (apiUrl) {
    const headers: Record<string, string> = { 'content-type': 'application/json' };
    if (apiKey) headers['x-api-key'] = apiKey;

    const ingestRes = await fetch(`${apiUrl}/snapshots`, {
      method: 'POST',
      headers,
      body: JSON.stringify(snapshot),
    });

    if (!ingestRes.ok) {
      const text = await ingestRes.text();
      console.error(`Failed to ingest snapshot (${ingestRes.status}): ${text}`);
      process.exit(1);
    }

    const ingested = (await ingestRes.json()) as { id: string };
    console.log(`Ingested snapshot id=${ingested.id} service=${service} env=${env}`);

    if (evaluate) {
      const gateRes = await fetch(`${apiUrl}/gate/evaluate`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          targetId: ingested.id,
          service,
          environment: 'prod',
          dispatchWebhook: hasFlag('--webhook'),
        }),
      });
      const gateBody = (await gateRes.json()) as {
        evaluation?: { decision: string; message: string };
      };
      if (!gateRes.ok) {
        console.error(`Gate evaluation failed (${gateRes.status}):`, JSON.stringify(gateBody));
        process.exit(1);
      }
      const decision = gateBody.evaluation?.decision ?? 'UNKNOWN';
      console.log(`Gate Decision: ${decision} — ${gateBody.evaluation?.message ?? ''}`);
      if (decision === 'BLOCK') {
        process.exit(2);
      }
    }
    return;
  }

  if (!outFile) {
    console.log(JSON.stringify(snapshot, null, 2));
  }
}

main().catch((err) => {
  console.error('driftguard-agent error:', err);
  process.exit(1);
});
