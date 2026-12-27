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
