// Trusted gate: runs from the base branch (pull_request_target) and never executes PR code.
// A PR that changes gate files, package scripts or build permissions, or adds a suppression,
// fails until a reviewer applies the APPROVAL_LABEL. See AGENTS.md "Protected files".
import { pathToFileURL } from 'node:url';

const APPROVAL_LABEL = 'governance-approved';

const PROTECTED = [
  /^AGENTS\.md$/,
  /^CLAUDE\.md$/,
  /^ARCHITECTURE\.md$/,
  /^eslint\.config\.mjs$/,
  /^\.dependency-cruiser\.cjs$/,
  /^knip\.json$/,
  /^tsconfig\.json$/,
  /^vitest\.config\.ts$/,
  /^vite\.config\.ts$/,
  /^cloudflare\.config\.ts$/,
  /^drizzle\.config\.ts$/,
  /^pnpm-workspace\.yaml$/,
  /^\.prettierrc\.json$/,
  /^\.prettierignore$/,
  /^tooling\//,
  /^\.github\//,
  /^\.claude\//,
];
const SUPPRESSION =
  /eslint-disable|@ts-ignore|@ts-expect-error|@ts-nocheck|dependency-cruiser-disable|knip-ignore/;
// package.json fields that change what gates run or what code executes at install.
const PACKAGE_FIELDS = ['scripts', 'packageManager', 'engines', 'pnpm'];

interface ChangedFile {
  filename: string;
  previous_filename?: string;
  patch?: string;
}
type PackageJson = Record<string, unknown> | undefined;

const addedLines = (patch = '') =>
  patch.split('\n').filter((line) => line.startsWith('+') && !line.startsWith('+++'));

/** Reasons the PR needs governance approval; empty when it does not. */
export function findGovernanceChanges(input: {
  files: ChangedFile[];
  basePackage: PackageJson;
  headPackage: PackageJson;
}): string[] {
  const { files, basePackage, headPackage } = input;
  const reasons: string[] = [];
  for (const file of files) {
    const names = file.previous_filename
      ? [file.filename, file.previous_filename]
      : [file.filename];
    if (names.some((name) => PROTECTED.some((rule) => rule.test(name)))) {
      reasons.push(`protected file changed: ${file.filename}`);
    } else if (addedLines(file.patch).some((line) => SUPPRESSION.test(line))) {
      reasons.push(`suppression added: ${file.filename}`);
    }
  }
  for (const field of PACKAGE_FIELDS) {
    if (JSON.stringify(basePackage?.[field]) !== JSON.stringify(headPackage?.[field])) {
      reasons.push(`package.json "${field}" changed`);
    }
  }
  return reasons;
}

async function github(path: string, accept = 'application/vnd.github+json'): Promise<unknown> {
  const response = await fetch(`https://api.github.com${path}`, {
    headers: { Authorization: `Bearer ${process.env.GITHUB_TOKEN ?? ''}`, Accept: accept },
  });
  // A file missing at one side of the diff (e.g. package.json added) reads as absent.
  if (response.status === 404 && accept.endsWith('raw')) return undefined;
  if (!response.ok) throw new Error(`GitHub API ${path}: ${String(response.status)}`);
  return accept.endsWith('raw') ? response.text() : response.json();
}

async function readPackage(repo: string, sha: string): Promise<PackageJson> {
  const path = `/repos/${repo}/contents/package.json?ref=${sha}`;
  const text = (await github(path, 'application/vnd.github.raw')) as string | undefined;
  return text === undefined ? undefined : (JSON.parse(text) as PackageJson);
}

async function main() {
  const { readFile } = await import('node:fs/promises');
  const event = JSON.parse(await readFile(process.env.GITHUB_EVENT_PATH ?? '', 'utf8')) as {
    pull_request: {
      number: number;
      base: { sha: string };
      head: { sha: string };
      labels: { name: string }[];
    };
  };
  const pr = event.pull_request;
  const repo = process.env.GITHUB_REPOSITORY ?? '';
  const files: ChangedFile[] = [];
  for (let page = 1; ; page++) {
    const path = `/repos/${repo}/pulls/${String(pr.number)}/files?per_page=100&page=${String(page)}`;
    const batch = (await github(path)) as ChangedFile[];
    files.push(...batch);
    if (batch.length < 100) break;
  }
  const reasons = findGovernanceChanges({
    files,
    basePackage: await readPackage(repo, pr.base.sha),
    headPackage: await readPackage(repo, pr.head.sha),
  });
  const approved = pr.labels.some((label) => label.name === APPROVAL_LABEL);
  for (const reason of reasons) console.log(`- ${reason}`);
  if (reasons.length && !approved) {
    console.error(`Governance changes need the "${APPROVAL_LABEL}" label after review.`);
    process.exit(1);
  }
  console.log(reasons.length ? 'Governance changes approved.' : 'No governance changes.');
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) await main();
