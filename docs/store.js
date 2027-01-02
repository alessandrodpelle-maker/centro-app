// SPDX-License-Identifier: AGPL-3.0-or-later | Copyright (C) 2026 alessandrodpelle-maker
// Dati sul telefono (IndexedDB), coda delle modifiche da inviare e sincronizzazione.
export const rec = new Map();          // 'tipo|id' -> {kind,id,data,ts,by,conflict,seq}
export const st = { me: null, names: {}, out: 0, altri: 0, c: 'c1', centri: [], online: navigator.onLine, last: 0, needLogin: false, demo: false, rejected: 0 };
const cfg = self.CENTRO || {};
let scelta; try { scelta = localStorage.getItem('centro-prova') } catch {}
st.linked = !!cfg.url; st.demo = !cfg.url || scelta === '1';
// anche con il centro collegato si può aprire la prova con i nomi inventati, e tornare indietro: archivi separati
export const trial = on => { try { on ? localStorage.setItem('centro-prova', '1') : localStorage.removeItem('centro-prova') } catch {} location.reload() };
// Più centri: ognuno ha il suo archivio sul telefono, così i dati non si mescolano. Le preferenze del dispositivo sono comuni.
const pre = st.demo ? 'centro-prova' : 'centro', nomeDb = c => pre + (c === 'c1' ? '' : '-' + c);
const LS = (k, v) => { k = pre + '-' + k; try { if (v === undefined) return JSON.parse(localStorage.getItem(k)); v === null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)) } catch {} return v ?? null };
const scegli = c => { try { sessionStorage.setItem(pre + '-attivo', c) } catch {} LS('attivo', c) }; // ogni finestra resta sul suo centro
{ let s; try { s = sessionStorage.getItem(pre + '-attivo') } catch {} st.c = s || LS('attivo') || 'c1' }
export const cname = () => st.centri.find(c => c.id === st.c)?.name || '';
// cambiare centro ricarica la pagina: nessuna richiesta in corso può finire nell'archivio sbagliato
export const center = c => { if (c === st.c || !st.centri.some(x => x.id === c)) return; scegli(c); try { sessionStorage.setItem('centro-cambio', '1') } catch {} location.reload() };
export const setCenter = async (id, name, from) => {
  if (!st.demo) { st.centri = LS('elenco', await rpc('set_center', { ...(id && { id }), ...(from && { from }), name })); return cb() }
  const l = tutti(); if (l.some(c => c.id !== id && c.name.toLowerCase() === name.toLowerCase())) throw new Error('doppio');
  id ? l.find(c => c.id === id).name = name : l.push({ id: 'c' + (l.length + 1), name }); LS('elenco', l); demoMe(); cb();
};
const auth = () => LS('auth')?.token;
let db, stale = false, meta = {}, cb = () => {}, timer, busy = null;
let chan; const apriCanale = () => { chan && chan.close(); chan = 'BroadcastChannel' in self ? new BroadcastChannel(nomeDb(st.c)) : null; if (chan) chan.onmessage = async () => { if (document.hidden) return void (stale = true); await read(); cb() } }; // una finestra nascosta non deve occupare l'archivio
const key = (k, i) => k + '|' + i;
const uid = () => crypto.randomUUID();
export const newId = () => uid().slice(0, 13);

const req = r => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error) });
const done = t => new Promise((ok, no) => { t.oncomplete = ok; t.onerror = t.onabort = () => no(t.error) });
const tx = m => db.transaction(['rec', 'out', 'meta'], m);
const apri = c => { const r = indexedDB.open(nomeDb(c), 1); r.onupgradeneeded = () => { for (const s of ['rec', 'out', 'meta']) r.result.createObjectStore(s) }; return req(r) };
// Il sistema può chiudere l'archivio mentre l'app è in secondo piano: si riapre da solo.
const connect = async () => { db = await apri(st.c); db.onclose = () => db = null; db.onversionchange = () => { db.close(); db = null } };
const ready = async () => { try { db.transaction('meta') } catch { await connect() } };
const within = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('attesa')), ms))]);
const setMeta = async o => { Object.assign(meta, o); await ready(); const t = tx('readwrite'); for (const k in o) t.objectStore('meta').put(o[k], k); await done(t) };

