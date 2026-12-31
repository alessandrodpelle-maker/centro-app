// SPDX-License-Identifier: AGPL-3.0-or-later | Copyright (C) 2026 alessandrodpelle-maker
// Novità tra dispositivi senza forzare niente: tempo di arrivo, carico su Google con venti dispositivi, errori passeggeri. Uso: node test/veloce.mjs
import { chromium } from 'playwright-core'; import assert from 'node:assert'; import fs from 'node:fs'; import { start } from './server.mjs';
const s = await start(), b = await chromium.launch({ executablePath: fs.existsSync('/usr/bin/google-chrome') ? '/usr/bin/google-chrome' : '/opt/pw-browsers/chromium' });
const now = Date.now(), oggi = new Date().toLocaleDateString('sv'), push = (...o) => s.rpc('seg@example.com', 'push', { ops: o.map(([kind, id, data]) => ({ op: crypto.randomUUID(), kind, id, data, ts: now, base: 0 })) });
await push(['period', 'p', { name: 'Prova', days: [oggi] }], ['group', 'g1', { name: 'Gruppo 1', ord: 1 }], ...Array.from({ length: 20 }, (_, i) => ['kid', 'k' + i, { cog: 'Cognome' + i, nome: 'Nome' + i, gr: 'g1', bk: { p: { [oggi]: { c: 'G', l: 'm' } } } }]));
// come il vero indirizzo: ogni risposta impiega circa 1,3 secondi
let insieme = 0, max = 0, tot = 0, guasto = 0; const nuovo = async i => { const c = await b.newContext({ viewport: { width: 360, height: 700 }, serviceWorkers: 'block' }), p = await c.newPage(); p.on('pageerror', e => { console.log('ERR', e.message); process.exitCode = 1 });
  await p.route('**/exec', async r => { insieme++; tot++; max = Math.max(max, insieme); await new Promise(f => setTimeout(f, 1300)); insieme--; if (guasto > 0) { guasto--; return r.fulfill({ status: 200, contentType: 'text/html', headers: { 'access-control-allow-origin': '*' }, body: 'errore' }) } r.continue() });
  await p.goto(s.url); await p.fill('#l-e', ['seg', 'resp', 'marta', 'luca'][i % 4] + '@example.com'); await p.fill('#l-p', 'x'); await p.click('#lf .btn'); await p.waitForSelector('.row', { timeout: 60000 }); return p };
try {
  const P = []; for (let i = 0; i < 20; i += 5) P.push(...await Promise.all([0, 1, 2, 3, 4].map(j => nuovo(i + j))));
  const [a, z] = P, T = []; tot = max = 0; const t0 = Date.now();
  for (let i = 0; i < 6; i++) { const t = Date.now(); await a.click(`.tick >> nth=${i}`); await z.waitForFunction(i => document.querySelectorAll('.tick')[i].getAttribute('aria-pressed') === 'true', i, { timeout: 20000 }); T.push((Date.now() - t) / 1000); await a.waitForTimeout(700) }
  console.log('secondi per arrivare', T.map(x => x.toFixed(1)).join(' ')); assert.ok(Math.max(...T) < 13, 'arrivo lento');
  const m = tot / ((Date.now() - t0) / 6e4); console.log('venti dispositivi: richieste al minuto', Math.round(m), 'insieme al massimo', max); assert.ok(max < 25 && m < 260, 'troppe richieste');
  await Promise.all(P.slice(2).map(p => p.context().close())); guasto = 1; await z.waitForTimeout(9000); assert.equal(guasto, 0); assert.match(await z.textContent('#net'), /In rete/); console.log('ok un errore passeggero non fa scrivere Offline');
  guasto = 99; await z.waitForTimeout(1); const f0 = tot; await a.context().close(); await z.waitForFunction(() => /Offline/.test(document.querySelector('#net').textContent), null, { timeout: 40000 }); guasto = 0; await z.waitForFunction(() => /In rete/.test(document.querySelector('#net').textContent), null, { timeout: 60000 }); console.log('ok riprende da sola');
  await z.click('#net'); await z.click('[data-a=ora]'); await z.waitForFunction(() => document.querySelector('[data-a=ora]').textContent === 'Aggiornato', null, { timeout: 9000 }); console.log('ok aggiorna ora');
  console.log(process.exitCode ? 'PROBLEMI VELOCE' : 'TUTTO OK VELOCE') } catch (e) { console.log(e.stack.slice(0, 900)); process.exitCode = 1 } finally { await b.close(); process.exit() }
