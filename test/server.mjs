// SPDX-License-Identifier: AGPL-3.0-or-later | Copyright (C) 2026 alessandrodpelle-maker
// Finto Google per le prove: Code.gs vero, servizi Google simulati in memoria.
import http from 'node:http'; import fs from 'node:fs'; import vm from 'node:vm'; import crypto from 'node:crypto';
export function google() {
  let nid = 1; const fogli = [], props = {}, cache = {}, trig = [], log = [], uso = { celle: 0, chiamate: 0, prop: 0 }, bytes = b => [...b].map(x => x > 127 ? x - 256 : x);
  const err = m => { throw new Error('Google: ' + m) };
  class Foglio { constructor(n) { this.n = n; this.id = nid++; this.v = []; this.at = {}; this.R = 1000; this.C = 26; this.nasc = false }
    getName() { return this.n } setName(n) { this.n = n } getSheetId() { return this.id } hideSheet() { this.nasc = true } getMaxRows() { return this.R } getMaxColumns() { return this.C } setFrozenRows(n) { this.fr = n } getFrozenRows() { return this.fr || 0 } setRowHeights(r, n, h) { if (r + n - 1 > this.R) err('righe'); this.alte = [r, n, h] } setFrozenColumns(n) { this.ferme = n } getFrozenColumns() { return this.ferme || 0 } setColumnWidth(i, w) { if (i > this.C) err('colonna'); (this.larghe ||= [])[i - 1] = w }
    getLastRow() { for (let i = this.v.length; i; i--) if ((this.v[i - 1] || []).some(x => x !== '' && x !== undefined)) return i; return 0 }
    insertRowsAfter(_, n) { this.R += n } insertColumnsAfter(_, n) { this.C += n } getFilter() { return this.fi ? { remove: () => { this.fi = 0 } } : null } protect() { this.prot = 1; const p = { setDescription: () => p, addEditor() {}, getEditors: () => [], removeEditors() {}, canDomainEdit: () => false }; return p } deleteRow(r) { this.deleteRows(r, 1) } deleteRows(r, n) { this.v.splice(r - 1, n); this.R -= n }
    getRange(r, c, h = 1, w = 1) { const f = this; if (r < 1 || c < 1 || h < 1 || w < 1 || r + h - 1 > f.R || c + w - 1 > f.C) err(`intervallo fuori dal foglio ${f.n} ${[r, c, h, w]}`);
      const o = { setNumberFormat(x) { for (let j = c; j < c + w; j++) f.at[r + ':' + j] = x; o.fmt = x; if (r <= 2) for (let j = c; j < c + w; j++) f.at['c' + j] = x; return o }, setFontWeight: () => o, setBackground: () => o, setBackgrounds(m) { if (m.length !== h || m[0].length !== w) err('dimensioni diverse'); f.bg = m; return o }, setFontColor: () => o, setNote: () => o, setHorizontalAlignment: () => o, setVerticalAlignment: () => o, setBorder: (...a) => { if (a.length !== 6) err('bordi'); f.bordo = [r, c, h, w]; return o }, clearDataValidations() { f.ck = null; return o }, clear() { f.v = []; f.at = {}; return o }, insertCheckboxes() { f.ck = [r, c, h, w]; return o }, createFilter() { if (f.fi) err('filtro doppio'); f.fi = 1 }, setValue(x) { return o.setValues([[x]]) },
        getValues: () => (uso.celle += h * w, uso.chiamate++, 0) || Array.from({ length: h }, (_, i) => Array.from({ length: w }, (_, j) => f.v[r - 1 + i]?.[c - 1 + j] ?? '')),
        setValues(m) { uso.chiamate++; if (m.length !== h || m.some(q => q.length !== w)) err('dimensioni diverse'); m.forEach((q, i) => q.forEach((x, j) => { if (typeof x === 'string' && x[0] === '=') err('formula ' + x); if (String(x).length > 50000) err('cella troppo lunga'); if (typeof x === 'string' && x[0] === "'") x = x.slice(1); const testo = o.fmt === '@' || f.at['c' + (c + j)] === '@'; if (!testo && x !== '' && typeof x === 'string' && !isNaN(x)) x = Number(x); (f.v[r - 1 + i] ||= [])[c - 1 + j] = x })); return o } }; return o } }
  const file = {}, nuovo = (id, fogli) => file[id] = { getId: () => id, rename: n => { file[id].nome = n }, getSheets: () => [...fogli], getSheetByName: n => fogli.find(f => f.n === n) || null, insertSheet: n => { if (fogli.some(f => f.n.toLowerCase() === n.toLowerCase())) err('nome doppio'); const f = new Foglio(n); fogli.push(f); return f }, deleteSheet: f => fogli.splice(fogli.indexOf(f), 1), setActiveSheet: f => { if (!fogli.includes(f)) err('foglio'); file[id].att = f; return f }, moveActiveSheet: n => { const f = file[id].att; if (n < 1 || n > fogli.length) err('posizione'); fogli.splice(fogli.indexOf(f), 1); fogli.splice(n - 1, 0, f) } };
  const ss = nuovo('FOGLIO', fogli); ss.insertSheet('Foglio1'); const arch = []; nuovo('ARCHIVIO', arch);
  const G = { console: { log: x => log.push(x), error: x => console.log('CODE.GS', x) }, SpreadsheetApp: { getActiveSpreadsheet: () => ss, create: n => /archivio/.test(n) ? file.ARCHIVIO : (x => { x.nome = n; x.insertSheet('Foglio1'); return x })(nuovo('F' + nid++, [])), openById: i => file[i] || err('id'), flush() {} },
    PropertiesService: { getScriptProperties: () => ({ getProperty: k => ++uso.prop && k in props ? props[k] : null, setProperty: (k, v) => { uso.prop++; if (String(v).length > 9000) err('proprietà lunga'); props[k] = String(v) }, deleteProperty: k => delete props[k], getProperties: () => ({ ...props }) }) },
    CacheService: { getScriptCache: () => ({ get: k => k in cache ? cache[k] : null, put: (k, v) => { if (k.length > 250) err('chiave'); if (v.length < 1e5) cache[k] = v; else err('cache') }, remove: k => delete cache[k] }) },
    LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock() {} }) }, Session: { getEffectiveUser: () => ({ getEmail: () => 'Centro@example.com' }) },
    ScriptApp: { getProjectTriggers: () => trig, newTrigger: h => ({ timeBased: () => ({ everyMinutes: () => ({ create: () => trig.push({ getHandlerFunction: () => h }) }) }) }) },
    ContentService: { MimeType: { JSON: 1 }, createTextOutput: t => ({ setMimeType: () => t }) },
    Utilities: { Charset: { UTF_8: 1 }, DigestAlgorithm: { SHA_256: 1 }, getUuid: () => crypto.randomUUID(), computeHmacSha256Signature: (t, k) => bytes(crypto.createHmac('sha256', k).update(t).digest()), computeDigest: (_, t) => bytes(crypto.createHash('sha256').update(t).digest()), formatDate: (d, _, f) => f === 'HH:mm' ? d.toLocaleTimeString('it-IT', { timeZone: 'Europe/Rome', hour: '2-digit', minute: '2-digit' }) : d.toLocaleDateString('sv', { timeZone: 'Europe/Rome' }) } };
  vm.createContext(G); vm.runInContext(fs.readFileSync(new URL('../google/Code.gs', import.meta.url), 'utf8'), G);
  const post = o => JSON.parse(G.doPost({ postData: { contents: JSON.stringify(o) } }));
  return { G, ss, file, fogli, props, cache, trig, log, uso, post, get: n => [...fogli, ...arch].find(f => f.n === n)?.v };
}
export async function start(port = 0) {
  const g = google(); g.G.configura();
  for (const [email, nome, ruolo, centri] of [['seg@example.com', 'Sara', 'admin'], ['resp@example.com', 'Rita', 'lead'], ['marta@example.com', 'Marta', 'staff'], ['luca@example.com', 'Luca', 'staff'], ['paolo@example.com', 'Paolo', 'lead', ['c2']], ['anna@example.com', 'Anna', 'staff', ['c1', 'c2']]]) g.G.scriviPersona_({ email, nome, ruolo, centri }, 'x');
  const rpc = async (mail, f, a, c) => { const t = g.post({ f: 'login', a: { email: mail, password: 'x' } }).r.token, r = g.post({ f, a, t, c }); if (r.err) throw new Error(r.err); return r.r };
  // come Google: altro indirizzo, niente richiesta preliminare, risposta dopo un rinvio
  const pronte = {}, api = http.createServer(async (q, s) => { const H = { 'access-control-allow-origin': '*' };
    if (q.method === 'OPTIONS') { s.writeHead(405); return s.end() }
    if (q.method === 'GET') { s.writeHead(200, { ...H, 'content-type': 'application/json' }); return s.end(pronte[q.url]) }
    let b = ''; for await (const c of q) b += c; const u = '/echo' + crypto.randomUUID(); pronte[u] = g.G.doPost({ postData: { contents: b } }); s.writeHead(302, { ...H, location: u }); s.end() });
  await new Promise(r => api.listen(0, '127.0.0.1', r)); const exec = `http://127.0.0.1:${api.address().port}/exec`;
  const T = { html: 'text/html', js: 'text/javascript', css: 'text/css', png: 'image/png', woff2: 'font/woff2', webmanifest: 'application/manifest+json' };
  const srv = http.createServer((q, s) => { const f = new URL(q.url, 'http://x').pathname.replace(/^\/centro\//, '') || 'index.html';
    if (f === 'config.js') { s.writeHead(200, { 'content-type': T.js }); return s.end(`self.CENTRO={url:'${srv.demo ? '' : srv.exec || exec}'}`) }
    try { let b = fs.readFileSync(new URL('../docs/' + f, import.meta.url)); if (f === 'sw.js' && srv.sw) b = String(b).replace(/centro-\d+/, 'centro-999'); s.writeHead(200, { 'content-type': T[f.split('.').pop()] }); s.end(b) } catch { s.writeHead(404); s.end() } });
  await new Promise(r => srv.listen(port, '127.0.0.1', r)); return { g, rpc, srv, exec, url: `http://127.0.0.1:${srv.address().port}/centro/` };
}
