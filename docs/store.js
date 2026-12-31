// Dati sul telefono (IndexedDB), coda delle modifiche da inviare e sincronizzazione.
export const rec = new Map();          // 'tipo|id' -> {kind,id,data,ts,by,conflict,seq}
export const st = { me: null, names: {}, out: 0, online: navigator.onLine, last: 0, needLogin: false, demo: false, rejected: 0 };
const cfg = self.CENTRO || {};
let scelta; try { scelta = localStorage.getItem('centro-prova') } catch {}
st.linked = !!cfg.url; st.demo = !cfg.url || scelta === '1';
// anche con il centro collegato si può aprire la prova con i nomi inventati, e tornare indietro: archivi separati
export const trial = on => { try { on ? localStorage.setItem('centro-prova', '1') : localStorage.removeItem('centro-prova') } catch {} location.reload() };
let db, stale = false, meta = {}, cb = () => {}, timer, busy = null;
const chan = 'BroadcastChannel' in self ? new BroadcastChannel('centro') : null;
const key = (k, i) => k + '|' + i;
const uid = () => crypto.randomUUID();
export const newId = () => uid().slice(0, 13);

const req = r => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error) });
const done = t => new Promise((ok, no) => { t.oncomplete = ok; t.onerror = t.onabort = () => no(t.error) });
const tx = m => db.transaction(['rec', 'out', 'meta'], m);
// Il sistema può chiudere l'archivio mentre l'app è in secondo piano: si riapre da solo.
const connect = async () => { const r = indexedDB.open('centro' + (st.demo ? '-prova' : ''), 1); r.onupgradeneeded = () => { for (const s of ['rec', 'out', 'meta']) r.result.createObjectStore(s) }; db = await req(r); db.onclose = () => db = null; db.onversionchange = () => { db.close(); db = null } };
const ready = async () => { try { db.transaction('meta') } catch { await connect() } };
const within = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('attesa')), ms))]);
const setMeta = async o => { Object.assign(meta, o); await ready(); const t = tx('readwrite'); for (const k in o) t.objectStore('meta').put(o[k], k); await done(t) };

const count = async () => st.out = await req(tx('readonly').objectStore('out').count());
async function read() {
  await ready();
  const t = tx('readonly'), [rs, n, mk, mv] = await Promise.all([req(t.objectStore('rec').getAll()), req(t.objectStore('out').count()), req(t.objectStore('meta').getAllKeys()), req(t.objectStore('meta').getAll())]);
  rec.clear(); rs.forEach(r => rec.set(key(r.kind, r.id), r));
  meta = {}; mk.forEach((k, i) => meta[k] = mv[i]);
  st.out = n; st.me = (st.demo ? demoMe() : meta.me) || null; if (!st.demo) st.names = meta.names || {}; st.last = meta.last || 0; st.sheet = meta.sheet; st.needLogin = !st.demo && !!st.me && !meta.auth;
}
export async function open(onChange) {
  cb = onChange;
  await connect(); await read();
  if (!st.demo && meta.auth && meta.url !== cfg.url) await wipe(); // il centro è passato a un altro foglio: si riparte da quello
  if (chan) chan.onmessage = async () => { if (document.hidden) return void (stale = true); await read(); cb() }; // una finestra nascosta non deve occupare l'archivio
  addEventListener('online', () => { st.online = true; cb(); sync() });
  addEventListener('offline', () => { st.online = false; cb() });
  document.addEventListener('visibilitychange', async () => { if (document.hidden) return; if (stale) { stale = false; await read(); cb() } sync() });
  setInterval(() => document.hidden || sync(), 30000);
}
export const all = k => [...rec.values()].filter(r => r.kind === k && r.data);
export const get = (k, i) => rec.get(key(k, i));

// Scrive subito sul telefono; l'invio avviene quando possibile. data null = eliminato.
export async function put(list) {
  const w = list.map(([kind, id, data, by, at]) => {
    const k = key(kind, id), old = rec.get(k), base = old ? old.seq : 0;
    const n = { kind, id, data, by: by || st.me.email, conflict: false, seq: base, ts: at || Math.max(Date.now() + (meta.skew || 0), (old ? old.ts : 0) + 1) };
    rec.set(k, n); return [k, n, base];
  });
  cb(); // si vede subito, il salvataggio segue
  const save = async () => {
    await ready(); const t = tx('readwrite'), R = t.objectStore('rec'), O = t.objectStore('out'), end = done(t);
    for (const [k, n, base] of w) { R.put(n, k); if (!st.demo) { const g = O.get(k); g.onsuccess = () => O.put({ op: uid(), kind: n.kind, id: n.id, data: n.data, ts: n.ts, base: g.result ? g.result.base : base }, k) } }
    await end; await count(); chan && chan.postMessage(1); cb(); clearTimeout(timer); timer = setTimeout(sync, 500);
  };
  await within(save(), 4000);
}

