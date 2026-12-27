import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { readJsonSafe } from '../fs-utils.js';
import type { Finding } from '../types.js';

interface Pkg {
  name?: unknown; private?: unknown; files?: unknown; scripts?: unknown;
  engines?: unknown; publishConfig?: unknown; repository?: unknown;
  homepage?: unknown; bugs?: unknown; license?: unknown; packageManager?: unknown;
}
function readPkg(targetDir: string): Pkg | null {
  const p = join(targetDir, 'package.json');
  if (!existsSync(p)) return null;
  return readJsonSafe<Pkg>(p).data;
}

const LOCKFILES = ['package-lock.json', 'yarn.lock', 'pnpm-lock.yaml', 'bun.lockb', 'bun.lock'];

/**
 * A published package should ship from a reproducible install: warn when
 * package.json has no lockfile, when several package managers' lockfiles
 * coexist (stale one will drift), and when composer.json has no composer.lock.
 */
export function checkLockfile(targetDir: string): Finding[] {
  const findings: Finding[] = [];
  const present = LOCKFILES.filter((f) => existsSync(join(targetDir, f)));
  if (existsSync(join(targetDir, 'package.json'))) {
    if (present.length === 0) {
      findings.push({ id: 'manifest.missing-lockfile', check: 'manifest', severity: 'warn',
        file: 'package.json',
        message: 'package.json exists but no lockfile (package-lock.json / yarn.lock / pnpm-lock.yaml / bun.lock) was found.',
        fixHint: 'Commit a lockfile so CI and releases install identical dependency versions.' });
    } else if (present.length > 1) {
      findings.push({ id: 'manifest.multiple-lockfiles', check: 'manifest', severity: 'warn',
        message: `Multiple lockfiles found (${present.join(', ')}); the unused ones will drift out of date.`,
        fixHint: 'Keep only the lockfile of the package manager you actually use.' });
    }
  }
  if (existsSync(join(targetDir, 'composer.json')) && !existsSync(join(targetDir, 'composer.lock'))) {
    findings.push({ id: 'manifest.missing-composer-lock', check: 'manifest', severity: 'warn',
      file: 'composer.json',
      message: 'composer.json exists but composer.lock is missing.',
      fixHint: 'Run `composer install` and commit composer.lock for reproducible PHP installs.' });
  }
  return findings;
}

const KNOWN_PACKAGE_MANAGERS = ['npm', 'yarn', 'pnpm', 'bun'];

/**
 * Consumers need to know which Node versions a package supports: warn when
 * `engines.node` is absent or unparsable, and when `packageManager` names
 * a manager/version pin that cannot be understood by Corepack.
 */
export function checkEngines(targetDir: string): Finding[] {
  const pkg = readPkg(targetDir);
  if (!pkg) return [];
  const findings: Finding[] = [];
  const engines = (pkg.engines && typeof pkg.engines === 'object')
    ? pkg.engines as Record<string, unknown> : undefined;
  const node = engines?.node;
  if (typeof node !== 'string' || !node.trim()) {
    findings.push({ id: 'manifest.missing-engines', check: 'manifest', severity: 'warn',
      file: 'package.json',
      message: 'package.json does not declare "engines.node".',
      fixHint: 'Declare the supported range, e.g. "engines": { "node": ">=18" }.' });
  } else if (!/^(>=?|<=?|\^|~|=)?\s*v?\d+(\.\d+){0,2}(\s*(\|\||-)\s*(>=?|<=?|\^|~|=)?\s*v?\d+(\.\d+){0,2})*$/.test(node.trim())
      && node.trim() !== '*') {
    findings.push({ id: 'manifest.invalid-engines', check: 'manifest', severity: 'warn',
      file: 'package.json',
      message: `"engines.node" value "${node}" does not look like a semver range.`,
      fixHint: 'Use a range such as ">=18", "^20.0.0" or "18.x" style bounds npm understands.' });
  }
  if (pkg.packageManager !== undefined) {
    const pm = typeof pkg.packageManager === 'string' ? pkg.packageManager : '';
    const m = /^([a-z]+)@(\d+\.\d+\.\d+.*)$/.exec(pm.trim());
    if (!m || !KNOWN_PACKAGE_MANAGERS.includes(m[1] ?? '')) {
      findings.push({ id: 'manifest.invalid-package-manager', check: 'manifest', severity: 'warn',
        file: 'package.json',
        message: `"packageManager" value "${String(pkg.packageManager)}" is not a known "<manager>@<version>" pin.`,
        fixHint: 'Use e.g. "packageManager": "pnpm@9.0.0" so Corepack can provision it.' });
    }
  }
  return findings;
}

