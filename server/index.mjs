// Yerel sunucu: veri dosyalarını, backtest oturumlarını ve arayüzü servis eder.
//   node server/index.mjs         -> derlenmiş arayüz (dist/)
//   node server/index.mjs --dev   -> Vite geliştirme modu (anında yenileme)
//   BACKTEST_ACCOUNTS=1           -> yayın modu: tanıtım sayfası, kayıt/giriş, kullanıcı başına ayrı oturum klasörü

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { exec } from 'node:child_process';
import { dailyBars } from '../shared/daily.js';
import { SYMBOLS } from '../shared/symbols.js';
import { isStaleWrite } from '../shared/sessionWrite.js';
import { summarizeSession } from '../shared/sessionSummary.js';
import { HttpError, limiter, loginCookie, openAccounts, readToken } from './accounts.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DATA_DIR = process.env.BACKTEST_DATA_DIR || path.join(ROOT, 'data');
const BARS_DIR = process.env.BACKTEST_BARS_DIR || path.join(DATA_DIR, 'bars-dukascopy');
const SESSIONS_DIR = path.join(DATA_DIR, 'sessions');
const DIST_DIR = path.join(ROOT, 'dist');
const PORT = Number(process.env.PORT || 3737);
const HOST = process.env.HOST || '127.0.0.1';
const DEV = process.argv.includes('--dev');
const OPEN = process.argv.includes('--open');

fs.mkdirSync(SESSIONS_DIR, { recursive: true });

const accounts = process.env.BACKTEST_ACCOUNTS === '1' ? openAccounts(path.join(DATA_DIR, 'accounts.db')) : null;
const USERS_DIR = path.join(DATA_DIR, 'users');
/** Hesap modunda kullanıcı başına sınırlar (yerelde sınır yok). */
const QUOTA = { sessions: 200, bytes: 200e6, sessionBody: 5e6, shotBody: 3e6, templateBody: 200_000 };
/** Kişisel şablon anahtarları: çizim türleri (tarayıcıdaki adlarla aynı) ve grafik şablonları. */
const TEMPLATE_KEY = /^backtest\.(drawTemplates?\.(trend|hline|vline|text|rect|fib|long|short)|chartTemplates)$/;
const limits = {
  login: limiter(10, 15 * 60_000), // e-posta + IP başına
  loginIp: limiter(50, 15 * 60_000),
  register: limiter(10, 60 * 60_000), // IP başına
  feedback: limiter(10, 60 * 60_000), // üye başına
  admin: limiter(5, 15 * 60_000), // IP başına
};
/** Hesap modundaki sayfalar. Yerelde her adres doğrudan paneli açar. */
const PAGES = { '/': '/site/index.html', '/giris': '/site/giris.html', '/kayit': '/site/kayit.html', '/hesap': '/site/hesap.html', '/gizlilik': '/site/gizlilik.html', '/kosullar': '/site/kosullar.html', '/rehber': '/site/rehber.html', '/panel': '/index.html' };

/** Arama motorlarına ve paylaşım kartlarına açık sayfalar. */
const PUBLIC_PAGES = ['/', '/rehber', '/kayit', '/giris', '/kosullar', '/gizlilik'];

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp', '.ico': 'image/x-icon', '.mp4': 'video/mp4', '.woff2': 'font/woff2' };

function sendJson(res, status, body) {
  const data = JSON.stringify(body);
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(data);
}

function readBuffer(req, limit) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (c) => {
      size += c.length;
      if (size > limit) reject(new HttpError(413, 'Gövde çok büyük'));
      else chunks.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

const readBody = async (req, limit = 20e6) => (await readBuffer(req, limit)).toString('utf8');

function parseJson(text) {
  try {
    const v = JSON.parse(text);
    if (v && typeof v === 'object') return v;
  } catch {
    /* aşağıda */
  }
  throw new HttpError(400, 'Geçersiz istek');
}

/**
 * Klasörü içeriğiyle siler. fs.rmSync kullanılmaz: Node 24'te Windows'ta ASCII dışı karakter
 * içeren yollarda (ör. "Masaüstü") hata vermeden hiçbir şey silmiyor.
 */
function removeDir(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) removeDir(p);
    else fs.unlinkSync(p);
  }
  fs.rmdirSync(dir);
}

