import test from 'node:test'; import assert from 'node:assert'; import { start } from './server.mjs';
const { rpc, srv, pg } = await start(); const S = 'seg@example.com', R = 'resp@example.com', M = 'marta@example.com', L = 'luca@example.com';
const op = (kind, id, data, ts, base = 0) => ({ op: crypto.randomUUID(), kind, id, data, ts, base }), push = (m, ...o) => rpc(m, 'push', { ops: o }), now = Date.now();
test('ruoli', async () => {
  assert.equal((await push(M, op('kid', 'k1', { nome: 'A' }, now))).rejected.length, 1);
  assert.equal((await push(R, op('kid', 'k1', { nome: 'A' }, now))).rejected.length, 0);
  assert.equal((await push(M, op('day', 'd|k1', { t: 'x' }, now))).rejected.length, 1);
  assert.equal((await push(R, op('day', 'd|k1', { t: 'x' }, now))).rejected.length, 0);
  assert.equal((await push(R, op('group', 'g1', { name: 'A' }, now))).rejected.length, 1);
  assert.equal((await push(S, op('group', 'g1', { name: 'A' }, now))).rejected.length, 0);
  await assert.rejects(rpc('x@example.com', 'pull', { since: 0 }), /not_member/);
  await assert.rejects(rpc(R, 'list_members', {}), /not_admin/); await assert.rejects(rpc(R, 'set_member', { p_email: R, p_name: 'R', p_role: 'admin' }), /not_admin/);
  await assert.rejects(rpc(S, 'del_member', { p_email: S }), /self/);
  await assert.rejects(pg.transaction(async t => { await t.exec('set local role authenticated'); await t.query('select * from records') }), /permission denied/);
});
test('ultima modifica e conflitto', async () => {
  await push(M, op('att', 'd|grp|k1', { p: 1 }, now - 1000)); let r = (await push(L, op('att', 'd|grp|k1', { p: 0 }, now - 5000))).records[0];
  assert.deepEqual([r.data.p, r.by, r.conflict], [1, M, true]);
  r = (await push(L, op('att', 'd|grp|k1', { p: 0 }, now - 9000, r.seq))).records[0]; assert.deepEqual([r.data.p, r.by, r.conflict], [0, L, false]);
  await push(M, op('att', 'd|acc|k1', { p: 1 }, now - 5000)); r = (await push(L, op('att', 'd|acc|k1', { p: 1 }, now))).records[0]; assert.equal(r.conflict, false);
});
test('invio ripetuto e cancellazione', async () => {
  const o = op('att', 'd|pra|k1', { p: 1 }, now); const a = await push(M, o), b = await push(M, o); assert.equal(a.records[0].seq, b.records[0].seq);
  const s = (await rpc(M, 'pull', { since: 0 })).seq; assert.equal((await rpc(M, 'pull', { since: s })).records.length, 0);
  await push(S, op('kid', 'k1', null, now + 1, 999)); assert.equal((await pg.query(`select count(*)::int n from history where data is not null and (id='k1' or id like '%|k1%')`)).rows[0].n, 0);
});
test.after(() => { srv.close(); pg.close() });
