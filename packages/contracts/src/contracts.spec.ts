import { describe, expect, it } from 'vitest';
import {
  EnvKeySchema,
  getRemediationCommand,
  matchesAnyGlob,
  parseTagVersion,
  parseTagVersionTuple,
} from './index';

describe('@driftguard/contracts', () => {
  it('handles container tag and semver parsing edge cases', () => {
    expect(parseTagVersionTuple('18-alpine')).toEqual([18, 0, 0]);
    expect(parseTagVersionTuple('v2.12.3-beta')).toEqual([2, 12, 3]);
    expect(parseTagVersionTuple('sha256:abc12345')).toEqual([0, 0, 0]);
    expect(parseTagVersionTuple('latest')).toEqual([0, 0, 0]);
    expect(parseTagVersionTuple('1.2.3+build.45')).toEqual([1, 2, 3]);

    expect(parseTagVersion('18-alpine').variant).toBe('alpine');
    expect(parseTagVersion('v2.12.3-beta.1').prerelease).toBe('beta.1');
    expect(parseTagVersion('sha256:abc12345').comparable).toBe(false);
    expect(parseTagVersion('latest').comparable).toBe(false);
  });

  it('generates ecosystem-specific remediation commands', () => {
    expect(getRemediationCommand('npm', 'lodash', '4.17.21')).toBe('npm install lodash@4.17.21');
    expect(getRemediationCommand('pip', 'pandas', '2.2.0')).toBe('pip install pandas==2.2.0');
    expect(getRemediationCommand('composer', 'symfony', '6.0')).toBe(
      'composer require symfony:6.0',
    );
  });

  it('matches glob ignore patterns for files and env keys', () => {
    expect(matchesAnyGlob('.git/config', ['.git/**'])).toBe(true);
    expect(matchesAnyGlob('src/__pycache__/app.pyc', ['__pycache__'])).toBe(true);
    expect(matchesAnyGlob('logs/debug.log', ['*.log'])).toBe(true);
    expect(matchesAnyGlob('DEBUG_TRACE_ID', ['DEBUG_*'])).toBe(true);
    expect(matchesAnyGlob('DATABASE_URL', ['DEBUG_*', 'OTEL_*'])).toBe(false);
  });

  it('rejects raw secret values in EnvKeySchema (strict mode + SHA-256 hash only)', () => {
    const valid = EnvKeySchema.safeParse({
      key: 'DATABASE_URL',
      isSet: true,
      valueHash: 'a'.repeat(64),
    });
    expect(valid.success).toBe(true);

    const withSecret = EnvKeySchema.safeParse({
      key: 'DATABASE_URL',
      isSet: true,
      valueHash: 'a'.repeat(64),
      value: 'postgres://super-secret',
    });
    expect(withSecret.success).toBe(false);

    const nonHash = EnvKeySchema.safeParse({
      key: 'API_KEY',
      isSet: true,
      valueHash: 'plaintext-secret',
    });
    expect(nonHash.success).toBe(false);
  });
});
