/// <reference types="vite/client" />
// #7: avatar storage against local D1 and R2 in workerd. No stubs except a bucket wrapper that
// fails on purpose.
import { eq, sql } from 'drizzle-orm';
import { beforeAll, describe, expect, it } from 'vitest';
import { db } from '../../platform/db';
import { files } from '../../platform/files';
import { readAvatar, removeAvatar, setAvatar, sweepAvatars } from './avatar';
import { user } from './schema';

const PNG = Uint8Array.from(
  atob(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
  ),
  (c) => c.charCodeAt(0),
);
const LATER = Date.now() + 60 * 60 * 1000;
const LEGACY = 'legacy-user';

const migrations = import.meta.glob<string>('../../../drizzle/*.sql', {
  query: '?raw',
  import: 'default',
  eager: true,
});

async function migrate(names: string[]) {
  for (const name of names) {
    for (const statement of (migrations[name] ?? '').split('--> statement-breakpoint')) {
      await db.run(sql.raw(statement));
    }
  }
}

async function newUser() {
  const id = crypto.randomUUID();
  const now = new Date();
  await db.insert(user).values({
    id,
    name: 'Ada',
    email: `${id}@example.com`,
    emailVerified: true,
    createdAt: now,
    updatedAt: now,
  });
  return { id };
}

const keyOf = async (owner: { id: string }) =>
  (await db.select({ key: user.avatarKey }).from(user).where(eq(user.id, owner.id)))[0]?.key;
const stored = async (owner: { id: string }) =>
  (await files.list({ prefix: `avatars/${owner.id}/` })).objects.map((object) => object.key);

/** The real bucket, with one method replaced. */
const bucketWith = (override: Partial<R2Bucket>) =>
  new Proxy(files, {
    get: (target, property) => {
      const value: unknown = Reflect.get(override, property) ?? Reflect.get(target, property);
      return typeof value === 'function' ? (value.bind(target) as unknown) : value;
    },
  });

beforeAll(async () => {
  // Upgrade path: a database on the first migration, holding a user, takes the later ones.
  const [first = '', ...rest] = Object.keys(migrations).sort();
  await migrate([first]);
  await db.run(
    sql`insert into user (id, name, email, email_verified, created_at, updated_at) values (${LEGACY}, 'Old', 'old@example.com', 1, 0, 0)`,
  );
  await migrate(rest);
});

describe('migration', () => {
  it('keeps existing accounts and gives them the defaults', async () => {
    const [row] = await db.select().from(user).where(eq(user.id, LEGACY));
    expect(row).toMatchObject({ name: 'Old', theme: 'system', avatarKey: null });
  });
});

describe('avatar storage', () => {
  it('stores, replaces and removes, leaving exactly the referenced object', async () => {
    const owner = await newUser();
    const first = await setAvatar(owner, PNG);
    expect(first.saved).toBe(true);
    const firstKey = await keyOf(owner);
    expect(firstKey).toMatch(new RegExp(`^avatars/${owner.id}/[0-9a-f-]{36}\\.png$`));
    expect((await readAvatar(owner))?.httpMetadata?.contentType).toBe('image/png');

    await setAvatar(owner, PNG);
    const secondKey = await keyOf(owner);
    expect(secondKey).not.toBe(firstKey);
    expect(await stored(owner)).toEqual([secondKey]);

    await removeAvatar(owner);
    expect(await keyOf(owner)).toBeNull();
    expect(await stored(owner)).toEqual([]);
    expect(await readAvatar(owner)).toBeNull();
  });

  it('rejects disguised and oversized files without touching storage', async () => {
    const owner = await newUser();
    const disguised = new TextEncoder().encode('<script>alert(1)</script>');
    expect(await setAvatar(owner, disguised)).toEqual({ saved: false, reason: 'invalid' });
    const big = new Uint8Array(2 * 1024 * 1024 + 1);
    big.set(PNG);
    expect(await setAvatar(owner, big)).toEqual({ saved: false, reason: 'too-large' });
    expect(await stored(owner)).toEqual([]);
    expect(await keyOf(owner)).toBeNull();
  });

  it('never serves or changes another account', async () => {
    const a = await newUser();
    const b = await newUser();
    await setAvatar(a, PNG);
    expect(await readAvatar(b)).toBeNull();
    await removeAvatar(b);
    await sweepAvatars(b, files, LATER);
    expect(await readAvatar(a)).not.toBeNull();
    expect(await stored(a)).toEqual([await keyOf(a)]);
  });

  it('lets one of two concurrent replacements win and leaves no orphan', async () => {
    const owner = await newUser();
    await setAvatar(owner, PNG);
    const results = await Promise.all([setAvatar(owner, PNG), setAvatar(owner, PNG)]);
    expect(results.filter((result) => result.saved)).toHaveLength(1);
    expect(results.find((result) => !result.saved)).toEqual({ saved: false, reason: 'conflict' });
    const key = await keyOf(owner);
    expect(results.find((result) => result.saved)).toMatchObject({ key });
    expect(await stored(owner)).toEqual([key]);
  });

  it('keeps the old picture when the new one cannot be written', async () => {
    const owner = await newUser();
    await setAvatar(owner, PNG);
    const before = await keyOf(owner);
    const failing = bucketWith({ put: () => Promise.reject(new Error('R2 is down')) });
    await expect(setAvatar(owner, PNG, failing)).rejects.toThrow('R2 is down');
    expect(await keyOf(owner)).toBe(before);
    expect(await readAvatar(owner)).not.toBeNull();
  });

  it('sweeps an interrupted upload only after the grace period', async () => {
    const owner = await newUser();
    await setAvatar(owner, PNG);
    const current = await keyOf(owner);
    // An upload that wrote its object and then died before updating the row.
    const orphan = `avatars/${owner.id}/${crypto.randomUUID()}.png`;
    await files.put(orphan, PNG);
    await sweepAvatars(owner);
    expect(await stored(owner)).toHaveLength(2);
    await sweepAvatars(owner, files, LATER);
    expect(await stored(owner)).toEqual([current]);
  });

  it('survives a failed cleanup and finishes it on a later sweep', async () => {
    const owner = await newUser();
    await setAvatar(owner, PNG);
    const old = await keyOf(owner);
    const failing = bucketWith({ delete: () => Promise.reject(new Error('R2 is down')) });
    expect((await setAvatar(owner, PNG, failing)).saved).toBe(true);
    const current = await keyOf(owner);
    expect(current).not.toBe(old);
    expect((await stored(owner)).sort()).toEqual([old, current].sort());
    await removeAvatar(owner, failing);
    expect(await keyOf(owner)).toBeNull();
    await sweepAvatars(owner, files, LATER);
    expect(await stored(owner)).toEqual([]);
  });

  it('recovers when the row points at an object that no longer exists', async () => {
    // As after a database restore to a time before the picture was replaced.
    const owner = await newUser();
    const missing = `avatars/${owner.id}/${crypto.randomUUID()}.png`;
    await db.update(user).set({ avatarKey: missing }).where(eq(user.id, owner.id));
    expect(await readAvatar(owner)).toBeNull();
    expect((await setAvatar(owner, PNG)).saved).toBe(true);
    expect(await stored(owner)).toEqual([await keyOf(owner)]);
    await db.update(user).set({ avatarKey: missing }).where(eq(user.id, owner.id));
    await removeAvatar(owner);
    expect(await keyOf(owner)).toBeNull();
  });
});
