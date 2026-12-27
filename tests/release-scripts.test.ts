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

import { checkScripts } from '../src/index.js';
const pkg = (o: object) => dir({ 'package.json': JSON.stringify(o) });
describe('checkScripts', () => {
  it('passes with test and build scripts', () => {
    expect(checkScripts(pkg({ scripts: { test: 'vitest run', build: 'tsup' } }))).toEqual([]);
  });
  it('warns per missing script', () => {
    expect(checkScripts(pkg({})).map(f => f.id))
      .toEqual(['ci.missing-test-script', 'ci.missing-build-script']);
    expect(checkScripts(pkg({ scripts: { test: 'vitest' } })).map(f => f.id))
      .toEqual(['ci.missing-build-script']);
  });
  it('errors on the npm placeholder test script', () => {
    const f = checkScripts(pkg({ scripts: {
      test: 'echo "Error: no test specified" && exit 1', build: 'tsc' } }));
    expect(f).toHaveLength(1);
    expect(f[0]).toMatchObject({ id: 'ci.placeholder-test-script', severity: 'error' });
  });
});
