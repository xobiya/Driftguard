"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.DEFAULT_IGNORE_PATTERNS = void 0;
exports.sha256Hex = sha256Hex;
exports.collectEnvKeys = collectEnvKeys;
exports.collectNpmDependencies = collectNpmDependencies;
exports.computeFileHash = computeFileHash;
exports.generateDirectoryManifest = generateDirectoryManifest;
exports.collectSnapshot = collectSnapshot;
const crypto_1 = require("crypto");
const fs = __importStar(require("fs"));
const os = __importStar(require("os"));
const path = __importStar(require("path"));
const contracts_1 = require("@driftguard/contracts");
exports.DEFAULT_IGNORE_PATTERNS = [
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
function sha256Hex(content) {
    return (0, crypto_1.createHash)('sha256').update(content).digest('hex');
}
function collectEnvKeys(env = process.env, options = {}) {
    const keys = Object.keys(env).sort();
    const results = [];
    for (const key of keys) {
        if (options.allowList && options.allowList.length > 0 && !options.allowList.includes(key)) {
            continue;
        }
        if (options.ignorePatterns && options.ignorePatterns.length > 0 && (0, contracts_1.matchesAnyGlob)(key, options.ignorePatterns)) {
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
function collectNpmDependencies(rootDir) {
    const pkgPath = path.join(rootDir, 'package.json');
    if (!fs.existsSync(pkgPath))
        return [];
    try {
        const raw = JSON.parse(fs.readFileSync(pkgPath, 'utf-8'));
        const deps = [];
        for (const [name, version] of Object.entries(raw.dependencies ?? {})) {
            deps.push({ ecosystem: 'npm', name, version: String(version).replace(/^[\^~]/, ''), isDev: false });
        }
        for (const [name, version] of Object.entries(raw.devDependencies ?? {})) {
            deps.push({ ecosystem: 'npm', name, version: String(version).replace(/^[\^~]/, ''), isDev: true });
        }
        return deps.sort((a, b) => a.name.localeCompare(b.name));
    }
    catch {
        return [];
    }
}
function computeFileHash(filePath) {
    try {
        const stat = fs.lstatSync(filePath);
        if (!stat.isFile() || stat.isSymbolicLink())
            return null;
        const buffer = fs.readFileSync(filePath);
        return sha256Hex(buffer);
    }
    catch {
        return null;
    }
}
function generateDirectoryManifest(rootDir, ignorePatterns = exports.DEFAULT_IGNORE_PATTERNS) {
    const manifest = {};
    if (!fs.existsSync(rootDir))
        return manifest;
    const walk = (currentDir) => {
        let entries;
        try {
            entries = fs.readdirSync(currentDir, { withFileTypes: true });
        }
        catch {
            return;
        }
        for (const entry of entries) {
            const fullPath = path.join(currentDir, entry.name);
            const relPosix = path.relative(rootDir, fullPath).split(path.sep).join('/');
            if (!relPosix || (0, contracts_1.matchesAnyGlob)(relPosix, ignorePatterns)) {
                continue;
            }
            if (entry.isSymbolicLink())
                continue;
            if (entry.isDirectory()) {
                walk(fullPath);
            }
            else if (entry.isFile()) {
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
function collectSnapshot(options) {
    const ignorePatterns = options.ignorePatterns ?? exports.DEFAULT_IGNORE_PATTERNS;
    const manifest = generateDirectoryManifest(options.rootDir, ignorePatterns);
    const envKeys = collectEnvKeys(process.env, {
        ignorePatterns: options.envIgnorePatterns,
        allowList: options.envAllowList,
    });
    const dependencies = collectNpmDependencies(options.rootDir);
    return {
        id: (0, crypto_1.randomUUID)(),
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
//# sourceMappingURL=collector.js.map