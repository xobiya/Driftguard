import { DependencySnapshot, EnvironmentName, EnvironmentSnapshot, EnvKeySnapshot, IntegrityManifest } from '@driftguard/contracts';
export declare const DEFAULT_IGNORE_PATTERNS: string[];
export interface CollectOptions {
    environment: EnvironmentName;
    service: string;
    sourceLabel: string;
    rootDir: string;
    ignorePatterns?: string[];
    envIgnorePatterns?: string[];
    envAllowList?: string[];
}
export declare function sha256Hex(content: string | Buffer): string;
export declare function collectEnvKeys(env?: NodeJS.ProcessEnv, options?: {
    ignorePatterns?: string[];
    allowList?: string[];
}): EnvKeySnapshot[];
export declare function collectNpmDependencies(rootDir: string): DependencySnapshot[];
export declare function computeFileHash(filePath: string): string | null;
export declare function generateDirectoryManifest(rootDir: string, ignorePatterns?: string[]): IntegrityManifest;
export declare function collectSnapshot(options: CollectOptions): EnvironmentSnapshot;