const validId =(id) => /^[a-zA-Z0-9_-]{1,64}$/.test(id);

function dirSize(dir) {
  let sum = 0;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    sum += e.isDirectory() ? dirSize(p) : fs.statSync(p).size;
  }
  return sum;
}

function readMeta(id) {
  const metaPath = path.join(BARS_DIR, `${id}.json`);
  if (!fs.existsSync(metaPath) || !['bin', 'pack.br'].some((x) => fs.existsSync(path.join(BARS_DIR, `${id}.${x}`)))) return null;
  return JSON.parse(fs.readFileSync(metaPath, 'utf8'));
}

const daily = new Map();
/** Günlük mumlar (JSON metni): paketli veride hazır dosyadan, yerelde .bin'den bir kez hesaplanır. */
async function readDaily(id) {
  const file = path.join(BARS_DIR, `${id}.daily.json`);
  if (fs.existsSync(file)) return fs.promises.readFile(file, 'utf8');
  const meta = readMeta(id);
  const bin = path.join(BARS_DIR, `${id}.bin`);
  if (!meta || !fs.existsSync(bin)) return null;
  const key = `${id}:${meta.builtAt}`;
  if (!daily.has(key)) daily.set(key, fs.promises.readFile(bin).then((raw) => JSON.stringify(dailyBars(raw, meta.count))));
  return daily.get(key);
}

function listSymbols() {
  return SYMBOLS.map((s) => {
    const meta = readMeta(s.id);
    return { ...s, available: !!meta, meta, sources: meta ? { dukascopy: meta } : {} };
  });
}

/**
 * Oturum özetleri bellekte tutulur; dosya değişmişse (tarih / boyut) yeniden okunur. Özet sabit boyutludur (birkaç KB).
 * @type {Map<string, { stamp: string, summary: any }>}
 */
const summaries = new Map();
const MAX_SUMMARIES = 5000;
const stampOf = (file) => {
  const st = fs.statSync(file, { throwIfNoEntry: false });
  return st && `${st.mtimeMs}:${st.size}`;
};

function rememberSummary(file, session) {
  const summary = summarizeSession(session);
  summaries.delete(file);
  summaries.set(file, { stamp: stampOf(file), summary });
  if (summaries.size > MAX_SUMMARIES) summaries.delete(summaries.keys().next().value); // en eski
  return summary;
}

/** Dosya yoksa ya da bozuksa null. */
function sessionSummary(file) {
  const stamp = stampOf(file);
  if (!stamp) return null;
  const known = summaries.get(file);
  if (known?.stamp === stamp) return known.summary;
  try {
    return rememberSummary(file, JSON.parse(fs.readFileSync(file, 'utf8')));
  } catch {
    return null;
  }
}

async function listSessions(dir) {
  const list = [];
  for (const f of fs.readdirSync(dir)) {
    if (!f.endsWith('.json')) continue;
    const file = path.join(dir, f);
    const cached = summaries.has(file);
    const s = sessionSummary(file);
    if (s) list.push(s);
    // Büyük dosyalar tek tek okunur; arada diğer ziyaretçilerin istekleri işlenir.
    if (!cached) await new Promise(setImmediate);
  }
  list.sort((a, b) => b.updatedAt - a.updatedAt);
  return list.map((s, i) => (i ? { ...s, preview: undefined } : s)); // grafik yalnızca son oturumda gösterilir
}

/** İşlem kaydı: bütün oturumların kapanmış işlemleri, son kaydedilen oturum önce. */
async function listTrades(dir) {
  const logs = [];
  for (const s of await listSessions(dir)) {
    if (!s.stats.trades) continue;
    try {
      const { trades } = JSON.parse(await fs.promises.readFile(path.join(dir, `${s.id}.json`), 'utf8'));
      logs.push({ id: s.id, name: s.name, initialBalance: s.initialBalance, trades: trades.filter((t) => t?.status === 'closed') });
    } catch {
      /* bu arada silinmiş ya da bozuk */
    }
  }
  return logs;
}

