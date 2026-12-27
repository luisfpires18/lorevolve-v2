import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { readFileSync, writeFileSync, unlinkSync } from 'node:fs';
import { join } from 'node:path';
import { hashPassword } from 'better-auth/crypto';

const fixture = join(process.env.RUNNER_TEMP, 'lorevolve-journey.json');
const dev = '734fc441-42dd-481c-93f9-60177d4ac694';

if (process.env.GITHUB_REF !== 'refs/heads/master' || !process.env.GITHUB_ACTIONS)
  throw new Error('Remote fixtures run on master in Actions only.');

function execute(batch) {
  const args = ['d1', 'query', dev, '--batch', JSON.stringify(batch)];

  try {
    execFileSync('cf', args, { stdio: 'pipe', timeout: 45000 });
  } catch {
    // Do not echo SQL parameters or credential hashes.
    throw new Error('Disposable dev fixture query failed.');
  }
}

async function provision() {
  const accounts = [];
  const batch = [];
  for (const name of ['River', 'Sky']) {
    const id = randomUUID();
    const email = 'journey-' + id + '@example.invalid';
    const password = randomUUID();
    const now = String(Date.now());
    accounts.push({ id, email, password });
    batch.push(
      {
        sql: 'INSERT INTO user(id,name,email,email_verified,created_at,updated_at) VALUES (?,?,?,1,?,?)',
        params: [id, name, email, now, now],
      },
      {
        sql: "INSERT INTO account(id,account_id,provider_id,user_id,password,created_at,updated_at) VALUES (?,?,'credential',?,?,?,?)",
        params: [randomUUID(), id, id, await hashPassword(password), now, now],
      },
    );
  }
  writeFileSync(fixture, JSON.stringify(accounts), { mode: 0o600, flag: 'wx' });
  try {
    execute(batch);
  } catch (error) {
    clean();
    throw error;
  }
  console.log('Created two disposable dev accounts.');
}

function clean() {
  const accounts = JSON.parse(readFileSync(fixture, 'utf8'));
  const batch = [];
  for (const { id, email } of accounts) {
    if (email !== 'journey-' + id + '@example.invalid') throw new Error('Unexpected fixture');
    const target = '(SELECT id FROM user WHERE id=? AND email=?)';
    for (const [table, column] of [
      ['faction_record', 'owner_id'],
      ['location_record', 'owner_id'],
      ['character_record', 'owner_id'],
      ['lore_record', 'owner_id'],
      ['proposal', 'actor_id'],
      ['mcp_connection', 'owner_id'],
      ['universe', 'owner_id'],
      ['user', 'id'],
    ]) {
      batch.push({
        sql: 'DELETE FROM ' + table + ' WHERE ' + column + ' IN ' + target,
        params: [id, email],
      });
    }
  }
  execute(batch);
  unlinkSync(fixture);
  console.log(
    'Removed both disposable identities, sessions, connections, changes, Lore, Characters, Locations, Factions and universes.',
  );
}

if (process.argv[2] === 'create') await provision();
else if (process.argv[2] === 'clean') clean();
else throw new Error('Expected create or clean.');