const attese = (c, n) => { const a = LS('attesa') || {}; if (n !== undefined) { if (n) a[c] = n; else delete a[c]; LS('attesa', a) } st.altri = Object.entries(a).reduce((t, [k, v]) => t + (k === st.c ? 0 : v), 0) };
const count = async () => { st.out = await req(tx('readonly').objectStore('out').count()); if (!st.demo) attese(st.c, st.out) };
async function read() {
  await ready();
  const t = tx('readonly'), [rs, n, mk, mv] = await Promise.all([req(t.objectStore('rec').getAll()), req(t.objectStore('out').count()), req(t.objectStore('meta').getAllKeys()), req(t.objectStore('meta').getAll())]);
  rec.clear(); rs.forEach(r => rec.set(key(r.kind, r.id), r));
  meta = {}; mk.forEach((k, i) => meta[k] = mv[i]);
  st.out = n; st.me = (st.demo ? demoMe() : meta.me || LS('io')) || null; if (!st.demo) { st.names = meta.names || {}; st.centri = LS('elenco') || []; attese(st.c, n) } st.last = meta.last || 0; st.sheet = meta.sheet; st.fogli = meta.fogli || null; st.needLogin = !st.demo && !!st.me && !auth();
}
export async function open(onChange) {
  cb = onChange;
  await connect(); await read();
  if (!st.demo && auth() && LS('auth').url !== cfg.url) await wipe(); // il centro è passato a un altro foglio: si riparte da quello
  apriCanale();
  addEventListener('online', () => { st.online = true; cb(); sync() });
  addEventListener('offline', () => { st.online = false; cb() });
  document.addEventListener('visibilitychange', async () => { if (document.hidden) return; if (stale) { stale = false; await read(); cb() } sync() });
  // Novità dagli altri: spesso mentre si usa l'app, più di rado se resta aperta e ferma, mai se è nascosta.
  // Tutte le richieste contano sullo stesso account Google (30 insieme al massimo): i tempi variano un po', così i telefoni non chiedono tutti nello stesso istante.
  let usata = Date.now(), ultima = Date.now();
  for (const t of ['pointerdown', 'pointermove', 'keydown', 'scroll']) addEventListener(t, () => { const fermo = Date.now() - usata; usata = Date.now(); if (fermo > 6e4 && !document.hidden) sync() }, { capture: true, passive: true });
  setInterval(() => { const f = Date.now() - usata, ogni = Math.max(f < 3e5 ? 6000 : f < 18e5 ? 15000 : 30000, Math.min(60000, errori && 5000 * 2 ** errori)) * (.85 + Math.random() * .3);
    if (busy) ultima = Date.now(); else if (!document.hidden && Date.now() - ultima >= ogni) { ultima = Date.now(); sync() } }, 1000);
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
    await end; await count(); chan && chan.postMessage(1); cb(); clearTimeout(timer); timer = setTimeout(sync, 300);
  };
  st.saving = (st.saving || 0) + 1; const p = save().finally(() => st.saving--); await within(p, 4000);
}

class Net extends Error {}
class Denied extends Error {}
// Il foglio Google del centro risponde a un solo indirizzo. Testo semplice: così il browser non fa la richiesta preliminare, che Google rifiuta.
async function http(f, a, t, c) {
  if (st.demo) throw new Error('prova'); // dalla prova non parte mai niente: ciò che vi si importa resta su questo dispositivo
  let r, j; const x = new AbortController(), w = setTimeout(() => x.abort(), 45000);
  try { r = await fetch(cfg.url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ f, a, t, c }), signal: x.signal }); j = await r.json().catch(() => null) }
  catch { throw new Net('rete') } finally { clearTimeout(w) }
  if (!j || j.err === 'server') throw new Net('server');
  if (j.err) throw new Denied(j.err);
  return j.r;
}
const keep = a => LS('auth', { token: a.token, url: cfg.url });
export async function rpc(f, a, c = st.c) {
  const t = auth(); if (!t) throw new Denied('login'); // un'altra scheda può averlo rinnovato
  return http(f, a, t, c);
}
export const password = async (vecchia, nuova) => keep(await rpc('my_password', { vecchia, nuova }));

