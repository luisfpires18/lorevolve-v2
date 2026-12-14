import { describe, expect, it } from 'vitest';
import { findGovernanceChanges } from './gate-integrity';

const pkg = { scripts: { lint: 'eslint --max-warnings=0 .' }, dependencies: { next: '16.5.1' } };
const check = (
  files: Parameters<typeof findGovernanceChanges>[0]['files'],
  headPackage: Record<string, unknown> = pkg,
) => findGovernanceChanges({ files, basePackage: pkg, headPackage });

describe('gate integrity', () => {
  it('passes a feature change with no governance impact', () => {
    const files = [{ filename: 'src/modules/account/profile.ts', patch: '+export const x = 1;' }];
    expect(check(files, { ...pkg, dependencies: { next: '16.5.1', zod: '4.0.0' } })).toEqual([]);
  });

  it.each([
    'eslint.config.mjs',
    '.dependency-cruiser.cjs',
    'knip.json',
    '.github/workflows/ci.yml',
    'tooling/eslint-rules/function-size.mjs',
    'cloudflare.config.ts',
    'pnpm-workspace.yaml',
  ])('flags a change to %s', (filename) => {
    expect(check([{ filename, patch: '+x' }])).toEqual([`protected file changed: ${filename}`]);
  });

  it('flags renaming a protected file away', () => {
    const files = [{ filename: 'old-eslint.mjs', previous_filename: 'eslint.config.mjs' }];
    expect(check(files)).toHaveLength(1);
  });

  it.each([
    '// eslint-disable-next-line complexity -- x',
    '// @ts-expect-error',
    '/* eslint-disable */',
  ])('flags an added suppression: %s', (line) => {
    const files = [{ filename: 'src/ui/a.ts', patch: `@@ -1 +1 @@\n+${line}` }];
    expect(check(files)).toEqual(['suppression added: src/ui/a.ts']);
  });

  it('ignores a removed suppression', () => {
    const files = [{ filename: 'src/ui/a.ts', patch: '-// eslint-disable-next-line x -- y' }];
    expect(check(files)).toEqual([]);
  });

  it('flags weakened package scripts', () => {
    const weakened = { ...pkg, scripts: { lint: 'eslint .' } };
    expect(check([], weakened)).toEqual(['package.json "scripts" changed']);
  });
});