/** Üyenin oturumları ve kullandığı alan (sayılar). */
async function usageOf(userId) {
  const dir = path.join(USERS_DIR, userId);
  const list = fs.existsSync(dir) ? await listSessions(dir) : [];
  return { sessions: list.length, trades: list.reduce((a, s) => a + s.stats.trades, 0), bytes: list.length ? dirSize(dir) : 0, lastSave: list[0]?.updatedAt ?? 0 };
}

/** Yönetim sayfasının üye listesi. Yalnızca sayılar; oturumların içeriği verilmez. */
async function listMembers() {
  const now = Date.now();
  const members = [];
  for (const { id, ...u } of accounts.members()) {
    const { lastSave, ...usage } = await usageOf(id);
    members.push({ email: u.email, createdAt: u.createdAt, lastSeen: Math.max(u.createdAt, u.lastLogin ?? 0, Math.min(now, lastSave)), ...usage });
  }
  const disk = fs.statfsSync(DATA_DIR);
  return { members, feedback: accounts.feedback(), diskFree: disk.bavail * disk.bsize };
}

const isHttps = (req) => req.headers['x-forwarded-proto'] === 'https';
/**
 * Cloudflare arkasında ziyaretçinin adresi cf-connecting-ip'tedir (sunucunun güvenlik duvarı yalnızca Cloudflare'i kabul eder).
 * Yoksa ters vekilin eklediği son adres; istemcinin kendi yazdığı değerler solda kalır.
 */
const clientIp = (req) => req.headers['cf-connecting-ip'] || req.headers['x-forwarded-for']?.split(',').at(-1).trim() || req.socket.remoteAddress;

/** Açık kalmış bir tarayıcı ya da çalınmış çerez yetmesin: önemli işlemler mevcut parolayı yeniden ister. */
async function confirmPassword(user, password) {
  limits.login.take(user.id);
  await accounts.authenticate(user.email, password).catch((err) => {
    throw err.status === 401 ? new HttpError(403, 'Mevcut parola yanlış.') : err;
  });
  limits.login.clear(user.id);
}

/** /api/me ve /api/auth/*: hesap işlemleri. */
async function handleAccount(req, res, action, user) {
  const signIn = (u) => {
    res.setHeader('Set-Cookie', loginCookie(accounts.startLogin(u.id), isHttps(req)));
    sendJson(res, 200, { user: { email: u.email } });
  };
  if (req.method !== 'POST') return sendJson(res, 405, { error: 'Desteklenmiyor' });
  const body = parseJson((await readBody(req, 10_000)) || '{}');
  if (action === 'register') {
    limits.register.take(clientIp(req));
    return signIn(await accounts.register(body.email, body.password));
  }
  if (action === 'login') {
    const key = `${String(body.email).trim().toLowerCase()}|${clientIp(req)}`;
    limits.loginIp.take(clientIp(req));
    limits.login.take(key);
    const u = await accounts.authenticate(body.email, body.password);
    limits.login.clear(key);
    return signIn(u);
  }
  if (action === 'logout') {
    const token = readToken(req);
    if (token) accounts.endLogin(token);
    res.setHeader('Set-Cookie', loginCookie(null, isHttps(req)));
    return sendJson(res, 200, { ok: true });
  }
  if (!user) return sendJson(res, 401, { error: 'Giriş yap.' });
  if (action === 'feedback') {
    limits.feedback.take(user.id);
    accounts.addFeedback(user.id, body.text, req.headers['user-agent']);
    return sendJson(res, 200, { ok: true });
  }
  if (action === 'others') {
    accounts.endOtherLogins(user.id, readToken(req));
    return sendJson(res, 200, { ok: true });
  }
  if (['email', 'password', 'delete'].includes(action)) await confirmPassword(user, body.password);
  if (action === 'email') {
    limits.register.take(clientIp(req)); // kayıttaki gibi: adresler denenerek üye aranamasın
    return sendJson(res, 200, { user: { email: accounts.setEmail(user.id, body.email) } });
  }
  if (action === 'password') {
    await accounts.setPassword(user.id, body.newPassword);
    return signIn(user);
  }
  if (action === 'delete') {
    const dir = path.join(USERS_DIR, user.id);
    if (fs.existsSync(dir)) removeDir(dir);
    for (const file of summaries.keys()) if (file.startsWith(dir + path.sep)) summaries.delete(file);
    accounts.remove(user.id);
    res.setHeader('Set-Cookie', loginCookie(null, isHttps(req)));
    return sendJson(res, 200, { ok: true });
  }
  return sendJson(res, 404, { error: 'Bulunamadı' });
}

