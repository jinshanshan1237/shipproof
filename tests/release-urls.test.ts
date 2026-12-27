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

import { checkRepositoryUrls } from '../src/index.js';
const pkg = (o: object) => dir({ 'package.json': JSON.stringify(o) });
describe('checkRepositoryUrls', () => {
  it('accepts https repository objects and git+https URLs', () => {
    expect(checkRepositoryUrls(pkg({
      repository: { type: 'git', url: 'git+https://github.com/a/b.git' },
      homepage: 'https://example.com', bugs: { url: 'https://github.com/a/b/issues' },
    }))).toEqual([]);
  });
  it('flags SSH URLs, invalid URLs and http links', () => {
    expect(checkRepositoryUrls(pkg({ repository: 'git@github.com:a/b.git' }))[0]?.id)
      .toBe('manifest.ssh-repository-url');
    expect(checkRepositoryUrls(pkg({ homepage: 'not a url' }))[0]?.id).toBe('manifest.invalid-url');
    expect(checkRepositoryUrls(pkg({ homepage: 'http://example.com' }))[0])
      .toMatchObject({ id: 'manifest.insecure-url', severity: 'info' });
    expect(checkRepositoryUrls(pkg({ bugs: 42 }))[0]?.id).toBe('manifest.invalid-url');
  });
  it('is silent when fields are absent', () => {
    expect(checkRepositoryUrls(pkg({ name: 'x' }))).toEqual([]);
  });
});
