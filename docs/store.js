// Dati sul telefono (IndexedDB), coda delle modifiche da inviare e sincronizzazione.
export const rec = new Map();          // 'tipo|id' -> {kind,id,data,ts,by,conflict,seq}
export const st = { me: null, names: {}, out: 0, online: navigator.onLine, last: 0, needLogin: false, demo: false, rejected: 0 };
const cfg = self.CENTRO || {};
st.demo = !cfg.url;
let db, meta = {}, cb = () => {}, timer, busy = null;
const chan = 'BroadcastChannel' in self ? new BroadcastChannel('centro') : null;
const key = (k, i) => k + '|' + i;
const uid = () => crypto.randomUUID();
export const newId = () => uid().slice(0, 13);

const req = r => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error) });
const done = t => new Promise((ok, no) => { t.oncomplete = ok; t.onerror = t.onabort = () => no(t.error) });
const tx = m => db.transaction(['rec', 'out', 'meta'], m);
const setMeta = async o => { Object.assign(meta, o); const t = tx('readwrite'); for (const k in o) t.objectStore('meta').put(o[k], k); await done(t) };

const count = async () => st.out = await req(tx('readonly').objectStore('out').count());
async function read() {
  const t = tx('readonly'), [rs, n, mk, mv] = await Promise.all([req(t.objectStore('rec').getAll()), req(t.objectStore('out').count()), req(t.objectStore('meta').getAllKeys()), req(t.objectStore('meta').getAll())]);
  rec.clear(); rs.forEach(r => rec.set(key(r.kind, r.id), r));
  meta = {}; mk.forEach((k, i) => meta[k] = mv[i]);
  st.out = n; st.me = meta.me || null; st.names = meta.names || {}; st.last = meta.last || 0; st.needLogin = !st.demo && !!st.me && !meta.auth;
}
export async function open(onChange) {
  cb = onChange;
  const r = indexedDB.open('centro' + (st.demo ? '-prova' : ''), 1);
  r.onupgradeneeded = () => { for (const s of ['rec', 'out', 'meta']) r.result.createObjectStore(s) };
  db = await req(r); await read();
  if (chan) chan.onmessage = async () => { await read(); cb() };
  addEventListener('online', () => { st.online = true; cb(); sync() });
  addEventListener('offline', () => { st.online = false; cb() });
  document.addEventListener('visibilitychange', () => document.hidden || sync());
  setInterval(() => document.hidden || sync(), 20000);
}
export const all = k => [...rec.values()].filter(r => r.kind === k && r.data);
export const get = (k, i) => rec.get(key(k, i));

// Scrive subito sul telefono; l'invio avviene quando possibile. data null = eliminato.
export async function put(list) {
  const t = tx('readwrite'), R = t.objectStore('rec'), O = t.objectStore('out'), end = done(t);
  for (const [kind, id, data] of list) {
    const k = key(kind, id), old = rec.get(k), base = old ? old.seq : 0;
    const n = { kind, id, data, by: st.me.email, conflict: false, seq: base, ts: Math.max(Date.now() + (meta.skew || 0), (old ? old.ts : 0) + 1) };
    rec.set(k, n); R.put(n, k);
    if (!st.demo) { const g = O.get(k); g.onsuccess = () => O.put({ op: uid(), kind, id, data, ts: n.ts, base: g.result ? g.result.base : base }, k) }
  }
  cb(); await end; await count(); chan && chan.postMessage(1); cb();
  clearTimeout(timer); timer = setTimeout(sync, 500);
}

class Net extends Error {}
class Denied extends Error {}
async function http(path, body, token) {
  let r; const c = new AbortController(), w = setTimeout(() => c.abort(), 20000);
  try { r = await fetch(cfg.url + path, { method: 'POST', headers: { apikey: cfg.key, 'Content-Type': 'application/json', ...(token && { Authorization: 'Bearer ' + token }) }, body: JSON.stringify(body), signal: c.signal }) }
  catch { throw new Net('rete') } finally { clearTimeout(w) }
  const j = await r.json().catch(() => null);
  if (r.status >= 500 || r.status === 429) throw new Net('server');
  if (!r.ok) throw Object.assign(new Denied(j?.message || j?.msg || j?.error_description || 'errore'), { status: r.status });
  return j;
}
const keep = a => setMeta({ auth: { access: a.access_token, refresh: a.refresh_token, exp: Date.now() + a.expires_in * 1000 } });
async function token() {
  meta.auth = await req(tx('readonly').objectStore('meta').get('auth')); // un'altra scheda può averlo rinnovato
  if (!meta.auth) throw new Denied('login');
  if (meta.auth.exp < Date.now() + 60000) {
    try { await keep(await http('/auth/v1/token?grant_type=refresh_token', { refresh_token: meta.auth.refresh })) }
    catch (e) { if (e instanceof Denied) { await setMeta({ auth: null }); st.needLogin = true } throw e }
  }
  return meta.auth.access;
}
export const rpc = async (f, a) => http('/rest/v1/rpc/' + f, a, await token());