/** /api/templates: hesaptaki kişisel şablonlar (yerelde yok, tarayıcıda durur). */
async function handleTemplates(req, res, key, user) {
  if (!key && req.method === 'GET') return sendJson(res, 200, accounts.templates(user.id));
  if (!TEMPLATE_KEY.test(key ?? '')) return sendJson(res, 400, { error: 'Geçersiz şablon' });
  if (req.method === 'PUT') {
    const body = await readBody(req, QUOTA.templateBody);
    parseJson(body);
    accounts.putTemplate(user.id, key, body);
    return sendJson(res, 200, { ok: true });
  }
  if (req.method === 'DELETE') {
    accounts.deleteTemplate(user.id, key);
    return sendJson(res, 200, { ok: true });
  }
  return sendJson(res, 405, { error: 'Desteklenmiyor' });
}

async function handleApi(req, res, url) {
  const parts = url.pathname.split('/').filter(Boolean); // ['api', ...]
  let sessionsDir = SESSIONS_DIR;
  const user = accounts?.userFor(readToken(req)) ?? null;
  if (parts[1] === 'me' && req.method === 'GET') return sendJson(res, 200, { accounts: !!accounts, user: user && { email: user.email } });
  if (accounts) {
    // Başka sitelerden gelen yazma istekleri reddedilir (SameSite çereze ek güvence).
    const site = req.headers['sec-fetch-site'];
    if (req.method !== 'GET' && site && site !== 'same-origin') return sendJson(res, 403, { error: 'İzin yok' });
    if (parts[1] === 'auth') return handleAccount(req, res, parts[2], user);
    // Çerez verilmez: liste her açılışta parola ve kod ister, çalınacak bir yönetici oturumu yoktur.
    if (parts[1] === 'admin') {
      if (!accounts.hasAdmin() || req.method !== 'POST') return sendJson(res, 404, { error: 'Bulunamadı' });
      limits.admin.take(clientIp(req));
      const { password, code } = parseJson(await readBody(req, 10_000));
      const lastLogin = await accounts.adminLogin(password, code);
      limits.admin.clear(clientIp(req));
      return sendJson(res, 200, { lastLogin, ...(await listMembers()) });
    }
    if (!user) return sendJson(res, 401, { error: 'Giriş yap.' });
    if (parts[1] === 'account' && req.method === 'GET') {
      const { lastSave: _, ...usage } = await usageOf(user.id);
      return sendJson(res, 200, { ...accounts.profile(user.id), ...usage, maxBytes: QUOTA.bytes });
    }
    if (parts[1] === 'templates') return handleTemplates(req, res, parts[2], user);
    sessionsDir = path.join(USERS_DIR, user.id);
    fs.mkdirSync(sessionsDir, { recursive: true });
  }
  const checkSpace = (extra) => {
    if (accounts && dirSize(sessionsDir) + extra > QUOTA.bytes) throw new HttpError(413, 'Hesabınızın depolama alanı doldu. Eski oturumlardan bazılarını silin.');
  };
  if (parts[1] === 'trades' && req.method === 'GET') return sendJson(res, 200, await listTrades(sessionsDir));
  if (parts[1] === 'symbols' && req.method === 'GET') return sendJson(res, 200, listSymbols());

  if (parts[1] === 'bars' && req.method === 'GET') {
    const id = parts[2];
    if (!SYMBOLS.some((s) => s.id === id)) return sendJson(res, 404, { error: 'Sembol yok' });
    const packed = path.join(BARS_DIR, `${id}.pack.br`);
    if (fs.existsSync(packed)) {
      // Adres veri sürümünü (?v=) taşır: tarayıcı dosyayı bir kez indirir, veri yenilenince adres değişir.
      res.writeHead(200, { 'Content-Type': 'application/octet-stream', 'Content-Encoding': 'br', 'X-Bars': 'pack', 'Content-Length': fs.statSync(packed).size, 'Cache-Control': 'private, max-age=31536000, immutable' });
      return fs.createReadStream(packed).pipe(res);
    }
    const file = path.join(BARS_DIR, `${id}.bin`);
    if (!fs.existsSync(file)) return sendJson(res, 404, { error: 'Veri indirilmemiş. "npm run data" çalıştırın.' });
    const { size } = fs.statSync(file);
    res.writeHead(200, { 'Content-Type': 'application/octet-stream', 'Content-Length': size, 'Cache-Control': 'no-cache' });
    return fs.createReadStream(file).pipe(res);
  }

  if (parts[1] === 'daily' && req.method === 'GET') {
    const id = parts[2];
    const bars = SYMBOLS.some((s) => s.id === id) && (await readDaily(id));
    if (!bars) return sendJson(res, 404, { error: 'Günlük özet yok. "npm run pack" çalıştırın.' });
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'private, max-age=31536000, immutable' }); // adres ?v= taşır
    return res.end(bars);
  }

  // İşlem ekran görüntüleri: /api/sessions/<id>/shots/<dosya>
  if (parts[1] === 'sessions' && parts[3] === 'shots') {
    const id = parts[2];
    const name = parts[4];
    if (!validId(id) || !/^[a-zA-Z0-9_-]{1,80}\.(jpg|png)$/.test(name || '')) return sendJson(res, 400, { error: 'Geçersiz dosya' });
    const dir = path.join(sessionsDir, id, 'shots');
    const file = path.join(dir, name);
    if (req.method === 'GET') {
      if (!fs.existsSync(file)) return sendJson(res, 404, { error: 'Görüntü yok' });
      res.writeHead(200, { 'Content-Type': name.endsWith('.png') ? 'image/png' : 'image/jpeg', 'Cache-Control': 'no-cache' });
      return fs.createReadStream(file).pipe(res);
    }
    if (req.method === 'PUT') {
      const body = await readBuffer(req, accounts ? QUOTA.shotBody : 15e6);
      checkSpace(body.length);
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(file, body);
      return sendJson(res, 200, { ok: true, name });
    }
    return sendJson(res, 405, { error: 'Desteklenmiyor' });
  }

  if (parts[1] === 'sessions') {
    const id = parts[2];
    if (!id && req.method === 'GET') return sendJson(res, 200, await listSessions(sessionsDir));
    if (!id || !validId(id)) return sendJson(res, 400, { error: 'Geçersiz oturum' });
    const file = path.join(sessionsDir, `${id}.json`);
    if (req.method === 'GET') {
      if (!fs.existsSync(file)) return sendJson(res, 404, { error: 'Oturum bulunamadı' });
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
      return fs.createReadStream(file).pipe(res);
    }
    // POST: sayfa kapanırken navigator.sendBeacon ile gelen son kayıt
    if (req.method === 'PUT' || req.method === 'POST') {
      const body = await readBody(req, accounts ? QUOTA.sessionBody : 20e6);
      const parsed = parseJson(body);
      if (parsed.id !== id) return sendJson(res, 400, { error: 'Kimlik uyuşmuyor' });
      // ?base=: sekmenin devam ettiği sürüm. Araya başka sekme yazdıysa bu eski kopya üstüne yazmaz.
      const stored = sessionSummary(file); // dosya yok / bozuk: null, yaz
      const base = url.searchParams.has('base') ? Number(url.searchParams.get('base')) : null;
      if (isStaleWrite(stored, base)) return sendJson(res, 409, { error: 'Oturum başka bir sekmede daha yeni kaydedildi', updatedAt: stored.updatedAt });
      if (accounts && !stored && fs.readdirSync(sessionsDir).filter((f) => f.endsWith('.json')).length >= QUOTA.sessions) throw new HttpError(413, `En fazla ${QUOTA.sessions} oturum açılabilir. Eski oturumlardan bazılarını silin.`);
      checkSpace(body.length);
      fs.writeFileSync(file + '.tmp', body);
      fs.renameSync(file + '.tmp', file);
      rememberSummary(file, parsed);
      return sendJson(res, 200, { ok: true });
    }
    if (req.method === 'DELETE') {
      if (fs.existsSync(file)) fs.unlinkSync(file);
      summaries.delete(file);
      const shotsDir = path.join(sessionsDir, id);
      // Windows/OneDrive klasörü kısa süre tutabilir: birkaç kez dene. Boş klasör kalırsa zararsızdır.
      const removeShots = () => {
        try {
          if (fs.existsSync(shotsDir)) removeDir(shotsDir);
        } catch {
          /* bir sonraki denemede */
        }
      };
      removeShots();
      // OneDrive yeni dosyaları yüklerken kısa süre kilitleyebilir; kalırsa sonra tekrar dene.
      for (const ms of [10_000, 60_000]) setTimeout(removeShots, ms).unref();
      return sendJson(res, 200, { ok: true });
    }
  }
  return sendJson(res, 404, { error: 'Bulunamadı' });
}

