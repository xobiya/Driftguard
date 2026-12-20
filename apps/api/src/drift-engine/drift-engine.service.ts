import { Injectable } from '@nestjs/common';
import {
  computeDriftSummary,
  DriftItem,
  DriftReportPayload,
  EnvironmentSnapshot,
  getRemediationCommand,
  matchesAnyGlob,
  parseTagVersion,
  Severity,
} from '@driftguard/contracts';

export interface ComputeDriftOptions {
  envIgnorePatterns?: string[];
  fileIgnorePatterns?: string[];
}

const SEVERITY_ORDER: Record<Severity, number> = {
  CRITICAL: 0,
  WARNING: 1,
  INFO: 2,
};

@Injectable()
export class DriftEngineService {
  /**
   * Pure deterministic diff engine consolidating the notebook's DriftEngine
   * with first-class file integrity drift and configurable glob ignore rules.
   */
  computeDrift(
    baseline: EnvironmentSnapshot,
    target: EnvironmentSnapshot,
    options: ComputeDriftOptions = {},
  ): DriftReportPayload {
    const items: DriftItem[] = [];
    const envIgnore = [
      ...(baseline.ignorePatterns ?? []),
      ...(target.ignorePatterns ?? []),
      ...(options.envIgnorePatterns ?? []),
    ];
    const fileIgnore = [
      ...(baseline.ignorePatterns ?? []),
      ...(target.ignorePatterns ?? []),
      ...(options.fileIgnorePatterns ?? []),
    ];

    // 1. Containers diffing
    const baseContainers = new Map(baseline.containers.map((c) => [c.name, c]));
    const targetContainers = new Map(target.containers.map((c) => [c.name, c]));
    const containerNames = Array.from(
      new Set([...baseContainers.keys(), ...targetContainers.keys()]),
    ).sort();

    for (const name of containerNames) {
      const bc = baseContainers.get(name);
      const tc = targetContainers.get(name);

      if (bc && !tc) {
        items.push({
          category: 'container',
          path: `containers.${name}`,
          severity: 'CRITICAL',
          baselineValue: `${bc.image}:${bc.tag}`,
          targetValue: null,
          remediationHint: `Deploy missing container '${name}' using image '${bc.image}:${bc.tag}'.`,
        });
      } else if (!bc && tc) {
        items.push({
          category: 'container',
          path: `containers.${name}`,
          severity: 'INFO',
          baselineValue: null,
          targetValue: `${tc.image}:${tc.tag}`,
          remediationHint: `Verify whether newly introduced container '${name}' is approved.`,
        });
      } else if (bc && tc) {
        if (bc.tag !== tc.tag) {
          const baseVer = parseTagVersion(bc.tag);
          const targetVer = parseTagVersion(tc.tag);
          const severity: Severity =
            baseVer.comparable && targetVer.comparable && baseVer.major !== targetVer.major
              ? 'CRITICAL'
              : 'WARNING';
          items.push({
            category: 'container',
            path: `containers.${name}.tag`,
            severity,
            baselineValue: bc.tag,
            targetValue: tc.tag,
            remediationHint: `Align container image tag for '${name}'. Expected: ${bc.tag}, Found: ${tc.tag}.`,
          });
        }

        const basePorts = [...bc.ports].sort();
        const targetPorts = [...tc.ports].sort();
        if (basePorts.join(',') !== targetPorts.join(',')) {
          items.push({
            category: 'container',
            path: `containers.${name}.ports`,
            severity: 'CRITICAL',
            baselineValue: basePorts,
            targetValue: targetPorts,
            remediationHint: `Investigate unauthorized port modifications for container '${name}'.`,
          });
        }

        if (bc.cpuLimit !== tc.cpuLimit || bc.memoryLimit !== tc.memoryLimit) {
          items.push({
            category: 'container',
            path: `containers.${name}.resources`,
            severity: 'WARNING',
            baselineValue: { cpu: bc.cpuLimit, memory: bc.memoryLimit },
            targetValue: { cpu: tc.cpuLimit, memory: tc.memoryLimit },
            remediationHint: `Align CPU/memory resource limits on '${name}' to match baseline allocation.`,
          });
        }
      }
    }

    // 2. Config / Environment Keys diffing (keys + valueHash only, never raw secret values)
    const baseEnv = new Map(baseline.envKeys.map((e) => [e.key, e]));
    const targetEnv = new Map(target.envKeys.map((e) => [e.key, e]));
    const envKeys = Array.from(new Set([...baseEnv.keys(), ...targetEnv.keys()])).sort();

    for (const key of envKeys) {
      if (envIgnore.length > 0 && matchesAnyGlob(key, envIgnore)) {
        continue;
      }

      const be = baseEnv.get(key);
      const te = targetEnv.get(key);

      if (be && (!te || !te.isSet)) {
        if (be.isSet) {
          items.push({
            category: 'config',
            path: `envKeys.${key}`,
            severity: 'CRITICAL',
            baselineValue: 'isSet=true',
            targetValue: te ? 'isSet=false' : null,
            remediationHint: `Supply missing configuration key '${key}' via secret manager or deployment manifest.`,
          });
        }
      } else if (!be && te) {
        items.push({
          category: 'config',
          path: `envKeys.${key}`,
          severity: 'INFO',
          baselineValue: null,
          targetValue: te.isSet ? 'isSet=true' : 'isSet=false',
          remediationHint: `Document newly introduced environment key '${key}' in the baseline manifest.`,
        });
      } else if (be && te && be.valueHash !== te.valueHash) {
        items.push({
          category: 'config',
          path: `envKeys.${key}.valueHash`,
          severity: 'WARNING',
          baselineValue: be.valueHash ? `${be.valueHash.slice(0, 8)}...` : 'empty',
          targetValue: te.valueHash ? `${te.valueHash.slice(0, 8)}...` : 'empty',
          remediationHint: `Verify hashed value for '${key}' matches the approved environment configuration.`,
        });
      }
    }

    // 3. Package Dependencies diffing
    const baseDeps = new Map(baseline.dependencies.map((d) => [`${d.ecosystem}:${d.name}`, d]));
    const targetDeps = new Map(target.dependencies.map((d) => [`${d.ecosystem}:${d.name}`, d]));
    const depKeys = Array.from(new Set([...baseDeps.keys(), ...targetDeps.keys()])).sort();

    for (const dkey of depKeys) {
      const bd = baseDeps.get(dkey);
      const td = targetDeps.get(dkey);

      if (bd && !td) {
        items.push({
          category: 'dependency',
          path: `dependencies.${dkey}`,
          severity: 'CRITICAL',
          baselineValue: bd.version,
          targetValue: null,
          remediationHint: getRemediationCommand(bd.ecosystem, bd.name, bd.version),
        });
      } else if (!bd && td) {
        items.push({
          category: 'dependency',
          path: `dependencies.${dkey}`,
          severity: 'INFO',
          baselineValue: null,
          targetValue: td.version,
          remediationHint: `Review necessity of newly added package '${td.name}' (${td.version}) in ${td.ecosystem}.`,
        });
      } else if (bd && td && bd.version !== td.version) {
        const baseVer = parseTagVersion(bd.version);
        const targetVer = parseTagVersion(td.version);
        const severity: Severity =
          baseVer.comparable && targetVer.comparable && baseVer.major !== targetVer.major
            ? 'CRITICAL'
            : 'WARNING';
        items.push({
          category: 'dependency',
          path: `dependencies.${dkey}.version`,
          severity,
          baselineValue: bd.version,
          targetValue: td.version,
          remediationHint: getRemediationCommand(bd.ecosystem, bd.name, bd.version),
        });
      }
    }

    // 4. Runtime / OS diffing
    const br = baseline.runtime;
    const tr = target.runtime;

    if (br.os !== tr.os) {
      items.push({
        category: 'runtime',
        path: 'runtime.os',
        severity: 'CRITICAL',
        baselineValue: br.os,
        targetValue: tr.os,
        remediationHint: 'Align operating system across baseline and target environments.',
      });
    }

    if (br.kernel && tr.kernel && br.kernel !== tr.kernel) {
      items.push({
        category: 'runtime',
        path: 'runtime.kernel',
        severity: 'INFO',
        baselineValue: br.kernel,
        targetValue: tr.kernel,
        remediationHint: `Verify kernel difference (${br.kernel} vs ${tr.kernel}) is expected for this host.`,
      });
    }

    const runtimeChecks: Array<{
      field: 'nodeVersion' | 'pythonVersion' | 'phpVersion' | 'dockerVersion';
      label: string;
    }> = [
      { field: 'nodeVersion', label: 'Node.js runtime' },
      { field: 'pythonVersion', label: 'Python runtime' },
      { field: 'phpVersion', label: 'PHP runtime' },
      { field: 'dockerVersion', label: 'Docker engine' },
    ];

    for (const check of runtimeChecks) {
      const bv = br[check.field];
      const tv = tr[check.field];
      if (bv && bv !== tv) {
        items.push({
          category: 'runtime',
          path: `runtime.${check.field}`,
          severity: 'WARNING',
          baselineValue: bv,
          targetValue: tv ?? null,
          remediationHint: `Synchronize ${check.label} version to '${bv}' to prevent runtime drift.`,
        });
      }
    }

    // 5. File Integrity Manifest diffing (first-class category)
    const baseManifest = baseline.integrityManifest ?? {};
    const targetManifest = target.integrityManifest ?? {};
    const allFiles = Array.from(
      new Set([...Object.keys(baseManifest), ...Object.keys(targetManifest)]),
    ).sort();

    for (const filePath of allFiles) {
      if (fileIgnore.length > 0 && matchesAnyGlob(filePath, fileIgnore)) {
        continue;
      }

      const baseHash = baseManifest[filePath];
      const targetHash = targetManifest[filePath];

      if (baseHash && !targetHash) {
        items.push({
          category: 'integrity',
          path: `integrity.${filePath}`,
          severity: 'CRITICAL',
          baselineValue: `${baseHash.slice(0, 12)}...`,
          targetValue: null,
          remediationHint: `Restore missing integrity-tracked file '${filePath}' from the verified release artifact.`,
        });
      } else if (!baseHash && targetHash) {
        items.push({
          category: 'integrity',
          path: `integrity.${filePath}`,
          severity: 'WARNING',
          baselineValue: null,
          targetValue: `${targetHash.slice(0, 12)}...`,
          remediationHint: `Inspect unexpected file '${filePath}' added to the integrity-monitored directory.`,
        });
      } else if (baseHash && targetHash && baseHash !== targetHash) {
        items.push({
          category: 'integrity',
          path: `integrity.${filePath}`,
          severity: 'CRITICAL',
          baselineValue: `${baseHash.slice(0, 12)}...`,
          targetValue: `${targetHash.slice(0, 12)}...`,
          remediationHint: `SHA-256 mismatch on '${filePath}'. Rebuild from signed source and investigate tampering.`,
        });
      }
    }

    // Deterministic ordering
    items.sort((a, b) => {
      const sevDiff = SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity];
      if (sevDiff !== 0) return sevDiff;
      const catDiff = a.category.localeCompare(b.category);
      if (catDiff !== 0) return catDiff;
      return a.path.localeCompare(b.path);
    });

    return {
      baselineId: baseline.id,
      targetId: target.id,
      service: target.service,
      baselineEnv: baseline.environment,
      targetEnv: target.environment,
      comparedAt: new Date().toISOString(),
      summary: computeDriftSummary(items),
      items,
    };
  }
}