const RELEASE_SCRIPTS = ['test', 'build'] as const;

/**
 * A releasable package needs a test command CI can run and (for compiled
 * packages) a build command. Also flags placeholder scripts npm generates
 * (`echo "Error: no test specified"`) that always fail.
 */
export function checkScripts(targetDir: string): Finding[] {
  const pkg = readPkg(targetDir);
  if (!pkg) return [];
  const scripts = (pkg.scripts && typeof pkg.scripts === 'object')
    ? pkg.scripts as Record<string, unknown> : {};
  const findings: Finding[] = [];
  for (const name of RELEASE_SCRIPTS) {
    const value = scripts[name];
    if (typeof value !== 'string' || !value.trim()) {
      findings.push({ id: `ci.missing-${name}-script`, check: 'ci', severity: 'warn',
        file: 'package.json',
        message: `package.json has no "${name}" script.`,
        fixHint: name === 'test'
          ? 'Add a "test" script so CI can verify the package before release.'
          : 'Add a "build" script that produces the published artifacts.' });
    } else if (/no test specified/i.test(value)) {
      findings.push({ id: 'ci.placeholder-test-script', check: 'ci', severity: 'error',
        file: 'package.json',
        message: 'The "test" script is still the npm placeholder that always fails.',
        fixHint: 'Replace it with your real test runner command.' });
    }
  }
  return findings;
}

function urlOf(value: unknown): string | null {
  if (typeof value === 'string') return value;
  if (value && typeof value === 'object') {
    const url = (value as Record<string, unknown>).url;
    if (typeof url === 'string') return url;
  }
  return null;
}

/**
 * npm renders repository/homepage/bugs links on the package page; broken
 * or non-HTTPS values (or a git SSH URL consumers cannot open) erode
 * trust and break provenance tooling.
 */
export function checkRepositoryUrls(targetDir: string): Finding[] {
  const pkg = readPkg(targetDir);
  if (!pkg) return [];
  const findings: Finding[] = [];
  const fields: Array<[string, unknown]> = [
    ['repository', pkg.repository], ['homepage', pkg.homepage], ['bugs', pkg.bugs],
  ];
  for (const [field, value] of fields) {
    if (value === undefined) continue;
    const raw = urlOf(value);
    if (!raw || !raw.trim()) {
      findings.push({ id: 'manifest.invalid-url', check: 'manifest', severity: 'warn',
        file: 'package.json',
        message: `"${field}" does not contain a URL string.`,
        fixHint: `Set "${field}" to a full https:// URL.` });
      continue;
    }
    const url = raw.trim().replace(/^git\+/, '');
    if (/^git@[^:]+:/.test(url) || url.startsWith('ssh://')) {
      findings.push({ id: 'manifest.ssh-repository-url', check: 'manifest', severity: 'warn',
        file: 'package.json',
        message: `"${field}" uses an SSH git URL ("${raw}") that package consumers cannot open in a browser.`,
        fixHint: 'Use the https:// clone URL; npm derives the web link from it.' });
      continue;
    }
    let parsed: URL | null = null;
    try { parsed = new URL(url); } catch { parsed = null; }
    if (!parsed || (parsed.protocol !== 'https:' && parsed.protocol !== 'http:')) {
      findings.push({ id: 'manifest.invalid-url', check: 'manifest', severity: 'warn',
        file: 'package.json',
        message: `"${field}" value "${raw}" is not a valid http(s) URL.`,
        fixHint: `Set "${field}" to a full https:// URL.` });
    } else if (parsed.protocol === 'http:') {
      findings.push({ id: 'manifest.insecure-url', check: 'manifest', severity: 'info',
        file: 'package.json',
        message: `"${field}" uses http:// instead of https://.`,
        fixHint: 'Switch the link to https://.' });
    }
  }
  return findings;
}