function serveStatic(req, res, pathname) {
  let rel = decodeURIComponent(pathname);
  if (rel === '/') rel = '/index.html';
  let file = path.join(DIST_DIR, rel);
  let status = 200;
  if (!file.startsWith(DIST_DIR + path.sep) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
    file = path.join(DIST_DIR, accounts ? 'site/404.html' : 'index.html');
    if (accounts) status = 404;
  }
  if (!fs.existsSync(file)) {
    res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
    return res.end('Arayüz derlenmemiş. "npm start" ile çalıştırın.');
  }
  const type = MIME[path.extname(file)] || 'application/octet-stream';
  const headers = { 'Content-Type': type, 'Cache-Control': rel.startsWith('/assets/') && status === 200 ? 'public, max-age=31536000, immutable' : 'no-cache' };
  const url = new URL(req.url, 'http://localhost').pathname;
  if (accounts && status === 200 && PUBLIC_PAGES.includes(url)) {
    // Paylaşım kartı ve arama motoru tam adres ister; alan adı değişince kendiliğinden değişir.
    const origin = originOf(req);
    const tags = `<link rel="canonical" href="${origin}${url}" /><meta property="og:url" content="${origin}${url}" /><meta property="og:image" content="${origin}/${url === '/rehber' ? 'og-rehber' : 'og'}.png" /><meta property="og:image:width" content="1200" /><meta property="og:image:height" content="630" /><meta name="twitter:card" content="summary_large_image" /></head>`;
    return send(req, res, headers, fs.readFileSync(file, 'utf8').replace('</head>', tags));
  }
  if (/^(text|image\/svg|application\/json)/.test(type) && /\bgzip\b/.test(req.headers['accept-encoding'] ?? '')) {
    res.writeHead(status, { ...headers, 'Content-Encoding': 'gzip', Vary: 'Accept-Encoding' });
    return fs.createReadStream(file).pipe(zlib.createGzip()).pipe(res);
  }
  // Safari videoyu ancak parça parça (Range) verilirse oynatır.
  const size = fs.statSync(file).size;
  const range = type === 'video/mp4' && /^bytes=(\d+)-(\d*)$/.exec(req.headers.range ?? '');
  if (range) {
    const from = Number(range[1]);
    const to = Math.min(range[2] ? Number(range[2]) : size - 1, size - 1);
    if (from > to) {
      res.writeHead(416, { 'Content-Range': `bytes */${size}` });
      return res.end();
    }
    res.writeHead(206, { ...headers, 'Accept-Ranges': 'bytes', 'Content-Range': `bytes ${from}-${to}/${size}`, 'Content-Length': to - from + 1 });
    return fs.createReadStream(file, { start: from, end: to }).pipe(res);
  }
  res.writeHead(status, type === 'video/mp4' ? { ...headers, 'Accept-Ranges': 'bytes', 'Content-Length': size } : headers);
  fs.createReadStream(file).pipe(res);
}