async function merge(records, extra, sent) {
  const t = tx('readwrite'), R = t.objectStore('rec'), O = t.objectStore('out'), end = done(t);
  if (sent) for (const [k, op] of sent) { const g = O.get(k); g.onsuccess = () => { if (g.result && g.result.op === op) O.delete(k) } }
  for (const r of records) {
    const k = key(r.kind, r.id), g = O.get(k);
    g.onsuccess = () => { if (g.result) return; rec.set(k, r); R.put(r, k) }; // una modifica locale non inviata ha la precedenza
  }
  for (const k in extra) { meta[k] = extra[k]; t.objectStore('meta').put(extra[k], k) }
  await end; await count();
}
async function run() {
  if (st.demo || !st.me || st.needLogin) return;
  try {
    for (let i = 0; i < 50; i++) {
      const t = tx('readonly').objectStore('out'), [ks, vs] = await Promise.all([req(t.getAllKeys(null, 200)), req(t.getAll(null, 200))]);
      if (!ks.length) break;
      const a = await rpc('push', { ops: vs });
      st.rejected += a.rejected.length;
      await merge(a.records, { skew: a.now - Date.now() }, ks.map((k, j) => [k, vs[j].op]));
      if (a.rejected.length) meta.seq = 0; // riprende dal server ciò che è stato rifiutato
    }
    const p = await rpc('pull', { since: meta.seq || 0 });
    await merge(p.records, { seq: p.seq, me: p.me, names: p.names, last: Date.now(), skew: p.now - Date.now() });
    st.me = p.me; st.names = p.names; st.last = meta.last; st.online = true;
    chan && chan.postMessage(1);
  } catch (e) {
    if (e instanceof Net) st.online = false;
    else if (e.message === 'not_member') { await wipe(); st.removed = true } // accesso tolto: via i dati dal telefono
    else if (e.message === 'login') st.needLogin = true;
    else if (e.status === 401) { await setMeta({ auth: { ...meta.auth, exp: 0 } }) }
    else if (!(e instanceof Denied)) throw e;
  }
  cb();
}
export const sync = () => busy ||= (navigator.locks ? navigator.locks.request('centro-sync', run) : run()).finally(() => busy = null);

export async function login(email, password) {
  const a = await http('/auth/v1/token?grant_type=password', { email, password }), mail = email.trim().toLowerCase();
  if (st.me && st.me.email !== mail) { if (st.out) throw new Denied('altro'); await wipe() }
  await keep(a); st.needLogin = false; st.removed = false;
  if (!st.me) { st.me = { email: mail, name: mail, role: 'staff' } }
  await sync();
  if (!st.me) throw new Denied('not_member');
  if (!meta.me) { await wipe(); throw new Net('rete') } // primo accesso: serve scaricare i dati
}
export async function wipe() {
  const t = tx('readwrite'); for (const s of ['rec', 'out', 'meta']) t.objectStore(s).clear(); await done(t);
  rec.clear(); meta = {}; Object.assign(st, { me: null, names: {}, out: 0, last: 0, needLogin: false }); chan && chan.postMessage(1);
}
export const logout = async () => { const t = meta.auth?.access; await wipe(); if (t) http('/auth/v1/logout', {}, t).catch(() => {}); cb() };
// Prova: ingressi simulati, stessi dati per tutti. null = torna alla schermata d'ingresso.
export const DEMO = { sara: ['Sara', 'admin'], rita: ['Rita', 'lead'], marta: ['Marta', 'staff'] };
export async function demoAs(id, rows) {
  const names = { prova: 'Sara' }; for (const k in DEMO) names[k] = DEMO[k][0];
  const as = i => setMeta({ names, me: i ? { email: i, name: DEMO[i][0], role: DEMO[i][1] } : null }).then(read);
  if (id && !rec.size) { await as('sara'); await put(rows) }
  await as(id); chan && chan.postMessage(1);
}
// Chiede al browser di non cancellare i dati. false = potrebbe cancellarli (es. Brave con pulizia alla chiusura).
export const persist = async () => { try { return await navigator.storage.persist() } catch { return false } };
