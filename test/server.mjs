// Finto Supabase per le prove: SQL vero (PGlite), accesso finto.
import { PGlite } from '@electric-sql/pglite'; import http from 'node:http'; import fs from 'node:fs';
export async function start(port = 0) {
  const pg = new PGlite();
  await pg.exec(`create role anon; create role authenticated; create schema auth; grant usage on schema auth to authenticated;
    create function auth.jwt() returns jsonb language sql stable as $$ select current_setting('request.jwt.claims')::jsonb $$;`);
  await pg.exec(fs.readFileSync(new URL('../server/schema.sql', import.meta.url), 'utf8'));
  await pg.exec(`insert into members values('seg@example.com','Sara','admin'),('resp@example.com','Rita','lead'),('marta@example.com','Marta','staff'),('luca@example.com','Luca','staff')`);
  const rpc = (mail, f, a) => pg.transaction(async t => {
    await t.query(`select set_config('request.jwt.claims',$1,true)`, [JSON.stringify({ email: mail })]); await t.exec('set local role authenticated');
    const k = Object.keys(a); return (await t.query(`select ${f}(${k.map((x, i) => `${x} => $${i + 1}`).join(',')}) as r`, k.map(x => a[x]))).rows[0].r });
  const T = { html: 'text/html', js: 'text/javascript', css: 'text/css', png: 'image/png', woff2: 'font/woff2', webmanifest: 'application/manifest+json' };
  const srv = http.createServer(async (q, s) => {
    const u = new URL(q.url, 'http://x'), j = (c, o) => { s.writeHead(c, { 'content-type': 'application/json' }); s.end(JSON.stringify(o)) };
    if (q.method === 'GET') { const f = u.pathname.replace(/^\/centro\//, '') || 'index.html'; if (f === 'config.js' && !srv.demo) { s.writeHead(200, { 'content-type': T.js }); return s.end(`self.CENTRO={url:location.origin,key:'k'}`) }
      try { const b = fs.readFileSync(new URL('../docs/' + f, import.meta.url)); s.writeHead(200, { 'content-type': T[f.split('.').pop()] }); return s.end(b) } catch { return j(404, {}) } }
    let b = ''; for await (const c of q) b += c; b = JSON.parse(b || '{}');
    if (u.pathname === '/auth/v1/token') { const m = b.email || b.refresh_token; if (b.email && b.password !== 'x') return j(400, { msg: 'no' }); return j(200, { access_token: m, refresh_token: m, expires_in: 3600 }) }
    if (u.pathname.startsWith('/rest/v1/rpc/')) { try { j(200, await rpc(q.headers.authorization.slice(7), u.pathname.split('/').pop(), b)) } catch (e) { j(403, { message: e.message }) } return }
    j(200, {}) });
  await new Promise(r => srv.listen(port, '127.0.0.1', r)); return { pg, rpc, srv, url: `http://127.0.0.1:${srv.address().port}/centro/` };
}