/** Sitenin dışarıdan görünen adresi. Host başlığını istemci yazar: beklenmeyen karakter varsa kullanılmaz. */
function originOf(req) {
  const host = /^[a-z0-9.-]+(:\d+)?$/i.test(req.headers.host ?? '') ? req.headers.host : 'localhost';
  return `${isHttps(req) ? 'https' : 'http'}://${host}`;
}

function send(req, res, headers, text) {
  const zip = /\bgzip\b/.test(req.headers['accept-encoding'] ?? '');
  res.writeHead(200, { ...headers, ...(zip && { 'Content-Encoding': 'gzip' }), Vary: 'Accept-Encoding' });
  res.end(zip ? zlib.gzipSync(text) : text);
}

/** Hesap modunda adresi sayfaya çevirir; giriş gerekiyorsa (ya da gerekmiyorsa) yönlendirir ve null döner. */
function routePage(req, res, pathname) {
  const user = accounts.userFor(readToken(req));
  const to = !user && ['/panel', '/hesap'].includes(pathname) ? '/giris' : user && ['/giris', '/kayit'].includes(pathname) ? '/panel' : null;
  if (to) {
    res.writeHead(302, { Location: to, 'Cache-Control': 'no-store' });
    res.end();
    return null;
  }
  if (pathname === '/admin' && accounts.hasAdmin()) return '/site/admin.html'; // yönetim girişi kurulmamışsa 404
  return PAGES[pathname] ?? pathname;
}

