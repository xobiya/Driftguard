import { DriftCategory, Ecosystem, InspectorGroup } from './schemas';

export interface ParsedVersion {
  major: number;
  minor: number;
  patch: number;
  prerelease: string | null;
  variant: string | null;
  raw: string;
  comparable: boolean;
}

/**
 * Safely parses semver strings and container image tags.
 * Handles:
 * - "18-alpine" -> { major: 18, minor: 0, patch: 0, variant: "alpine", comparable: true }
 * - "v2.12.3-beta.1" -> { major: 2, minor: 12, patch: 3, prerelease: "beta.1", comparable: true }
 * - "sha256:abc12345" -> { major: 0, minor: 0, patch: 0, comparable: false }
 * - "latest" -> { major: 0, minor: 0, patch: 0, comparable: false }
 * - "1.2.3+build.45" -> { major: 1, minor: 2, patch: 3, comparable: true }
 */
export function parseTagVersion(tag: string): ParsedVersion {
  const raw = (tag ?? '').trim();
  if (!raw || raw.toLowerCase() === 'latest' || raw.toLowerCase().startsWith('sha256:')) {
    return {
      major: 0,
      minor: 0,
      patch: 0,
      prerelease: null,
      variant: null,
      raw,
      comparable: false,
    };
  }

  // Strip build metadata (+...) and leading 'v'/'V'
  const withoutBuild = raw.split('+')[0].replace(/^[vV](?=\d)/, '');
  const dashIndex = withoutBuild.indexOf('-');
  const corePart = dashIndex >= 0 ? withoutBuild.slice(0, dashIndex) : withoutBuild;
  const suffixPart = dashIndex >= 0 ? withoutBuild.slice(dashIndex + 1) : null;

  const nums = corePart.match(/\d+/g);
  if (!nums || nums.length === 0) {
    return {
      major: 0,
      minor: 0,
      patch: 0,
      prerelease: null,
      variant: suffixPart,
      raw,
      comparable: false,
    };
  }

  const major = Number.parseInt(nums[0] ?? '0', 10);
  const minor = Number.parseInt(nums[1] ?? '0', 10);
  const patch = Number.parseInt(nums[2] ?? '0', 10);

  let prerelease: string | null = null;
  let variant: string | null = null;

  if (suffixPart) {
    if (/^(alpha|beta|rc|pre|dev|canary|next|nightly)/i.test(suffixPart)) {
      prerelease = suffixPart;
    } else {
      variant = suffixPart;
    }
  }

  return {
    major: Number.isFinite(major) ? major : 0,
    minor: Number.isFinite(minor) ? minor : 0,
    patch: Number.isFinite(patch) ? patch : 0,
    prerelease,
    variant,
    raw,
    comparable: true,
  };
}

/**
 * Returns the [major, minor, patch] tuple matching the notebook's parse_tag_version spec.
 */
export function parseTagVersionTuple(tag: string): [number, number, number] {
  const parsed = parseTagVersion(tag);
  return [parsed.major, parsed.minor, parsed.patch];
}

export function getRemediationCommand(
  ecosystem: Ecosystem | string,
  name: string,
  version: string,
): string {
  switch (ecosystem) {
    case 'npm':
      return `npm install ${name}@${version}`;
    case 'pip':
      return `pip install ${name}==${version}`;
    case 'composer':
      return `composer require ${name}:${version}`;
    default:
      return `${ecosystem} install ${name}==${version}`;
  }
}

export function toInspectorGroup(category: DriftCategory): InspectorGroup {
  switch (category) {
    case 'runtime':
    case 'container':
      return 'runtime';
    case 'dependency':
      return 'dependencies';
    case 'config':
      return 'config';
    case 'integrity':
      return 'integrity';
  }
}

/**
 * Converts a simple glob pattern (*, **, ?) into a safe RegExp without external dependencies.
 */
export function globToRegExp(pattern: string): RegExp {
  const normalized = pattern.replace(/\\/g, '/').trim();
  let regexStr = '^';
  let i = 0;

  while (i < normalized.length) {
    const char = normalized[i];
    if (char === '*') {
      if (normalized[i + 1] === '*') {
        // Handle **/ or trailing **
        if (normalized[i + 2] === '/') {
          regexStr += '(?:.*/)?';
          i += 3;
        } else {
          regexStr += '.*';
          i += 2;
        }
      } else {
        regexStr += '[^/]*';
        i += 1;
      }
    } else if (char === '?') {
      regexStr += '[^/]';
      i += 1;
    } else if ('.+^${}()|[]\\'.includes(char)) {
      regexStr += `\\${char}`;
      i += 1;
    } else {
      regexStr += char;
      i += 1;
    }
  }

  regexStr += '$';
  return new RegExp(regexStr);
}

export function matchesAnyGlob(value: string, patterns: string[]): boolean {
  const normalized = value.replace(/\\/g, '/');
  const basename = normalized.includes('/')
    ? normalized.slice(normalized.lastIndexOf('/') + 1)
    : normalized;
  const parts = normalized.split('/');

  return patterns.some((pattern) => {
    const clean = pattern.trim();
    if (!clean) return false;
    // Exact segment match (e.g., ".git", "__pycache__", "node_modules")
    if (!clean.includes('*') && !clean.includes('?') && !clean.includes('/')) {
      if (parts.includes(clean) || basename === clean) return true;
    }
    const re = globToRegExp(clean);
    return re.test(normalized) || (!clean.includes('/') && re.test(basename));
  });
}

export function computeDriftSummary(items: Array<{ category: DriftCategory; severity: 'CRITICAL' | 'WARNING' | 'INFO' }>) {
  const summary = {
    CRITICAL: 0,
    WARNING: 0,
    INFO: 0,
    total: items.length,
    byCategory: {
      runtime: 0,
      container: 0,
      dependency: 0,
      config: 0,
      integrity: 0,
    },
  };

  for (const item of items) {
    summary[item.severity] += 1;
    summary.byCategory[item.category] += 1;
  }

  return summary;
}
