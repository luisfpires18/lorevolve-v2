// Proves the configured D1 and R2 bindings work inside workerd (local simulations).
import { env } from 'cloudflare:workers';
import { describe, expect, it } from 'vitest';

describe('platform bindings', () => {
  it('reaches D1 and writes atomically with a batch', async () => {
    await env.DB.exec('CREATE TABLE IF NOT EXISTS probe (id TEXT PRIMARY KEY)');
    const [insert] = await env.DB.batch([
      env.DB.prepare('INSERT INTO probe (id) VALUES (?)').bind('a'),
    ]);
    expect(insert?.meta.changes).toBe(1);
    const row = await env.DB.prepare('SELECT id FROM probe').first<{ id: string }>();
    expect(row?.id).toBe('a');
  });

  it('puts, gets and deletes an R2 object', async () => {
    await env.FILES.put('probe.txt', 'hello');
    expect(await (await env.FILES.get('probe.txt'))?.text()).toBe('hello');
    await env.FILES.delete('probe.txt');
    expect(await env.FILES.get('probe.txt')).toBeNull();
  });
});
