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

import { checkPublishConfig } from '../src/index.js';
const pkg = (o: object) => dir({ 'package.json': JSON.stringify(o) });
describe('checkPublishConfig', () => {
  it('passes a public scoped package with an allowlist', () => {
    expect(checkPublishConfig(pkg({ name: '@acme/x',
      publishConfig: { access: 'public' }, files: ['dist'] }))).toEqual([]);
  });
  it('warns on scoped-not-public and missing allowlist', () => {
    expect(checkPublishConfig(pkg({ name: '@acme/x', files: ['dist'] })).map(f => f.id))
      .toEqual(['manifest.scoped-not-public']);
    expect(checkPublishConfig(pkg({ name: 'x' })).map(f => f.id))
      .toEqual(['manifest.missing-files-allowlist']);
  });
  it('errors when the allowlist leaks secrets or source', () => {
    const f = checkPublishConfig(pkg({ name: 'x', files: ['dist', '.env', 'src'] }));
    expect(f.map(x => x.id)).toEqual(['security.risky-files-entry', 'security.risky-files-entry']);
    expect(f[0]?.severity).toBe('error');
  });
  it('skips private packages entirely', () => {
    expect(checkPublishConfig(pkg({ name: '@acme/x', private: true }))).toEqual([]);
  });
});