// Elenco completo (il server lo manda quando cambia chi si può vedere): ciò che non c'è più va tolto dal dispositivo, tranne le modifiche ancora da inviare
const togli = (R, O, records, via = () => {}) => { const si = new Set(records.map(r => key(r.kind, r.id))), g = O.getAllKeys(); g.onsuccess = () => { const out = new Set(g.result), q = R.getAllKeys(); q.onsuccess = () => { for (const k of q.result) if (!si.has(k) && !out.has(k)) { R.delete(k); via(k) } } } };
async function merge(records, extra, sent, tutto) {
  const t = tx('readwrite'), R = t.objectStore('rec'), O = t.objectStore('out'), end = done(t);
  if (tutto) togli(R, O, records, k => rec.delete(k));
  if (sent) for (const [k, op] of sent) { const g = O.get(k); g.onsuccess = () => { if (g.result && g.result.op === op) O.delete(k) } }
  for (const r of records) {
    const k = key(r.kind, r.id), g = O.get(k);
    g.onsuccess = () => { if (g.result) return; rec.set(k, r); R.put(r, k) }; // una modifica locale non inviata ha la precedenza
  }
  for (const k in extra) { meta[k] = extra[k]; t.objectStore('meta').put(extra[k], k) }
  await end; await count();
}
// Un altro centro della stessa persona: invia ciò che è rimasto in attesa e tiene pronti i dati per quando manca la rete.
async function altro(c) {
  const d = await apri(c); d.onversionchange = () => d.close();
  try {
    const m = k => req(d.transaction('meta').objectStore('meta').get(k)); let since = await m('seq') || 0;
    const salva = async (records, extra, sent = [], tutto) => { const t = d.transaction(['rec', 'out', 'meta'], 'readwrite'), R = t.objectStore('rec'), O = t.objectStore('out'), end = done(t); if (tutto) togli(R, O, records);
      for (const [k, op] of sent) { const g = O.get(k); g.onsuccess = () => { if (g.result && g.result.op === op) O.delete(k) } }
      for (const r of records) { const k = key(r.kind, r.id), g = O.get(k); g.onsuccess = () => { if (!g.result) R.put(r, k) } }
      for (const k in extra) t.objectStore('meta').put(extra[k], k); await end };
    for (let i = 0; i < 50; i++) {
      const O = d.transaction('out').objectStore('out'), [ks, vs] = await Promise.all([req(O.getAllKeys(null, 200)), req(O.getAll(null, 200))]); if (!ks.length) break;
      const a = await rpc('push', { ops: vs }, c); st.rejected += a.rejected.length - annota(a, vs, new Map()); if (a.rejected.length) since = 0; await salva(a.records, {}, ks.map((k, j) => [k, vs[j].op]));
    }
    const p = await rpc('pull', { since, arc: await m('arc') || '' }, c); await salva(p.records, { seq: p.seq, arc: p.arc || '', me: p.me, names: p.names, sheet: p.sheet || '', fogli: p.fogli || null, last: Date.now(), skew: p.now - Date.now() }, [], p.tutto);
    attese(c, await req(d.transaction('out').objectStore('out').count())); if (chan) { const x = new BroadcastChannel(nomeDb(c)); x.postMessage(1); x.close() }
  } finally { d.close() }
}
const visti = new Set();
const altri = async () => { for (const c of st.centri) if (c.id !== st.c && (!visti.has(c.id) || LS('attesa')?.[c.id])) { const f = () => altro(c.id); await (navigator.locks ? navigator.locks.request('centro-sync-' + nomeDb(c.id), f) : f()); visti.add(c.id) } };
const svuota = async c => { const d = c === st.c ? (await ready(), db) : await apri(c), t = d.transaction(['rec', 'out', 'meta'], 'readwrite'), end = done(t); for (const s of ['rec', 'out', 'meta']) t.objectStore(s).clear(); await end; if (c !== st.c) d.close(); attese(c, 0) };
// la segreteria ha tolto l'accesso a questo centro: i suoi dati spariscono dal telefono e si passa a un altro
async function perso() { await svuota(st.c); const l = await rpc('centri', {}); if (!l.length) throw new Denied('not_member'); LS('elenco', l); scegli(l[0].id); location.reload() }
let errori = 0, visto = '';
// Modifiche arrivate dopo che il campo era stato archiviato: non entrano, ma chi le ha fatte le ritrova scritte qui finché non tocca "Ho visto"
const annota = (a, vs, R) => { const l = a.archived || []; if (!l.length) return 0; const nomeK = i => { const d = R.get(key('kid', i))?.data; return d ? d.cog + ' ' + d.nome : '' }, W = { att: 'Presenza', day: 'Nota del giorno', rep: 'Segnalazione', use: 'Turno in uno spazio', kid: 'Giorni di iscrizione', period: 'Date del campo' };
  LS('perse', [...(LS('perse') || []), ...l.map(x => { const o = vs.find(v => v.op === x.op), p = o.id.split('|'), g = /^\d{4}-/.test(p[0]) ? p[0].split('-').reverse().join('/') : '', k = o.kind === 'kid' ? o.id : o.kind === 'att' ? p[2] : p[1]; return { n: x.n, x: [W[o.kind] + (o.kind === 'att' && !o.data?.p ? ' tolta' : ''), nomeK(k), g, o.kind === 'rep' || o.kind === 'day' ? o.data?.t && '“' + o.data.t + '”' : ''].filter(Boolean).join(', ') } })].slice(-200)); return l.filter(x => a.rejected.includes(x.op)).length };
