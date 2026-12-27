import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { runShipProof } from '../src/index.js';

const dirs: string[] = [];
afterEach(() => { while (dirs.length) rmSync(dirs.pop()!, { recursive: true, force: true }); });

describe('release checks wired into runShipProof', () => {
  it('surfaces lockfile/engines/scripts/publish findings in the receipt', () => {
    const d = mkdtempSync(join(tmpdir(), 'shipproof-runner-')); dirs.push(d);
    writeFileSync(join(d, 'package.json'), JSON.stringify({
      name: '@acme/x', version: '1.0.0', description: 'demo package for tests',
      license: 'MIT', repository: 'https://github.com/acme/x',
    }));
    const receipt = runShipProof(d, { skip: ['git', 'security'] });
    const ids = receipt.findings.map((f) => f.id);
    expect(ids).toContain('manifest.missing-lockfile');
    expect(ids).toContain('manifest.missing-engines');
    expect(ids).toContain('manifest.scoped-not-public');
    expect(ids).toContain('ci.missing-test-script');
  });
});
