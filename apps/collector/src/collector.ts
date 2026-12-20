import { createHash, randomUUID } from 'crypto';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import {
  DependencySnapshot,
  EnvironmentName,
  EnvironmentSnapshot,
  EnvKeySnapshot,
  IntegrityManifest,
  matchesAnyGlob,
} from '@driftguard/contracts';

export const DEFAULT_IGNORE_PATTERNS = [
  '.git',
  '.git/**',
  '__pycache__',
  '__pycache__/**',
  '.ipynb_checkpoints',
  '.ipynb_checkpoints/**',
  'node_modules',
  'node_modules/**',
  'dist',
  'dist/**',
  '.next',
  '.next/**',
];

export interface CollectOptions {
  environment: EnvironmentName;
  service: string;
  sourceLabel: string;
  rootDir: string;
  ignorePatterns?: string[];
  envIgnorePatterns?: string[];
  envAllowList?: string[];
}

export function sha256Hex(content: string | Buffer): string {
  return createHash('sha256').update(content).digest('hex');
}

export function collectEnvKeys(
  env: NodeJS.ProcessEnv = process.env,
  options: { ignorePatterns?: string[]; allowList?: string[] } = {},
): EnvKeySnapshot[] {
  const keys = Object.keys(env).sort();
  const results: EnvKeySnapshot[] = [];

  for (const key of keys) {
    if (options.allowList && options.allowList.length > 0 && !options.allowList.includes(key)) {
      continue;
    }
    if (options.ignorePatterns && options.ignorePatterns.length > 0 && matchesAnyGlob(key, options.ignorePatterns)) {
      continue;
    }
    const rawVal = env[key];
    const isSet = rawVal !== undefined && rawVal.length > 0;
    results.push({
      key,
      isSet,
      // Never store raw secret values: only a SHA-256 hex digest
      valueHash: isSet ? sha256Hex(rawVal) : '',
    });
  }
  return results;
}

export function collectNpmDependencies(rootDir: string): DependencySnapshot[] {
  const pkgPath = path.join(rootDir, 'package.json');
  if (!fs.existsSync(pkgPath)) return [];

  try {
    const raw = JSON.parse(fs.readFileSync(pkgPath, 'utf-8')) as {
      dependencies?: Record<string, string>;
      devDependencies?: Record<string, string>;
    };
    const deps: DependencySnapshot[] = [];

    for (const [name, version] of Object.entries(raw.dependencies ?? {})) {
      deps.push({ ecosystem: 'npm', name, version: String(version).replace(/^[\^~]/, ''), isDev: false });
    }
    for (const [name, version] of Object.entries(raw.devDependencies ?? {})) {
      deps.push({ ecosystem: 'npm', name, version: String(version).replace(/^[\^~]/, ''), isDev: true });
    }
    return deps.sort((a, b) => a.name.localeCompare(b.name));
  } catch {
    return [];
  }
}

export function computeFileHash(filePath: string): string | null {
  try {
    const stat = fs.lstatSync(filePath);
    if (!stat.isFile() || stat.isSymbolicLink()) return null;
    const buffer = fs.readFileSync(filePath);
    return sha256Hex(buffer);
  } catch {
    return null;
  }
}

export function generateDirectoryManifest(
  rootDir: string,
  ignorePatterns: string[] = DEFAULT_IGNORE_PATTERNS,
): IntegrityManifest {
  const manifest: IntegrityManifest = {};
  if (!fs.existsSync(rootDir)) return manifest;

  const walk = (currentDir: string) => {
    let entries: fs.Dirent[];
    try {
      entries = fs.readdirSync(currentDir, { withFileTypes: true });
    } catch {
      return;
    }

    for (const entry of entries) {
      const fullPath = path.join(currentDir, entry.name);
      const relPosix = path.relative(rootDir, fullPath).split(path.sep).join('/');
      if (!relPosix || matchesAnyGlob(relPosix, ignorePatterns)) {
        continue;
      }
      if (entry.isSymbolicLink()) continue;
      if (entry.isDirectory()) {
        walk(fullPath);
      } else if (entry.isFile()) {
        const hash = computeFileHash(fullPath);
        if (hash) {
          manifest[relPosix] = hash;
        }
      }
    }
  };

  walk(rootDir);
  return manifest;
}

export function collectSnapshot(options: CollectOptions): EnvironmentSnapshot {
  const ignorePatterns = options.ignorePatterns ?? DEFAULT_IGNORE_PATTERNS;
  const manifest = generateDirectoryManifest(options.rootDir, ignorePatterns);
  const envKeys = collectEnvKeys(process.env, {
    ignorePatterns: options.envIgnorePatterns,
    allowList: options.envAllowList,
  });
  const dependencies = collectNpmDependencies(options.rootDir);

  return {
    id: randomUUID(),
    service: options.service,
    environment: options.environment,
    capturedAt: new Date().toISOString(),
    sourceLabel: options.sourceLabel,
    containers: [],
    envKeys,
    dependencies,
    runtime: {
      os: os.platform(),
      kernel: os.release(),
      architecture: os.arch(),
      nodeVersion: process.versions.node,
    },
    integrityManifest: manifest,
    ignorePatterns,
  };
}
