// Sunucuyu gerçekten başlatır (geçici klasör, rastgele kapı) ve hesap modunu dışarıdan dener.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { appCode } from './accounts.mjs';

const running = [];
async function start(env) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bt-test-'));
  const child = spawn(process.execPath, ['server/index.mjs'], { env: { ...process.env, PORT: '0', BACKTEST_DATA_DIR: dir, BACKTEST_ACCOUNTS: '', ...env } });
  running.push({ child, dir });
  const base = await new Promise((resolve, reject) => {
    let out = '';
    child.stdout.on('data', (d) => {
      out += d;
      const m = /http:\/\/localhost:\d+/.exec(out);
      if (m) resolve(m[0]);
    });
    child.once('exit', () => reject(new Error('sunucu başlamadı')));
  });
  const call = async (method, url, { cookie, body, headers } = {}) => {
    const r = await fetch(base + url, { method, redirect: 'manual', headers: { ...(cookie ? { cookie } : {}), ...headers }, body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body) });
    const text = await r.text();
    let json = null;
    try {
      json = JSON.parse(text);
    } catch {
      /* json değil */
    }
    return { status: r.status, json, headers: r.headers, cookie: r.headers.get('set-cookie')?.split(';')[0] };
  };
  return { call, dir, base };
}
afterAll(async () => {
  for (const { child, dir } of running) {
    await new Promise((r) => (child.once('exit', r), child.kill()));
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

const makeAdmin = (dir, ...args) => {
  const r = spawnSync(process.execPath, ['server/make-admin.mjs', ...args], { env: { ...process.env, BACKTEST_DATA_DIR: dir }, encoding: 'utf8' });
  return { status: r.status, password: /Parola: +(\S+)/.exec(r.stdout)?.[1], secret: /anahtarı: +([A-Z2-7 ]+)/.exec(r.stdout)?.[1].replaceAll(' ', '') };
};
const step = (d = 0) => Math.floor(Date.now() / 30_000) + d;

const session = (id, extra = {}) => ({ id, name: id, updatedAt: 1, initialBalance: 1000, trades: [], ...extra });

describe('hesap modu', () => {
  let s;
  let ali;
  let veli;
  beforeAll(async () => {
    s = await start({ BACKTEST_ACCOUNTS: '1' });
    ali = (await s.call('POST', '/api/auth/register', { body: { email: 'Ali@Ornek.com', password: 'parola-ali' } })).cookie;
    veli = (await s.call('POST', '/api/auth/register', { body: { email: 'veli@ornek.com', password: 'parola-veli' } })).cookie;
  });

  it('girişsiz hiçbir veri verilmez, panel girişe yönlendirir', async () => {
    for (const u of ['/api/trades', '/api/sessions', '/api/sessions/s1', '/api/symbols', '/api/bars/EURUSD']) expect((await s.call('GET', u)).status).toBe(401);
    const r = await s.call('GET', '/panel');
    expect([r.status, r.headers.get('location')]).toEqual([302, '/giris']);
    expect((await s.call('GET', '/kayit', { cookie: ali })).headers.get('location')).toBe('/panel');
  });

  it('kullanıcı yalnızca kendi oturumlarını görür, değiştirir ve siler', async () => {
    expect((await s.call('PUT', '/api/sessions/s1', { cookie: ali, body: session('s1', { name: 'ali' }) })).status).toBe(200);
    expect((await s.call('GET', '/api/sessions', { cookie: veli })).json).toEqual([]);
    expect((await s.call('GET', '/api/sessions/s1', { cookie: veli })).status).toBe(404);
    await s.call('PUT', '/api/sessions/s1', { cookie: veli, body: session('s1', { name: 'veli' }) });
    await s.call('PUT', '/api/sessions/s1/shots/a.jpg', { cookie: ali, body: 'resim' });
    expect((await s.call('GET', '/api/sessions/s1/shots/a.jpg', { cookie: veli })).status).toBe(404);
    await s.call('DELETE', '/api/sessions/s1', { cookie: veli });
    expect((await s.call('GET', '/api/sessions/s1', { cookie: ali })).json.name).toBe('ali');
  });

  it('oturum listesi: kâr hedefi hepsinde, grafik yalnızca son oturumda', async () => {
    const extra = (updatedAt) => ({ updatedAt, preview: { tf: '5m', scale: 1, bars: [[1, 1, 1, 1, 1]] }, account: { rules: { type: 'prop', profitTargetPct: 8 }, state: { status: 'active' } } });
    for (const [id, at] of [['p1', 100], ['p2', 200]]) await s.call('PUT', `/api/sessions/${id}`, { cookie: ali, body: session(id, extra(at)) });
    const list = (await s.call('GET', '/api/sessions', { cookie: ali })).json.filter((x) => x.id[0] === 'p');
    expect(list.map((x) => [x.id, x.targetPct, !!x.preview])).toEqual([['p2', 8, true], ['p1', 8, false]]);
    for (const id of ['p1', 'p2']) await s.call('DELETE', `/api/sessions/${id}`, { cookie: ali });
  });

  it('kayıt ve giriş hataları', async () => {
    const reg = (email, password) => s.call('POST', '/api/auth/register', { body: { email, password } });
    expect((await reg('ali@ornek.com', 'baska-parola')).status).toBe(409);
    expect((await reg('gecersiz', 'uzun-parola')).status).toBe(400);
    expect((await reg('yeni@ornek.com', 'kisa')).status).toBe(400);
    const login = (email, password) => s.call('POST', '/api/auth/login', { body: { email, password } });
    const wrong = await login('ali@ornek.com', 'yanlis-parola');
    const missing = await login('yok@ornek.com', 'yanlis-parola');
    expect([wrong.status, wrong.json]).toEqual([missing.status, missing.json]);
    expect((await login(' ALI@ornek.com ', 'parola-ali')).status).toBe(200);
    expect((await s.call('POST', '/api/auth/login', { body: 'bozuk{' })).status).toBe(400);
  });

  it('art arda yanlış parola kilitlenir', async () => {
    const last = [];
    for (let i = 0; i < 11; i++) last.push((await s.call('POST', '/api/auth/login', { body: { email: 'kilit@ornek.com', password: 'x' } })).status);
    expect(last.at(9)).toBe(401);
    expect(last.at(10)).toBe(429);
  });

  it("kayıt sınırı Cloudflare arkasında ziyaretçi başınadır", async () => {
    const reg = (ip) => s.call('POST', '/api/auth/register', { body: { email: 'x', password: 'y' }, headers: { 'cf-connecting-ip': ip, 'x-forwarded-for': '173.245.48.1' } });
    for (let i = 0; i < 10; i++) await reg('10.0.0.1');
    expect((await reg('10.0.0.1')).status).toBe(429);
    expect((await reg('10.0.0.2')).status).toBe(400);
  });

  it('çerez HttpOnly; https arkasında Secure; başka siteden yazma reddedilir', async () => {
    const r = await s.call('POST', '/api/auth/login', { body: { email: 'ali@ornek.com', password: 'parola-ali' }, headers: { 'x-forwarded-proto': 'https' } });
    expect(r.headers.get('set-cookie')).toMatch(/HttpOnly; SameSite=Lax;.*Secure/);
    expect((await s.call('DELETE', '/api/sessions/s1', { cookie: ali, headers: { 'sec-fetch-site': 'cross-site' } })).status).toBe(403);
  });

  it('hesap ayarları: bilgiler, e-posta değiştirme, diğer cihazlardan çıkış', async () => {
    const headers = { 'cf-connecting-ip': '10.0.0.9' };
    const post = (action, cookie, body) => s.call('POST', `/api/auth/${action}`, { cookie, body, headers });
    const one = (await post('register', null, { email: 'eda@ornek.com', password: 'parola-eda' })).cookie;
    const two = (await post('login', null, { email: 'eda@ornek.com', password: 'parola-eda' })).cookie;
    await s.call('PUT', '/api/sessions/e1', { cookie: one, body: session('e1') });
    expect((await s.call('GET', '/api/account')).status).toBe(401);
    const info = (await s.call('GET', '/api/account', { cookie: one })).json;
    expect(info).toMatchObject({ logins: 2, sessions: 1, trades: 0, maxBytes: 200e6 });
    expect(info.bytes).toBeGreaterThan(0);

    expect((await post('email', one, { password: 'yanlis', email: 'eda2@ornek.com' })).status).toBe(403);
    expect((await post('email', one, { password: 'parola-eda', email: 'ali@ornek.com' })).status).toBe(409);
    expect((await post('email', one, { password: 'parola-eda', email: 'bozuk' })).status).toBe(400);
    expect((await post('email', one, { password: 'parola-eda', email: ' Eda2@Ornek.com ' })).json.user.email).toBe('eda2@ornek.com');
    expect((await post('login', null, { email: 'eda@ornek.com', password: 'parola-eda' })).status).toBe(401);

    expect((await post('others', one)).status).toBe(200);
    expect((await s.call('GET', '/api/sessions', { cookie: two })).status).toBe(401);
    expect((await s.call('GET', '/api/account', { cookie: one })).json.logins).toBe(1);
    expect((await s.call('GET', '/api/sessions', { cookie: ali })).status).toBe(200); // başka üyeye dokunmaz
  });

  it('sorun bildirme: yalnızca üye yazar, yalnızca yönetici okur, hesapla birlikte silinir', async () => {
    const headers = { 'cf-connecting-ip': '10.0.0.10', 'user-agent': 'Deneme/1' };
    const post = (url, cookie, body) => s.call('POST', url, { cookie, body, headers });
    const naz = (await post('/api/auth/register', null, { email: 'naz@ornek.com', password: 'parola-naz' })).cookie;
    expect((await post('/api/auth/feedback', null, { text: 'x' })).status).toBe(401);
    expect((await post('/api/auth/feedback', naz, { text: '  ' })).status).toBe(400);
    expect((await post('/api/auth/feedback', naz, { text: 'a'.repeat(3001) })).status).toBe(400);
    expect((await post('/api/auth/feedback', naz, { text: ' <b>Grafik</b> dondu ' })).status).toBe(200);
    expect((await post('/api/admin', naz, { password: 'parola-naz' })).status).toBe(404);
    const { password, secret } = makeAdmin(s.dir);
    const read = async (d) => (await post('/api/admin', null, { password, code: appCode(secret, step(d)) })).json.feedback;
    expect(await read(0)).toMatchObject([{ email: 'naz@ornek.com', text: '<b>Grafik</b> dondu', browser: 'Deneme/1' }]);
    for (let i = 0; i < 10; i++) await post('/api/auth/feedback', naz, { text: 'yine' });
    expect((await post('/api/auth/feedback', naz, { text: 'yine' })).status).toBe(429);
    await post('/api/auth/delete', naz, { password: 'parola-naz' });
    expect(await read(1)).toEqual([]);
    makeAdmin(s.dir, '--kaldir');
  });

  it('robots ve site haritası sitenin kendi adresini taşır', async () => {
    const text = async (p, headers) => (await fetch(s.base + p, { headers })).text();
    expect(await text('/robots.txt')).toContain(`Sitemap: ${s.base}/sitemap.xml`);
    expect(await text('/sitemap.xml', { 'x-forwarded-proto': 'https' })).toContain(`<loc>${s.base.replace('http', 'https')}/rehber</loc>`);
  });

  it('parola değişince eski girişler düşer; çıkış ve hesap silme her şeyi kapatır', async () => {
    const first = (await s.call('POST', '/api/auth/register', { body: { email: 'can@ornek.com', password: 'parola-can' } })).cookie;
    await s.call('PUT', '/api/sessions/c1', { cookie: first, body: session('c1') });
    expect((await s.call('POST', '/api/auth/password', { cookie: first, body: { password: 'yanlis', newPassword: 'yeni-parola' } })).status).toBe(403);
    const second = (await s.call('POST', '/api/auth/password', { cookie: first, body: { password: 'parola-can', newPassword: 'yeni-parola' } })).cookie;
    expect((await s.call('GET', '/api/sessions', { cookie: first })).status).toBe(401);
    expect((await s.call('GET', '/api/sessions', { cookie: second })).json).toHaveLength(1);
    const before = fs.readdirSync(path.join(s.dir, 'users')).length;
    expect((await s.call('POST', '/api/auth/delete', { cookie: second, body: { password: 'yeni-parola' } })).status).toBe(200);
    expect(fs.readdirSync(path.join(s.dir, 'users')).length).toBe(before - 1);
    expect((await s.call('GET', '/api/sessions', { cookie: second })).status).toBe(401);
    await s.call('POST', '/api/auth/logout', { cookie: veli, body: {} });
    expect((await s.call('GET', '/api/sessions', { cookie: veli })).status).toBe(401);
  });

  it('kişisel şablonlar hesaba kaydedilir, başka hesaba karışmaz, hesapla birlikte silinir', async () => {
    const url = '/api/templates/backtest.drawTemplates.rect';
    const veli2 = (await s.call('POST', '/api/auth/register', { body: { email: 'veli2@ornek.com', password: 'parola-veli' } })).cookie;
    expect((await s.call('GET', '/api/templates')).status).toBe(401);
    expect((await s.call('PUT', url, { cookie: ali, body: [{ name: 'Kutum' }] })).status).toBe(200);
    await s.call('PUT', url, { cookie: ali, body: [{ name: 'Kutum 2' }] });
    await s.call('PUT', url, { cookie: veli2, body: [{ name: 'Veli' }] });
    const list = async (cookie) => (await s.call('GET', '/api/templates', { cookie })).json;
    expect(await list(ali)).toEqual({ 'backtest.drawTemplates.rect': '[{"name":"Kutum 2"}]' });
    expect((await s.call('PUT', '/api/templates/baska', { cookie: ali, body: [] })).status).toBe(400);
    expect((await s.call('PUT', url, { cookie: ali, body: 'bozuk{' })).status).toBe(400);
    expect((await s.call('PUT', url, { cookie: ali, body: ['a'.repeat(200_001)] })).status).toBe(413);
    await s.call('DELETE', url, { cookie: ali });
    expect([await list(ali), Object.keys(await list(veli2))]).toEqual([{}, ['backtest.drawTemplates.rect']]);
    expect((await s.call('POST', '/api/auth/delete', { cookie: veli2, body: { password: 'parola-veli' } })).status).toBe(200);
  });

  it('uygulama kodu RFC 6238 örneğini tutar', () => {
    const secret = 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ'; // "12345678901234567890"
    expect([59, 1111111109, 20000000000].map((t) => appCode(secret, Math.floor(t / 30)))).toEqual(['287082', '081804', '353130']);
  });

  it('üye listesi üyelikten ayrı parola ve telefon kodu ister', async () => {
    const ip = (n) => ({ 'cf-connecting-ip': `10.1.0.${n}` });
    const boss = (await s.call('POST', '/api/auth/register', { body: { email: 'yonetici@ornek.com', password: 'parola-boss' } })).cookie;
    await s.call('PUT', '/api/sessions/y1', { cookie: boss, body: session('y1', { trades: [{ status: 'closed', pnl: 5 }, { status: 'open' }] }) });
    const page = async () => (await s.call('GET', '/admin')).status;
    const list = (body, n, headers) => s.call('POST', '/api/admin', { body, headers: { ...ip(n), ...headers } });
    // Kurulmadan önce böyle bir sayfa yok; üye hesabına yetki verilemez.
    expect([(await list({ password: 'parola-boss' }, 1)).status, await page(), makeAdmin(s.dir, 'yonetici@ornek.com').status]).toEqual([404, 404, 1]);
    const { password, secret } = makeAdmin(s.dir);
    const code = (d = 0) => appCode(secret, step(d));
    expect(password.length).toBe(20);
    expect(await page()).toBe(200);
    expect((await s.call('GET', '/api/me', { cookie: boss })).json.user).toEqual({ email: 'yonetici@ornek.com' });
    // İkisinden biri eksik ya da yanlışsa aynı yanıt
    const bad = [{}, { password }, { code: code() }, { password, code: '000000x' }, { password: 'parola-boss', code: code() }];
    const replies = [];
    for (const x of bad) replies.push(await list(x, 2));
    expect(new Set(replies.map((r) => `${r.status} ${r.json.error}`)).size).toBe(1);
    expect(replies[0].status).toBe(403);
    expect((await list({ password, code: code() }, 2)).status).toBe(429); // 5 denemeden sonra doğrusu da bekler
    expect((await list({ password, code: code() }, 3, { 'sec-fetch-site': 'cross-site' })).status).toBe(403);
    expect((await list({ password, code: code(-5) }, 3)).status).toBe(403); // eski kod

    const used = code();
    const ok = await list({ password, code: `${used.slice(0, 3)} ${used.slice(3)}` }, 4);
    expect([ok.status, ok.cookie, ok.headers.get('cache-control'), ok.json.lastLogin]).toEqual([200, undefined, 'no-store', 0]);
    expect(ok.json.members[0]).toMatchObject({ email: 'yonetici@ornek.com', sessions: 1, trades: 1 });
    expect(ok.json.members[0].bytes).toBeGreaterThan(50);
    expect(Math.abs(Date.now() - ok.json.members[0].lastSeen)).toBeLessThan(60_000);
    expect(JSON.stringify(ok.json.members)).not.toMatch(/password|parola|"id"/);
    expect(ok.json.diskFree).toBeGreaterThan(0);
    expect((await list({ password, code: used }, 5)).status).toBe(403); // görülen kod ikinci kez geçmez
    expect((await list({ password, code: code(1) }, 5)).json.lastLogin).toBeGreaterThan(Date.now() - 90_000);

    expect(makeAdmin(s.dir).password).not.toBe(password); // yenilenince eskisi ölür
    expect((await list({ password, code: code(1) }, 6)).status).toBe(403);
    makeAdmin(s.dir, '--kaldir');
    expect(await page()).toBe(404);
  });

  it('büyük gövde reddedilir', async () => {
    expect((await s.call('PUT', '/api/sessions/buyuk', { cookie: ali, body: session('buyuk', { x: 'a'.repeat(5_100_000) }) })).status).toBe(413);
  });
});

describe('işlem kaydı', () => {
  it('yalnızca üyenin kendi kapanmış işlemleri, son oturum önce', async () => {
    const s = await start({ BACKTEST_ACCOUNTS: '1' });
    const reg = async (email) => (await s.call('POST', '/api/auth/register', { body: { email, password: 'parola-deneme' } })).cookie;
    const [a, b] = [await reg('a@ornek.com'), await reg('b@ornek.com')];
    const closed = { id: 't1', status: 'closed', pnl: 5, review: { real: 'yes' } };
    await s.call('PUT', '/api/sessions/k1', { cookie: a, body: session('k1', { updatedAt: 1, trades: [closed, { status: 'open' }] }) });
    await s.call('PUT', '/api/sessions/k2', { cookie: a, body: session('k2', { updatedAt: 2, trades: [closed] }) });
    await s.call('PUT', '/api/sessions/k3', { cookie: a, body: session('k3', { updatedAt: 3 }) });
    expect((await s.call('GET', '/api/trades', { cookie: a })).json).toEqual(['k2', 'k1'].map((id) => ({ id, name: id, initialBalance: 1000, trades: [closed] })));
    expect((await s.call('GET', '/api/trades', { cookie: b })).json).toEqual([]);
  });
});

describe('yerel mod', () => {
  it('giriş istemez, eskisi gibi tek klasörü kullanır', async () => {
    const s = await start({});
    expect((await s.call('GET', '/api/me')).json).toEqual({ accounts: false, user: null });
    await s.call('PUT', '/api/sessions/s1', { body: session('s1') });
    expect((await s.call('GET', '/api/sessions')).json).toHaveLength(1);
    expect(fs.existsSync(path.join(s.dir, 'sessions', 's1.json'))).toBe(true);
    expect((await s.call('POST', '/api/auth/register', { body: { email: 'a@b.co', password: 'uzun-parola' } })).status).toBe(404);
  });
});
