import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
const dirs: string[] = [];
function dir(files: Record<string, string>): string {
  const d = mkdtempSync(join(tmpdir(), 'shipproof-release-')); dirs.push(d);
  for (const [name, content] of Object.entries(files)) writeFileSync(join(d, name), content);
  return d;
}
afterEach(() => { while (dirs.length) rmSync(dirs.pop()!, { recursive: true, force: true }); });

import { checkLockfile } from '../src/index.js';
describe('checkLockfile', () => {
  it('warns when package.json has no lockfile', () => {
    const f = checkLockfile(dir({ 'package.json': '{}' }));
    expect(f.map(x => x.id)).toEqual(['manifest.missing-lockfile']);
  });
  it('passes with exactly one lockfile and flags several', () => {
    expect(checkLockfile(dir({ 'package.json': '{}', 'package-lock.json': '{}' }))).toEqual([]);
    const f = checkLockfile(dir({ 'package.json': '{}', 'package-lock.json': '{}', 'yarn.lock': '' }));
    expect(f[0]?.id).toBe('manifest.multiple-lockfiles');
    expect(f[0]?.message).toContain('yarn.lock');
  });
  it('checks composer.lock and stays silent without manifests', () => {
    expect(checkLockfile(dir({ 'composer.json': '{}' }))[0]?.id).toBe('manifest.missing-composer-lock');
    expect(checkLockfile(dir({ 'composer.json': '{}', 'composer.lock': '{}' }))).toEqual([]);
    expect(checkLockfile(dir({}))).toEqual([]);
  });
});
