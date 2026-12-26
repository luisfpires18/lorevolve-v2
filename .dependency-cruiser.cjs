// Gate config. Changes here need governance approval (see AGENTS.md "Protected files").
// Module admissions: add a module here only through an approved issue.
const APPROVED_MODULES = ['account', 'universe', 'lore', 'character', 'location', 'faction'];

const independentOfAccount = APPROVED_MODULES.filter((name) => name !== 'account').join('|');
const approved = APPROVED_MODULES.join('|');
const PUBLIC_ENTRY = '^src/modules/[^/]+/(index|server)\\.tsx?$';
const SCHEMA = '^src/modules/[^/]+/schema(\\.tsx?$|/)';
const SERVER_ONLY = [
  '^src/platform/',
  SCHEMA,
  // 'use server' files: clients receive actions as props, never by import.
  '^src/app/actions\\.ts$',
  '^src/app/.+/actions\\.ts$',
  '^src/modules/[^/]+/server\\.tsx?$',
  '\\.server\\.tsx?$',
  '/server/',
  '(^|/)node_modules/server-only/',
  '^cloudflare:',
];

/** @type {import('dependency-cruiser').IConfiguration} */
module.exports = {
  forbidden: [
    {
      name: 'account-independent',
      severity: 'error',
      from: { path: '^src/modules/account/' },
      to: { path: `^src/modules/(${independentOfAccount})/` },
    },
    {
      name: 'mcp-not-to-database',
      severity: 'error',
      from: { path: '^src/modules/[^/]+/mcp[^/.]*\\.ts$' },
      to: { path: '^src/platform/db|/schema(\\.ts$|/)|(^|/)drizzle-orm(/|$)|^cloudflare:workers$' },
    },
    {
      name: 'routes-not-to-database',
      severity: 'error',
      from: { path: '^src/app/' },
      to: { path: '(^|/)drizzle-orm(/|$)|^cloudflare:workers$' },
    },
    { name: 'no-circular', severity: 'error', from: {}, to: { circular: true } },
    {
      name: 'not-to-unresolvable',
      severity: 'error',
      from: {},
      to: { couldNotResolve: true },
    },
    {
      name: 'no-non-package-json',
      severity: 'error',
      from: {},
      to: { dependencyTypes: ['npm-no-pkg', 'npm-unknown'] },
    },
    {
      name: 'not-to-dev-dep',
      severity: 'error',
      from: { path: '^src/', pathNot: '\\.test\\.tsx?$' },
      to: { dependencyTypes: ['npm-dev'], dependencyTypesNot: ['type-only'] },
    },
    {
      name: 'unapproved-module',
      comment: `Only these modules are admitted: ${approved}.`,
      severity: 'error',
      from: { path: `^src/modules/(?!(${approved})/)` },
      to: {},
    },
    {
      name: 'to-unapproved-module',
      severity: 'error',
      from: {},
      to: { path: `^src/modules/(?!(${approved})/)` },
    },
    {
      name: 'nothing-imports-routes',
      severity: 'error',
      from: { path: '^src/(modules|ui|platform)/' },
      to: { path: '^src/app/' },
    },
    {
      name: 'ui-not-to-modules',
      severity: 'error',
      from: { path: '^src/ui/' },
      to: { path: '^src/modules/' },
    },
    {
      name: 'platform-is-lowest',
      severity: 'error',
      from: { path: '^src/platform/' },
      to: { path: '^src/(app|modules|ui)/' },
    },
    {
      name: 'routes-not-to-platform',
      comment: 'Routes, actions and pages reach data through module operations.',
      severity: 'error',
      from: { path: '^src/app/' },
      to: { path: '^src/platform/' },
    },
    {
      name: 'module-internals-private',
      comment: 'Import other modules through index.ts (client-safe) or server.ts (server-only).',
      severity: 'error',
      from: { path: '^src/(app|ui|platform)/' },
      to: { path: '^src/modules/', pathNot: PUBLIC_ENTRY },
    },
    {
      name: 'cross-module-public-contract',
      severity: 'error',
      from: { path: '^src/modules/([^/]+)/' },
      to: { path: '^src/modules/', pathNot: ['^src/modules/$1/', PUBLIC_ENTRY] },
    },
    {
      name: 'schema-owner-private',
      comment: 'Only the owning module reads its schema. Migrations use drizzle-kit, not imports.',
      severity: 'error',
      from: { path: '^src/modules/([^/]+)/' },
      to: { path: SCHEMA, pathNot: '^src/modules/$1/' },
    },
    {
      name: 'schema-not-outside-modules',
      severity: 'error',
      from: { path: '^src/(?!modules/)' },
      to: { path: SCHEMA },
    },
    {
      name: 'schema-not-in-public-contract',
      comment: 'index.ts and server.ts re-export operations and types, never schema tables.',
      severity: 'error',
      from: { path: PUBLIC_ENTRY },
      to: { path: SCHEMA },
    },
    {
      name: 'public-index-client-safe',
      comment: 'index.ts is the client-safe contract: it must not reach schema or server code.',
      severity: 'error',
      from: { path: '^src/modules/[^/]+/index\\.tsx?$' },
      to: { path: SERVER_ONLY, reachable: true },
    },
    {
      name: 'client-not-to-server',
      comment:
        'Client components (*.client.tsx) must not reach server-only code or schemas, even in their own module. Server Actions reach them as props from a Server Component.',
      severity: 'error',
      from: { path: '\\.client\\.tsx?$' },
      to: { path: SERVER_ONLY, reachable: true },
    },
  ],
  options: {
    // Workers runtime modules resolve inside workerd, not node_modules.
    builtInModules: { add: ['cloudflare:workers', 'cloudflare:sockets', 'cloudflare:email'] },
    doNotFollow: { path: 'node_modules' },
    tsPreCompilationDeps: true,
    tsConfig: { fileName: 'tsconfig.json' },
    enhancedResolveOptions: {
      exportsFields: ['exports'],
      conditionNames: ['import', 'require', 'node', 'default', 'types'],
      extensions: ['.ts', '.tsx', '.js', '.mjs', '.cjs'],
    },
  },
};