class Net extends Error {}
class Denied extends Error {}
// Il foglio Google del centro risponde a un solo indirizzo. Testo semplice: così il browser non fa la richiesta preliminare, che Google rifiuta.
async function http(f, a, t) {
  let r, j; const c = new AbortController(), w = setTimeout(() => c.abort(), 45000);
  try { r = await fetch(cfg.url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ f, a, t }), signal: c.signal }); j = await r.json().catch(() => null) }
  catch { throw new Net('rete') } finally { clearTimeout(w) }
  if (!j || j.err === 'server') throw new Net('server');
  if (j.err) throw new Denied(j.err);
  return j.r;
}
const keep = a => setMeta({ auth: a.token, url: cfg.url });
export async function rpc(f, a) {
  await ready(); meta.auth = await req(tx('readonly').objectStore('meta').get('auth')); // un'altra scheda può averlo rinnovato
  if (!meta.auth) throw new Denied('login');
  return http(f, a, meta.auth);
}
export const password = async (vecchia, nuova) => keep(await rpc('my_password', { vecchia, nuova }));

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
    await merge(p.records, { seq: p.seq, me: p.me, names: p.names, sheet: p.sheet || '', last: Date.now(), skew: p.now - Date.now() });
    st.me = p.me; st.names = p.names; st.sheet = p.sheet; st.last = meta.last; st.online = true;
    chan && chan.postMessage(1);
  } catch (e) {
    if (e instanceof Net) st.online = false;
    else if (e.message === 'not_member') { await wipe(); st.removed = true } // accesso tolto: via i dati dal telefono
    else if (e.message === 'login') { await setMeta({ auth: null }); st.needLogin = true }
    else if (!(e instanceof Denied)) throw e;
  }
  cb();
}
export const sync = () => busy ||= (navigator.locks ? navigator.locks.request('centro-sync', run) : run()).finally(() => busy = null);

export async function login(email, password) {
  const a = await http('login', { email, password }), mail = email.trim().toLowerCase();
  if (st.me && st.me.email !== mail) { if (st.out) throw new Denied('altro'); await wipe() }
  await keep(a); st.needLogin = false; st.removed = false;
  if (!st.me) { st.me = { email: mail, name: mail, role: 'staff' } }
  await sync();
  if (!st.me) throw new Denied('not_member');
  if (!meta.me) { await wipe(); throw new Net('rete') } // primo accesso: serve scaricare i dati
}
export async function wipe() {
  if (st.demo) { demoId = ''; try { localStorage.removeItem('centro-ruolo') } catch {} }
  await ready();
  const t = tx('readwrite'); for (const s of ['rec', 'out', 'meta']) t.objectStore(s).clear(); await done(t);
  rec.clear(); meta = {}; Object.assign(st, { me: null, names: {}, out: 0, last: 0, needLogin: false }); chan && chan.postMessage(1);
}
export const logout = async () => { const t = meta.auth; await wipe(); if (t) http('logout', {}, t).catch(() => {}); cb() };
// Prova: ingressi simulati, stessi dati per tutti. null = torna alla schermata d'ingresso.
export const DEMO = { sara: ['Sara', 'admin'], rita: ['Rita', 'lead'], marta: ['Marta', 'staff'] };
// Il ruolo di prova sta in localStorage: cambiarlo non dipende dall'archivio dei dati.
let demoId; const who = i => DEMO[i] ? { email: i, name: DEMO[i][0], role: DEMO[i][1] } : null;
const demoMe = () => { st.names = { prova: 'Sara' }; for (const k in DEMO) st.names[k] = DEMO[k][0]; try { demoId = localStorage.getItem('centro-ruolo') ?? demoId } catch {} return who(demoId) || (demoId === undefined && meta.me ? who(meta.me.email) || who('sara') : null) };
export function demoAs(id, rows) {
  demoId = id || ''; try { localStorage.setItem('centro-ruolo', demoId) } catch {}
  let p; if (id && !rec.size) { st.me = who('sara'); p = put(rows) }
  st.me = who(demoId); chan && chan.postMessage(1); return p;
}
// Chiede al browser di non cancellare i dati. false = potrebbe cancellarli (es. Brave con pulizia alla chiusura).
export const persist = async () => { try { return await navigator.storage.persist() } catch { return false } };
