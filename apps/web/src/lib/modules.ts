import type { ComparisonRow } from './derived';

export interface DriftModule {
  slug: string;
  label: string;
  description: string;
  category: ComparisonRow['category'];
}

export const MODULE_LINKS: DriftModule[] = [
  {
    slug: 'runtime',
    label: 'Runtime',
    description: 'Operating system, kernel, architecture, and language versions',
    category: 'runtime',
  },
  {
    slug: 'container',
    label: 'Containers',
    description: 'Container image references and tags',
    category: 'container',
  },
  {
    slug: 'dependency',
    label: 'Dependencies',
    description: 'Ecosystem package versions across environments',
    category: 'dependency',
  },
  {
    slug: 'config',
    label: 'Configuration',
    description: 'Environment key presence and SHA-256 fingerprints',
    category: 'config',
  },
  {
    slug: 'integrity',
    label: 'Integrity',
    description: 'SHA-256 file integrity manifest digests',
    category: 'integrity',
  },
];

export function getModule(slug: string): DriftModule | undefined {
  return MODULE_LINKS.find((m) => m.slug === slug);
}