const CSP = "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'";

let vite = null;
if (DEV) {
  const { createServer } = await import('vite');
  vite = await createServer({ root: ROOT, server: { middlewareMode: true }, appType: 'spa' });
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost');
    if (accounts) {
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Referrer-Policy', 'same-origin');
      if (!vite) res.setHeader('Content-Security-Policy', CSP);
      if (isHttps(req)) res.setHeader('Strict-Transport-Security', 'max-age=31536000');
    }
    if (url.pathname.startsWith('/api/')) return await handleApi(req, res, url);
    if (accounts && url.pathname === '/robots.txt') return send(req, res, { 'Content-Type': 'text/plain; charset=utf-8' }, `User-agent: *\nDisallow: /api/\nSitemap: ${originOf(req)}/sitemap.xml\n`);
    if (accounts && url.pathname === '/sitemap.xml') {
      const urls = PUBLIC_PAGES.map((p) => `<url><loc>${originOf(req)}${p}</loc></url>`).join('');
      return send(req, res, { 'Content-Type': 'application/xml; charset=utf-8' }, `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls}</urlset>`);
    }
    const pathname = accounts ? routePage(req, res, url.pathname) : url.pathname;
    if (pathname == null) return;
    if (vite) {
      if (pathname !== url.pathname) req.url = pathname + url.search;
      return vite.middlewares(req, res);
    }
    return serveStatic(req, res, pathname);
  } catch (err) {
    if (!err.status) console.error(err);
    if (res.headersSent) return res.end();
    // Yayında beklenmeyen hatanın ayrıntısı (dosya yolu vb.) dışarı verilmez.
    sendJson(res, err.status ?? 500, { error: err.status || !accounts ? String(err.message || err) : 'Sunucu hatası' });
  }
});

server.listen(PORT, HOST, () => {
  const addr = `http://localhost:${server.address().port}`;
  console.log(`Backtest hazır: ${addr}${DEV ? ' (geliştirme modu)' : ''}`);
  if (OPEN) exec(process.platform === 'win32' ? `start "" ${addr}` : `open ${addr}`);
});
