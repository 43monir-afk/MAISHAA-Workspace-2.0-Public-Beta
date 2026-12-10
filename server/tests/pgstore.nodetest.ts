import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Store, type RemoteLike, type DbShape } from '../store';
import { PgBackend } from '../pgBackend';

// In-memory stand-in: always runs, proves the load / seed / write-ordering logic.
class FakeRemote implements RemoteLike {
  saved: DbShape | null = null;
  writes = 0;
  fail = 0;
  constructor(initial: Partial<DbShape> | null = null) { this.saved = initial as DbShape | null; }
  async load() { return this.saved; }
  async save(d: DbShape) {
    if (this.fail > 0) { this.fail--; throw new Error('boom'); }
    await new Promise((r) => setTimeout(r, 5));
    this.writes++;
    this.saved = JSON.parse(JSON.stringify(d));
  }
}

test('empty remote is seeded with the current data', async () => {
  const s = new Store(null);
  s.data.contacts.push({ id: 'c1' } as any);
  const r = new FakeRemote(null);
  assert.equal(await s.attachRemote(r), 'seeded');
  assert.equal((r.saved as DbShape).contacts.length, 1);
});

test('existing remote data replaces memory', async () => {
  const s = new Store(null);
  const r = new FakeRemote({ users: [{ id: 'u1', email: 'a@b.c' } as any] });
  assert.equal(await s.attachRemote(r), 'loaded');
  assert.equal(s.data.users[0].id, 'u1');
  assert.ok(s.data.settings.siteName, 'defaults are merged in');
});

test('changes reach the remote after flushRemote, and bursts are coalesced', async () => {
  const s = new Store(null);
  const r = new FakeRemote(null);
  await s.attachRemote(r);
  const before = r.writes;
  for (let i = 0; i < 20; i++) { s.data.contacts.push({ id: 'c' + i } as any); s.save(); }
  await s.flushRemote();
  assert.equal((r.saved as DbShape).contacts.length, 20);
  assert.ok(r.writes - before <= 3, `expected few writes, got ${r.writes - before}`);
});

test('a failed write is retried on the next change, data is not lost', async () => {
  const s = new Store(null);
  const r = new FakeRemote(null);
  await s.attachRemote(r);
  r.fail = 1;
  s.data.contacts.push({ id: 'x' } as any);
  await s.flushRemote();
  assert.equal((r.saved as DbShape).contacts.length, 0, 'first write failed');
  await s.flushRemote();
  assert.equal((r.saved as DbShape).contacts.length, 1, 'second write succeeded');
});

// Real Postgres: runs only when TEST_DATABASE_URL is set.
const url = process.env.TEST_DATABASE_URL;
test('real Postgres: data survives a "restart" (new Store + new connection)', { skip: !url }, async () => {
  const b1 = new PgBackend(url as string);
  await b1.init();
  await (b1 as any).pool.query("DELETE FROM maishaa_kv WHERE key='main'");
  const s1 = new Store(null);
  assert.equal(await s1.attachRemote(b1), 'seeded');
  s1.data.users.push({ id: 'u-real', email: 'real@example.com', role: 'user' } as any);
  s1.data.usage['u-real|2026-12-10'] = { aiChat: 3 };
  s1.save();
  await s1.flushRemote();
  await b1.close();

  const b2 = new PgBackend(url as string);
  await b2.init();
  const s2 = new Store(null);
  assert.equal(await s2.attachRemote(b2), 'loaded');
  assert.equal(s2.data.users[0].email, 'real@example.com');
  assert.equal(s2.data.usage['u-real|2026-12-10'].aiChat, 3);
  assert.ok(s2.data.settings.desktop, 'settings defaults merged');
  await b2.close();
});