export const perse = via => via ? LS('perse', null) : LS('perse') || [];
const fantasmi = async (a, vs) => { const l = (a.archived || []).map(x => vs.find(v => v.op === x.op)).filter(o => !a.records.some(r => r.kind === o.kind && r.id === o.id)).map(o => key(o.kind, o.id)).filter(k => !rec.get(k)?.seq); if (!l.length) return; const t = tx('readwrite'), e = done(t); for (const k of l) { rec.delete(k); t.objectStore('rec').delete(k) } await e };
async function run() {
  if (st.demo || !st.me || st.needLogin) return;
  let novita = false;
  try {
    for (let i = 0; i < 50; i++) {
      const t = tx('readonly').objectStore('out'), [ks, vs] = await Promise.all([req(t.getAllKeys(null, 200)), req(t.getAll(null, 200))]);
      if (!ks.length) break;
      const a = await rpc('push', { ops: vs });
      st.rejected += a.rejected.length - annota(a, vs, rec);
      await merge(a.records, { skew: a.now - Date.now() }, ks.map((k, j) => [k, vs[j].op])); await fantasmi(a, vs); novita = true; cb();
      if (a.rejected.length) meta.seq = 0; // riprende dal server ciò che è stato rifiutato
    }
    const p = await rpc('pull', { since: meta.seq || 0, arc: meta.arc || '' });
    const via = (LS('elenco') || []).filter(c => !p.centri.some(x => x.id === c.id)); st.centri = LS('elenco', p.centri); LS('io', p.me); for (const c of via) await svuota(c.id);
    await merge(p.records, { seq: p.seq, arc: p.arc || '', me: p.me, names: p.names, sheet: p.sheet || '', fogli: p.fogli || null, last: Date.now(), skew: p.now - Date.now() }, null, p.tutto);
    st.me = p.me; st.names = p.names; st.sheet = p.sheet; st.fogli = p.fogli || null; st.last = meta.last; errori = 0;
    const v = JSON.stringify([p.me, p.names, p.centri, p.sheet, p.fogli]); if (p.records.length || p.tutto || v !== visto || !st.online) novita = true; visto = v; st.online = true;
    if (novita) { chan && chan.postMessage(1); cb() } const q = st.altri; await altri(); if (st.altri !== q) cb();
  } catch (e) {
    if (e.message === 'centro') return perso().catch(async x => { if (x.message === 'not_member') { await wipe(); st.removed = true; cb() } });
    novita = true; if (e instanceof Net) { if (e.message === 'server' && !errori) novita = false; else st.online = false; errori++ }
    else if (e.message === 'not_member') { await wipe(); st.removed = true } // accesso tolto: via i dati dal telefono
    else if (e.message === 'login') { LS('auth', null); st.needLogin = true }
    else if (!(e instanceof Denied)) throw e;
    if (novita) cb();
  }
}
// una modifica fatta mentre si sta già parlando con Google parte subito dopo, non al giro seguente
let ancora = false;
export const sync = () => { if (busy) { ancora = true; return busy } return busy = (navigator.locks ? navigator.locks.request('centro-sync-' + nomeDb(st.c), run) : run()).finally(() => { busy = null; if (ancora) { ancora = false; if (st.out) sync() } }) };

