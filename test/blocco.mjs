// SPDX-License-Identifier: AGPL-3.0-or-later | Copyright (C) 2026 alessandrodpelle-maker
// Un'altra finestra congelata a metà lettura tiene occupata la memoria del telefono.
import { chromium } from 'playwright-core'; import { start } from './server.mjs';
const s = await start(); s.srv.demo = true; const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome' });
const c = await b.newContext({ viewport: { width: 360, height: 664 }, isMobile: true, hasTouch: true, locale: 'it-IT' });
const p = await c.newPage(); p.setDefaultTimeout(3000); p.on('pageerror', e => console.log('ERR', e.message)); await p.goto(s.url); await p.tap('[data-id=marta]'); await p.waitForSelector('.rb'); await p.waitForTimeout(700);
const q = await c.newPage(); await q.goto(s.url + 'demo.js'); await q.evaluate(() => new Promise(r => { const o = indexedDB.open('centro-prova'); o.onsuccess = () => { const t = o.result.transaction(['rec', 'out', 'meta']).objectStore('meta'); const loop = () => { t.get('x').onsuccess = loop }; loop(); r() } }));
await p.bringToFront(); await p.tap('.rb'); await p.tap('#dg [data-id=sara]'); await p.waitForTimeout(700);
console.log('ruolo dopo il tocco:', (await p.innerText('.rb')).replace(/\n/g, ' '), '| finestra aperta:', await p.evaluate(() => document.querySelector('#dg').open)); 
if (process.argv[2]) { await p.tap('.tick'); await p.waitForTimeout(5000); console.log('avviso:', await p.innerText('#toast')); await q.close(); await p.waitForTimeout(500); await p.reload(); await p.waitForSelector('.rb'); console.log('dopo riapertura:', (await p.innerText('.rb')).replace(/\n/g, ' '), await p.locator('.tick[aria-pressed=true]').count()) }
process.exit()
