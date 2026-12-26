// Proves the quality gates reject what AGENTS.md forbids. Fixtures live in tooling/fixtures.
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { createRequire } from 'node:module';
import { cruise, type IConfiguration } from 'dependency-cruiser';
import { ESLint } from 'eslint';
import tseslint from 'typescript-eslint';
import { beforeAll, describe, expect, it } from 'vitest';

const root = path.resolve(import.meta.dirname, '..');
const depConfig = createRequire(import.meta.url)('../.dependency-cruiser.cjs') as IConfiguration;

it('loads shared dev helpers under native Node without the Playwright transformer', () => {
  execFileSync(
    process.execPath,
    [
      '--input-type=module',
      '-e',
      "import './character-journey.helpers.ts'; import './reference-journey.helpers.ts'; import './tooling/dev-extended.mjs';",
    ],
    { cwd: root },
  );
});

async function dependencyViolations(tree: 'bad' | 'good'): Promise<string[]> {
  const result = await cruise(['src'], {
    baseDir: path.join(root, 'tooling/fixtures', tree),
    validate: true,
    ruleSet: { forbidden: depConfig.forbidden ?? [] },
    doNotFollow: { path: 'node_modules' },
    tsPreCompilationDeps: true,
  });
  if (typeof result.output === 'string') throw new Error('unexpected string output');
  return result.output.summary.violations.map((v) => `${v.rule.name} ${v.from} -> ${v.to}`);
}

describe('dependency rules', () => {
  let found: string[];
  beforeAll(async () => {
    found = await dependencyViolations('bad');
  });

  const cases: [rule: string, from: string][] = [
    ['mcp-not-to-database', 'src/modules/universe/mcp-tools.ts'],
    ['schema-owner-private', 'src/modules/universe/mcp-tools.ts'],
    ['routes-not-to-database', 'src/app/query.ts'],
    ['schema-owner-private', 'src/modules/universe/leak.ts'],
    ['schema-owner-private', 'src/modules/universe/faction-leak.ts'],
    ['no-circular', 'src/modules/account/a.ts'],
    ['ui-not-to-modules', 'src/ui/label.ts'],
    ['unapproved-module', 'src/modules/billing/index.ts'],
    ['module-internals-private', 'src/app/page.ts'],
    ['routes-not-to-platform', 'src/app/page.ts'],
    // widget.client.tsx -> format.ts -> platform/db.ts: transitive.
    ['client-not-to-server', 'src/modules/account/widget.client.tsx'],
    ['client-not-to-server', 'src/ui/form.client.tsx'],
    // list.client.tsx -> view.ts -> schema.ts: own-module schema, transitive.
    ['client-not-to-server', 'src/modules/account/list.client.tsx'],
    // A client component may not import a 'use server' file; actions arrive as props.
    ['client-not-to-server', 'src/app/rename.client.tsx'],
    // actions.ts with no server imports of its own: the action file itself is server-only.
    ['client-not-to-server', 'src/app/standalone/ping.client.tsx'],
    // index.ts -> labels.ts -> schema.ts: indirect schema exposure.
    ['public-index-client-safe', 'src/modules/account/index.ts'],
    ['cross-module-public-contract', 'src/modules/billing/leak.ts'],
    ['schema-owner-private', 'src/modules/billing/leak.ts'],
    ['schema-not-outside-modules', 'src/app/admin.ts'],
    ['schema-not-in-public-contract', 'src/modules/account/server.ts'],
    ['to-unapproved-module', 'src/app/billing-link.ts'],
    ['platform-is-lowest', 'src/platform/bad.ts'],
    ['nothing-imports-routes', 'src/platform/bad.ts'],
  ];

  it('keeps account independent of every admitted business module', () => {
    for (const name of [
      'universe/server',
      'lore/server',
      'character/index',
      'location/index',
      'faction/index',
    ]) {
      expect(found).toContain(
        `account-independent src/modules/account/reverse.ts -> src/modules/${name}.ts`,
      );
    }
  });

  it('accepts the supported Server Action pattern and own-schema use', async () => {
    // good/: page.tsx passes actions.ts to name-form.client.tsx; operations.ts uses its schema.
    expect(await dependencyViolations('good')).toEqual([]);
  });

  it.each(cases)('rejects %s from %s', (rule, from) => {
    expect(found.some((v) => v.startsWith(`${rule} ${from}`))).toBe(true);
  });
});

