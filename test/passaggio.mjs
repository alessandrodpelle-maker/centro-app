// SPDX-License-Identifier: AGPL-3.0-or-later | Copyright (C) 2026 alessandrodpelle-maker
// Prova sempre apribile, e passaggio da un foglio Google a un altro.
import { chromium } from 'playwright-core'; import assert from 'node:assert'; import fs from 'node:fs'; import { start } from './server.mjs';
const s = await start(), z = await start(), b = await chromium.launch({ executablePath: fs.existsSync('/usr/bin/google-chrome') ? '/usr/bin/google-chrome' : undefined });
const c = await b.newContext({ viewport: { width: 320, height: 568 }, isMobile: true, hasTouch: true, locale: 'it-IT', serviceWorkers: 'block' }), p = await c.newPage(); p.setDefaultTimeout(6000); p.on('pageerror', e => { if (/waiting/.test(e.message)) return; console.log('ERR', e.message); process.exitCode = 1 });
const entra = async (mail, pw) => { await p.fill('#l-e', mail); await p.fill('#l-p', pw); await p.click('#lf .btn'); await p.waitForSelector('#net') };
try {
  s.g.G.configuraProva(); const pw = s.g.log.at(-1).match(/password (\S+):/)[1];
  await p.goto(s.url); await p.waitForSelector('#l-e'); await p.screenshot({ path: '/tmp/pa1.png' }); await p.click('[data-a=trial]'); await p.click('[data-a=as][data-id=marta]'); await p.waitForSelector('.tick'); await p.locator('.tick').first().click(); await p.waitForSelector('#t-a:text("1")');
  await p.click('.rb'); await p.click('#dg [data-a=trial]'); await p.waitForSelector('#l-e'); await entra('marta@example.com', pw); await p.waitForSelector('.tick'); assert.equal(await p.textContent('#t-a'), '0'); await p.locator('.tick').first().click(); for (let i = 0; i < 60 && !s.g.get('_dati').some(r => r[0] === 'att'); i++) await new Promise(r => setTimeout(r, 100));
  s.g.G.aggiornaFoglio(); assert.ok(s.g.get('ACCOGLIENZA').some(r => r.includes(true))); console.log('ok prova e centro separati, presenza nel foglio');
  s.srv.exec = z.exec; await p.reload(); await p.waitForSelector('#l-e'); await entra('seg@example.com', 'x'); await p.waitForSelector('#mn [data-a=newper]'); await p.click('nav [data-id=bam]'); assert.equal(await p.locator('.who').count(), 0); await p.reload(); await p.waitForSelector('#net'); assert.equal(await p.locator('#l-e').count(), 0); console.log('ok nuovo foglio: nessun dato del vecchio');
  console.log('TUTTO OK PASSAGGIO');
} catch (e) { console.log(e.message); process.exitCode = 1 } finally { await b.close(); process.exit() }