export async function login(email, password) {
  const a = await http('login', { email, password }), mail = email.trim().toLowerCase();
  if (st.me && st.me.email !== mail) { if (st.out + st.altri) throw new Denied('altro'); await wipe() }
  if (busy) await busy; keep(a); st.centri = LS('elenco', a.centri);
  if (!a.centri.length) { LS('auth', null); throw new Denied('not_member') }
  if (!a.centri.some(c => c.id === st.c)) { st.c = a.centri[0].id; scegli(st.c); db && db.close(); db = null; await connect(); await read(); apriCanale() }
  st.needLogin = false; st.removed = false;
  if (!st.me) { st.me = { email: mail, name: mail, role: 'staff' } }
  await sync();
  if (!st.me) throw new Denied('not_member');
  if (!meta.me) { await wipe(); throw new Net('rete') } // primo accesso: serve scaricare i dati
}
export async function wipe() {
  if (st.demo) { demoId = ''; try { localStorage.removeItem('centro-ruolo') } catch {} }
  for (const c of new Set([st.c, 'c1', ...(LS('elenco') || (st.demo ? tutti() : [])).map(c => c.id), ...Object.keys(LS('attesa') || {})])) await svuota(c);
  for (const k of ['perse', 'elenco', 'attesa', 'io', 'auth', 'attivo', 'prova-note', 'prova-persone']) LS(k, null); try { sessionStorage.removeItem(pre + '-attivo') } catch {} visti.clear();
  rec.clear(); meta = {}; Object.assign(st, { me: null, names: {}, out: 0, altri: 0, centri: [], last: 0, needLogin: false }); chan && chan.postMessage(1);
}
// Solo nella prova: cancella dal dispositivo tutto ciò che contiene, in tutti i suoi centri. Alla riapertura tornano i bambini inventati.
export async function ripristina() {
  if (!st.demo) throw new Error('solo prova');
  for (const c of new Set([st.c, 'c1', 'c2', ...tutti().map(c => c.id)])) await svuota(c);
  for (const k of ['elenco', 'prova-note', 'prova-persone']) LS(k, null); if (!['c1', 'c2'].includes(st.c)) scegli('c1');
  rec.clear(); chan && chan.postMessage(1); try { sessionStorage.setItem('centro-ripristino', '1') } catch {} location.reload();
}
export const logout = async () => { const t = auth(); await wipe(); if (t) http('logout', {}, t).catch(() => {}); cb() };
// Persone: nel centro vero le tiene Google; nella prova sono inventate e restano su questo dispositivo, come tutto il resto.
const GENTE = [['sara', 'Sara\u00a0Montanari', 'admin', [], '333 555 0201'], ['rita', 'Rita\u00a0Belmonte', 'lead', ['c1', 'c2'], '333 555 0202'], ['paolo', 'Paolo\u00a0Vieri', 'lead', ['c2'], ''], ['marta', 'Marta\u00a0Sereni', 'staff', ['c1', 'c2'], '333 555 0203']];
const gente = () => LS('prova-persone') || GENTE.map(([email, name, role, centers, phone]) => ({ email, mail: email + '@example.com', name, role, centers, phone, notes: (LS('prova-note') || []).includes(email) }));
const tutti = () => LS('elenco') || [{ id: 'c1', name: 'Zanè' }, { id: 'c2', name: 'Piovene' }], suoi = i => { const m = gente().find(m => m.email === i); return tutti().filter(c => !m || m.role === 'admin' || m.centers.includes(c.id)) };
export const demoCenters = i => suoi(i).map(c => c.name).join(' e ');
// I dati di un altro centro, solo da leggere: restano in memoria finché la finestra è aperta. Nella prova vengono da questo dispositivo
export async function altroCentro(c, righe) {
  if (!st.demo) return (await rpc('pull', { since: 0 }, c)).records.filter(r => r.data);
  const d = await apri(c), l = await req(d.transaction('rec').objectStore('rec').getAll()); d.close(); return (l.length ? l : righe.map(([kind, id, data]) => ({ kind, id, data }))).filter(r => r.data);
}
// Una sola riga in un altro centro (le assegnazioni degli istruttori): con Google va subito in rete, nella prova resta nel suo archivio qui
export async function scriviAltro(c, kind, id, data, seq, righe) {
  if (!st.demo) { const o = { op: uid(), kind, id, data, ts: Date.now() + (meta.skew || 0), base: seq }; return void await rpc('push', { ops: [o] }, c) }
  const d = await apri(c), t = d.transaction('rec', 'readwrite'), R = t.objectStore('rec'), end = done(t), n = await req(R.count()), riga = (kind, id, data, by, ts) => R.put({ kind, id, data, by: by || 'sara', conflict: false, seq: 0, ts: ts || Date.now() }, key(kind, id));
  if (!n) for (const r of righe) riga(...r); riga(kind, id, data, st.me.email); await end; d.close();
}
// Centro nuovo con l'anagrafica di un altro: scrive in ogni scheda copiata da quali campi arriva. Se non riesce, la scheda dice solo "Un altro centro"
export async function provenienza(da, a, dice) {
  if (st.demo || !a) return; const [v, n] = await Promise.all([da, a].map(async c => (await rpc('pull', { since: 0 }, c)).records)), L = v.filter(r => r.kind === 'period' && r.data).map(r => ({ id: r.id, ...r.data })), K = Object.fromEntries(v.filter(r => r.kind === 'kid' && r.data).map(r => [r.id, r.data]));
  const ops = n.filter(r => r.kind === 'kid' && r.data?.pre && K[r.id]).map(r => ({ op: newId() + newId(), kind: 'kid', id: r.id, data: { ...r.data, da: dice(K[r.id], L) }, ts: Date.now(), base: r.seq })).filter(o => o.data.da.length);
  for (let i = 0; i < ops.length; i += 200) await rpc('push', { ops: ops.slice(i, i + 200) }, a);
}
export const members = async () => st.demo ? gente() : rpc('list_members', {});
export const demoPeople = () => gente();
export async function setMember(m) {
  if (!st.demo) return rpc('set_member', m);
  const l = gente(), o = l.find(x => x.email === m.email || x.mail === m.email); if (!o && String(m.password || '').length < 8) throw new Error('corta'); if (o && o.email === st.me?.email && m.role !== 'admin') throw new Error('self');
  const { password, ...d } = m; o ? Object.assign(o, d, { email: o.email }) : l.push(d); LS('prova-persone', l); st.me = demoMe(); cb();
}
export async function delMember(email) {
  if (!st.demo) return rpc('del_member', { email }); if (email === st.me?.email) throw new Error('self'); LS('prova-persone', gente().filter(m => m.email !== email)); st.me = demoMe(); cb();
}
// Il ruolo di prova sta in localStorage: cambiarlo non dipende dall'archivio dei dati.
let demoId; const who = i => { const m = gente().find(m => m.email === i); return m ? { email: i, name: m.name, role: m.role, notes: m.role !== 'admin' && !!m.notes } : null };
const demoMe = () => { st.names = { prova: 'Sara' }; for (const m of gente()) if (m.role === 'admin' || m.centers.includes(st.c)) st.names[m.email] = m.name; try { demoId = localStorage.getItem('centro-ruolo') ?? demoId } catch {} st.centri = suoi(demoId || 'sara'); return who(demoId) || (demoId === undefined && meta.me ? who(meta.me.email) || who('sara') : null) };
export function demoAs(id, rows) {
  demoId = id || ''; try { localStorage.setItem('centro-ruolo', demoId) } catch {}
  if (id && !suoi(id).some(c => c.id === st.c)) { scegli(suoi(id)[0].id); try { sessionStorage.setItem('centro-cambio', '1') } catch {} location.reload(); return 'altrove' }
  st.centri = suoi(id || 'sara'); let p; if (id && !rec.size && rows.length) { st.me = who('sara'); p = put(rows) }
  st.me = who(demoId); chan && chan.postMessage(1); return p;
}
// Chiede al browser di non cancellare i dati. false = potrebbe cancellarli (es. Brave con pulizia alla chiusura).
export const persist = async () => { try { return await navigator.storage.persist() } catch { return false } };