const eslint = new ESLint({
  cwd: root,
  ignore: false,
  // Virtual files are outside the TS project, so type-aware rules are off here; all others apply.
  overrideConfig: [
    tseslint.configs.disableTypeChecked,
    { languageOptions: { parserOptions: { projectService: false } } },
  ],
});

async function lintRules(file: string, code: string): Promise<string[]> {
  const [result] = await eslint.lintText(code, { filePath: path.join(root, file) });
  return (result?.messages ?? []).map((m) => m.ruleId ?? m.message);
}

const lines = (n: number, line: string) => Array.from({ length: n }, () => line).join('\n');
const fn = (body: string) => `export function f(x: number) {\n${body}\n  return x;\n}\n`;
const nest = (depth: number): string =>
  depth === 0 ? 'x++;' : `if (x > ${String(depth)}) { ${nest(depth - 1)} }`;
const component = (n: number) =>
  `export function C() {\n  return (\n    <div>\n${lines(n, '      <p>row</p>')}\n    </div>\n  );\n}\n`;

describe('lint rules', () => {
  it('confines Cloudflare and raw D1 imports to src/platform', async () => {
    const code = "import { env } from 'cloudflare:workers';\nexport const e = env;\n";
    expect(await lintRules('src/app/x.ts', code)).toContain('no-restricted-imports');
    expect(await lintRules('src/platform/x.ts', code)).not.toContain('no-restricted-imports');
  });

  it("allows 'use client' only in *.client.tsx", async () => {
    const code = "'use client';\nexport const A = () => null;\n";
    expect(await lintRules('src/ui/a.tsx', code)).toContain('no-restricted-syntax');
    expect(await lintRules('src/ui/a.client.tsx', code)).not.toContain('no-restricted-syntax');
  });

  it("allows file-level 'use server' only in src/app/**/actions.ts", async () => {
    const code = "'use server';\nexport async function act() {}\n";
    expect(await lintRules('src/app/settings/actions.ts', code)).not.toContain(
      'no-restricted-syntax',
    );
    expect(await lintRules('src/modules/account/actions.ts', code)).toContain(
      'no-restricted-syntax',
    );
    expect(await lintRules('src/app/settings/x.client.tsx', code)).toContain(
      'no-restricted-syntax',
    );
    const inline = "export async function act() {\n  'use server';\n}\n";
    expect(await lintRules('src/app/settings/page.tsx', inline)).not.toContain(
      'no-restricted-syntax',
    );
  });

  it('keeps raw interactive controls inside src/ui', async () => {
    const rule = 'no-restricted-syntax';
    for (const control of [
      '<button>Go</button>',
      '<input name="q" />',
      '<select />',
      '<textarea />',
    ]) {
      const code = `export const A = () => ${control};\n`;
      expect(await lintRules('src/app/x.tsx', code)).toContain(rule);
      expect(await lintRules('src/app/x.client.tsx', `'use client';\n${code}`)).toContain(rule);
      expect(await lintRules('src/modules/account/x.tsx', code)).toContain(rule);
      expect(await lintRules('src/ui/x.tsx', code)).not.toContain(rule);
      expect(await lintRules('src/ui/x.client.tsx', `'use client';\n${code}`)).not.toContain(rule);
    }
    // Narrow native exceptions: a hidden input carries data, a link is not a form control.
    const allowed =
      'export const A = () => <form><input type="hidden" name="id" /><a href="/">Home</a></form>;\n';
    expect(await lintRules('src/app/x.tsx', allowed)).not.toContain(rule);
  });

  it('keeps Radix imports inside src/ui', async () => {
    const rule = 'no-restricted-imports';
    for (const source of ['@radix-ui/react-dialog', 'radix-ui']) {
      const code = `import * as R from '${source}';\nexport const r = R;\n`;
      expect(await lintRules('src/app/x.tsx', code)).toContain(rule);
      expect(await lintRules('src/modules/account/x.tsx', code)).toContain(rule);
      expect(await lintRules('src/platform/x.ts', code)).toContain(rule);
      expect(await lintRules('src/ui/dialog.tsx', code)).not.toContain(rule);
    }
    // The Cloudflare rule still holds in src/ui.
    const cf = "import { env } from 'cloudflare:workers';\nexport const e = env;\n";
    expect(await lintRules('src/ui/x.tsx', cf)).toContain(rule);
  });

  it('rejects inline styles and arbitrary values where tokens exist', async () => {
    const rule = 'no-restricted-syntax';
    const cls = (value: string) => `export const A = () => <p className="${value}">x</p>;\n`;
    const bad = [
      'bg-[#fff]',
      'text-[oklch(0.5_0.1_200)]',
      'hover:border-[red]',
      'rounded-[3px]',
      'text-[13px]',
      'font-[Georgia]',
    ];
    for (const value of bad) {
      expect(await lintRules('src/app/x.tsx', cls(value))).toContain(rule);
      expect(await lintRules('src/ui/x.tsx', cls(value))).toContain(rule);
    }
    const template =
      'export const A = (p: { c: string }) => <p className={`${p.c} bg-[#fff]`}>x</p>;\n';
    expect(await lintRules('src/ui/x.client.tsx', `'use client';\n${template}`)).toContain(rule);
    const style = 'export const A = () => <p style={{ color: "red" }}>x</p>;\n';
    expect(await lintRules('src/app/x.tsx', style)).toContain(rule);
    expect(await lintRules('src/ui/x.tsx', style)).toContain(rule);
    // Token utilities and arbitrary values for properties without tokens pass.
    const good = cls('bg-surface text-muted rounded-control min-h-[2.75rem]');
    expect(await lintRules('src/app/x.tsx', good)).not.toContain(rule);
  });

  it('caps production files at 300 lines and tests at 400', async () => {
    const numbered = (n: number) =>
      Array.from({ length: n }, (_, i) => `export const v${String(i)} = ${String(i)};`).join('\n');
    expect(await lintRules('src/ui/x.ts', numbered(301))).toContain('max-lines');
    expect(await lintRules('src/ui/x.ts', numbered(300))).not.toContain('max-lines');
    expect(await lintRules('src/ui/x.test.ts', numbered(400))).not.toContain('max-lines');
    expect(await lintRules('src/ui/x.test.ts', numbered(401))).toContain('max-lines');
  });

  it('caps functions at 50 lines and React components at 150', async () => {
    const rule = 'gates/function-size';
    expect(await lintRules('src/ui/x.ts', fn(lines(49, '  x++;')))).toContain(rule);
    expect(await lintRules('src/ui/x.ts', fn(lines(47, '  x++;')))).not.toContain(rule);
    expect(await lintRules('src/ui/c.tsx', component(150))).toContain(rule);
    expect(await lintRules('src/ui/c.tsx', component(140))).not.toContain(rule);
    const arrow = `export const Card = () => (\n  <div>\n${lines(140, '    <p>row</p>')}\n  </div>\n);\n`;
    expect(await lintRules('src/ui/c.tsx', arrow)).not.toContain(rule);
  });

  it('gives TSX business functions the 50-line limit, not the component one', async () => {
    const rule = 'gates/function-size';
    expect(await lintRules('src/ui/c.tsx', fn(lines(49, '  x++;')))).toContain(rule);
    const pascalNoJsx = fn(lines(49, '  x++;')).replace('function f', 'function Total');
    expect(await lintRules('src/ui/c.tsx', pascalNoJsx)).toContain(rule);
    const helperInComponent = `export function C() {\n  function total(x: number) {\n${lines(49, '    x++;')}\n    return x;\n  }\n  return <p>{total(1)}</p>;\n}\n`;
    expect(await lintRules('src/ui/c.tsx', helperInComponent)).toContain(rule);
  });

  it('caps complexity at 10 and nesting at 4', async () => {
    const branches = lines(10, '  if (x > 1) x++;');
    expect(await lintRules('src/ui/x.ts', fn(branches))).toContain('complexity');
    expect(await lintRules('src/ui/x.ts', fn(`  ${nest(5)}`))).toContain('max-depth');
    expect(await lintRules('src/ui/x.ts', fn(`  ${nest(4)}`))).not.toContain('max-depth');
  });

  it('rejects any and unexplained or blanket suppressions', async () => {
    expect(await lintRules('src/ui/x.ts', 'export const v: any = 1;\n')).toContain(
      '@typescript-eslint/no-explicit-any',
    );
    const bare = '// eslint-disable-next-line no-console\nconsole.log(1);\n';
    expect(await lintRules('src/ui/x.ts', bare)).toContain(
      '@eslint-community/eslint-comments/require-description',
    );
    const blanket = '/* eslint-disable */\nexport const v = 1;\n';
    expect(await lintRules('src/ui/x.ts', blanket)).toContain(
      '@eslint-community/eslint-comments/no-unlimited-disable',
    );
  });
});
