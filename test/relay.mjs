// Parcours complet du relais contre un faux GitHub. PHP=/chemin/php node test/relay.mjs
import assert from 'node:assert/strict';
import http from 'node:http';
import { spawn } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { rmSync, readFileSync, existsSync } from 'node:fs';

const config = join(tmpdir(), `gdb-relay-${process.pid}.php`);
const calls = [];
let installs = 0;
const gh = http.createServer(async (q, r) => {
  let body = ''; for await (const c of q) body += c;
  calls.push({ at: `${q.method} ${q.url}`, auth: q.headers.authorization, body });
  const send = (s, o) => { r.writeHead(s, { 'content-type': 'application/json' }); r.end(o ? JSON.stringify(o) : ''); };
  if (q.url.includes('/conversions')) return send(201, { client_id: 'cid', client_secret: "s'ec", slug: 'gdb' });
  if (q.url === '/login/oauth/access_token') return send(200, JSON.parse(body).code === 'bon' ? { access_token: 'jeton' } : { error: 'bad' });
  if (q.url.startsWith('/user/installations')) return send(200, { total_count: installs });
  if (q.method === 'DELETE') return send(204);
  return send(404, {});
}).listen(8131, '127.0.0.1');
const SELF = 'http://127.0.0.1:8132/index.php';
const php = spawn(process.env.PHP || 'php', [...(process.env.PHP_EXT ? ['-n', '-d', `extension_dir="${process.env.PHP_EXT}"`, '-d', 'extension=curl'] : []), '-S', '127.0.0.1:8132', '-t', 'relay'], {
  env: { ...process.env, GDB_WEB: 'http://127.0.0.1:8131', GDB_API: 'http://127.0.0.1:8131', GDB_SITE: 'http://site.test', GDB_CONFIG: config, GDB_SELF: SELF }, stdio: 'ignore',
});
const get = (q, o = {}) => fetch(`${SELF}?a=${q}`, { redirect: 'manual', ...o });
const cookie = (r) => r.headers.get('set-cookie').split(';')[0];
const state = (u) => new URL(u).searchParams.get('state');
try {
  for (let i = 0; i < 40; i++) { try { await get('ready'); break; } catch { await new Promise((k) => setTimeout(k, 100)); } }
  assert.equal((await (await get('ready')).json()).ready, false);
  assert.equal((await get('login')).status, 503);
  assert.equal((await get('setup&key=faux')).status, 403);
  assert.equal((await get('created&code=abcdefghij&state=x')).status, 400);
  if (process.env.SETUP_KEY) {
    const s = await get(`setup&key=${process.env.SETUP_KEY}`);
    const html = await s.text();
    assert.match(html, /contents&quot;:&quot;read/);
    const st = /state=([0-9a-f]+)/.exec(html)[1];
    assert.equal((await get(`created&code=abcdefghij&state=${st}`, { headers: { cookie: cookie(s) } })).status, 200);
    assert.ok(existsSync(config));
    assert.match(readFileSync(config, 'utf8'), /client_secret/);
    assert.equal((await get(`setup&key=${process.env.SETUP_KEY}`)).status, 410);
    assert.equal((await (await get('ready')).json()).ready, true);
    // état falsifié
    assert.match(await (await get('callback&code=bon&state=faux', { headers: { cookie: 'gdb=autre' } })).text(), /expired/);
    // première visite : aucun dépôt choisi
    let l = await get('login');
    let back = await get(`callback&code=bon&state=${state(l.headers.get('location'))}`, { headers: { cookie: cookie(l) } });
    assert.match(back.headers.get('location'), /\/apps\/gdb\/installations\/new\?state=/);
    assert.ok(calls.some((c) => c.at.startsWith('DELETE')));
    // retour d'installation
    installs = 1;
    back = await get(`callback&code=bon&installation_id=1&state=${state(back.headers.get('location'))}`, { headers: { cookie: cookie(back) } });
    const page = await back.text();
    assert.match(page, /jeton/);
    assert.ok(page.includes(String.raw`"http:\/\/site.test"`), 'destinataire unique');
    assert.doesNotMatch(page, /s'ec|client_secret/);
    assert.match(await (await get('callback&error=access_denied')).text(), /denied/);
    const revoke = (origin) => get('revoke', { method: 'POST', headers: { origin, 'content-type': 'application/json' }, body: '{"token":"jeton"}' });
    assert.equal((await revoke('http://ailleurs.test')).status, 400);
    assert.equal((await revoke('http://site.test')).status, 204);
    assert.equal(calls.at(-1).body, '{"access_token":"jeton"}');
    assert.match(calls.at(-1).auth, /^Basic /);
  }
  console.log('relais : tout passe');
} finally { php.kill(); gh.close(); rmSync(config, { force: true }); }
