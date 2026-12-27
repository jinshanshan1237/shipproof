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

import { checkEngines } from '../src/index.js';
const pkg = (o: object) => dir({ 'package.json': JSON.stringify(o) });
describe('checkEngines', () => {
  it('warns when engines.node is missing', () => {
    expect(checkEngines(pkg({ name: 'x' })).map(f => f.id)).toEqual(['manifest.missing-engines']);
  });
  it('accepts common ranges and flags nonsense', () => {
    expect(checkEngines(pkg({ engines: { node: '>=18' } }))).toEqual([]);
    expect(checkEngines(pkg({ engines: { node: '^20.0.0 || >=22' } }))).toEqual([]);
    expect(checkEngines(pkg({ engines: { node: 'latest please' } }))[0]?.id)
      .toBe('manifest.invalid-engines');
  });
  it('validates the packageManager pin', () => {
    expect(checkEngines(pkg({ engines: { node: '>=18' }, packageManager: 'pnpm@9.1.0' }))).toEqual([]);
    expect(checkEngines(pkg({ engines: { node: '>=18' }, packageManager: 'pnpm' }))[0]?.id)
      .toBe('manifest.invalid-package-manager');
  });
  it('is silent without package.json', () => { expect(checkEngines(dir({}))).toEqual([]); });
});
