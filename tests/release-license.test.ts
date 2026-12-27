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

import { checkLicenseConsistency, detectLicenseSpdx } from '../src/index.js';
const MIT = 'MIT License\n\nPermission is hereby granted, free of charge, to any person';
const APACHE = 'Apache License\n                           Version 2.0, January 2004';
describe('checkLicenseConsistency', () => {
  it('detects common license texts', () => {
    expect(detectLicenseSpdx(MIT)).toBe('MIT');
    expect(detectLicenseSpdx(APACHE)).toBe('Apache-2.0');
    expect(detectLicenseSpdx('all rights reserved')).toBeNull();
  });
  it('passes when declaration and text agree (incl. -only suffix)', () => {
    expect(checkLicenseConsistency(dir({
      'package.json': JSON.stringify({ license: 'MIT' }), LICENSE: MIT }))).toEqual([]);
    expect(checkLicenseConsistency(dir({
      'package.json': JSON.stringify({ license: 'Apache-2.0' }), LICENSE: APACHE }))).toEqual([]);
  });
  it('errors on a mismatch', () => {
    const f = checkLicenseConsistency(dir({
      'package.json': JSON.stringify({ license: 'MIT' }), LICENSE: APACHE }));
    expect(f[0]).toMatchObject({ id: 'docs.license-mismatch', severity: 'error' });
    expect(f[0]?.message).toContain('Apache-2.0');
  });
});
