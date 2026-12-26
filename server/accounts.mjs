// Hesaplar (yalnızca BACKTEST_ACCOUNTS=1 iken): kayıt, giriş, oturum çerezi, parola değiştirme, hesap silme.
// Bağımlılık yok: node:sqlite + scrypt. Çerezde rastgele anahtar durur, veritabanında yalnızca SHA-256 özeti.

import { DatabaseSync } from 'node:sqlite';
import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const scryptAsync = promisify(scrypt);
const SCRYPT = { N: 2 ** 15, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };
const DAY = 86_400_000;
const LOGIN_MS = 30 * DAY; // son kullanımdan itibaren
const COOKIE = 'bt_login';

export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

async function hashPassword(password) {
  const salt = randomBytes(16);
  const key = await scryptAsync(password, salt, 32, SCRYPT);
  return `${salt.toString('base64')}:${key.toString('base64')}`;
}

async function checkPassword(password, stored) {
  const [salt, key] = stored.split(':').map((x) => Buffer.from(x, 'base64'));
  return timingSafeEqual(await scryptAsync(password, salt, 32, SCRYPT), key);
}

const sha = (token) => createHash('sha256').update(token).digest('hex');

/** Anahtar başına, pencere içinde en fazla `max` deneme. Bellekte tutulur (tek süreç). */
export function limiter(max, windowMs) {
  const hits = new Map();
  return {
    take(key, now = Date.now()) {
      if (hits.size > 10_000) for (const [k, h] of hits) if (h.until < now) hits.delete(k);
      const h = hits.get(key);
      if (!h || h.until < now) return void hits.set(key, { n: 1, until: now + windowMs });
      if (h.n >= max) throw new HttpError(429, `Çok fazla deneme yapıldı. ${Math.ceil((h.until - now) / 60_000)} dakika sonra tekrar dene.`);
      h.n++;
    },
    clear: (key) => hits.delete(key),
  };
}

function cleanEmail(v) {
  const email = typeof v === 'string' ? v.trim().toLowerCase() : '';
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new HttpError(400, 'Geçerli bir e-posta adresi gir.');
  return email;
}

function cleanPassword(v) {
  if (typeof v !== 'string' || v.length < 8) throw new HttpError(400, 'Parola en az 8 karakter olmalı.');
  if (v.length > 200) throw new HttpError(400, 'Parola en fazla 200 karakter olabilir.');
  return v;
}

export function openAccounts(file) {
  const db = new DatabaseSync(file);
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;
    CREATE TABLE IF NOT EXISTS users (id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE, password TEXT NOT NULL, created_at INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS logins (token TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, expires INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS templates (user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, key TEXT NOT NULL, value TEXT NOT NULL, PRIMARY KEY (user_id, key));
    CREATE TABLE IF NOT EXISTS feedback (id INTEGER PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, at INTEGER NOT NULL, text TEXT NOT NULL, browser TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS admins (user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE);
  `);
  db.prepare('DELETE FROM logins WHERE expires < ?').run(Date.now());
  const q = {
    byEmail: db.prepare('SELECT * FROM users WHERE email = ?'),
    byId: db.prepare('SELECT * FROM users WHERE id = ?'),
    addUser: db.prepare('INSERT INTO users (id, email, password, created_at) VALUES (?, ?, ?, ?)'),
    setPassword: db.prepare('UPDATE users SET password = ? WHERE id = ?'),
    setEmail: db.prepare('UPDATE users SET email = ? WHERE id = ?'),
    delUser: db.prepare('DELETE FROM users WHERE id = ?'),
    addLogin: db.prepare('INSERT INTO logins (token, user_id, expires) VALUES (?, ?, ?)'),
    login: db.prepare('SELECT u.id, u.email, l.expires FROM logins l JOIN users u ON u.id = l.user_id WHERE l.token = ? AND l.expires > ?'),
    touch: db.prepare('UPDATE logins SET expires = ? WHERE token = ?'),
    delLogin: db.prepare('DELETE FROM logins WHERE token = ?'),
    delLogins: db.prepare('DELETE FROM logins WHERE user_id = ?'),
    delOtherLogins: db.prepare('DELETE FROM logins WHERE user_id = ? AND token <> ?'),
    countLogins: db.prepare('SELECT COUNT(*) AS n FROM logins WHERE user_id = ? AND expires > ?'),
    admin: db.prepare('SELECT 1 FROM admins WHERE user_id = ?'),
    addAdmin: db.prepare('INSERT OR IGNORE INTO admins (user_id) VALUES (?)'),
    delAdmin: db.prepare('DELETE FROM admins WHERE user_id = ?'),
    members: db.prepare('SELECT u.id, u.email, u.created_at AS createdAt, MAX(l.expires) AS expires FROM users u LEFT JOIN logins l ON l.user_id = u.id GROUP BY u.id ORDER BY u.created_at DESC'),
    templates: db.prepare('SELECT key, value FROM templates WHERE user_id = ?'),
    addFeedback: db.prepare('INSERT INTO feedback (user_id, at, text, browser) VALUES (?, ?, ?, ?)'),
    feedback: db.prepare('SELECT u.email, f.at, f.text, f.browser FROM feedback f JOIN users u ON u.id = f.user_id ORDER BY f.id DESC LIMIT 200'),
    putTemplate: db.prepare('INSERT INTO templates (user_id, key, value) VALUES (?, ?, ?) ON CONFLICT (user_id, key) DO UPDATE SET value = excluded.value'),
    delTemplate: db.prepare('DELETE FROM templates WHERE user_id = ? AND key = ?'),
  };
  // Var olmayan e-postada da aynı süre harcanır: yanıt süresinden hesap olup olmadığı anlaşılmasın.
  const dummy = hashPassword(randomBytes(12).toString('hex'));

  return {
    async register(emailRaw, passwordRaw) {
      const email = cleanEmail(emailRaw);
      const password = cleanPassword(passwordRaw);
      const taken = () => new HttpError(409, 'Bu e-posta ile bir hesap var. Giriş yapmayı dene.');
      if (q.byEmail.get(email)) throw taken();
      const hash = await hashPassword(password);
      const id = randomBytes(12).toString('hex');
      try {
        q.addUser.run(id, email, hash, Date.now());
      } catch (err) {
        if (q.byEmail.get(email)) throw taken(); // aynı anda iki kayıt
        throw err;
      }
      return { id, email };
    },
    async authenticate(emailRaw, password) {
      const user = q.byEmail.get(cleanEmail(emailRaw));
      const ok = await checkPassword(typeof password === 'string' ? password.slice(0, 200) : '', user?.password ?? (await dummy));
      if (!user || !ok) throw new HttpError(401, 'E-posta veya parola yanlış.');
      return { id: user.id, email: user.email };
    },
    /** Parolayı değiştirir ve diğer cihazlardaki girişleri kapatır. */
    async setPassword(userId, passwordRaw) {
      q.setPassword.run(await hashPassword(cleanPassword(passwordRaw)), userId);
      q.delLogins.run(userId);
    },
    setEmail(userId, emailRaw) {
      const email = cleanEmail(emailRaw);
      const owner = q.byEmail.get(email);
      if (owner && owner.id !== userId) throw new HttpError(409, 'Bu e-posta başka bir hesapta kayıtlı.');
      q.setEmail.run(email, userId);
      return email;
    },
    findByEmail: (email) => q.byEmail.get(cleanEmail(email)),
    remove: (userId) => q.delUser.run(userId),
    startLogin(userId) {
      const token = randomBytes(32).toString('base64url');
      q.addLogin.run(sha(token), userId, Date.now() + LOGIN_MS);
      return token;
    },
    endLogin: (token) => q.delLogin.run(sha(token)),
    endOtherLogins: (userId, token) => q.delOtherLogins.run(userId, sha(token)),
    profile: (userId) => ({ createdAt: q.byId.get(userId).created_at, logins: q.countLogins.get(userId, Date.now()).n }),
    userFor(token) {
      if (!token) return null;
      const now = Date.now();
      const row = q.login.get(sha(token), now);
      if (!row) return null;
      if (row.expires < now + LOGIN_MS - DAY) q.touch.run(now + LOGIN_MS, sha(token));
      return { id: row.id, email: row.email };
    },
    /** Yetki hesaba bağlıdır (server/make-admin.mjs verir), hesap silinince düşer. */
    isAdmin: (userId) => !!q.admin.get(userId),
    setAdmin: (userId, on) => (on ? q.addAdmin : q.delAdmin).run(userId),
    /** Üyeler, yeniden eskiye. lastLogin bir gün hassasiyetindedir (bkz. userFor); çıkış yapanda null. */
    members: () => q.members.all().map(({ expires, ...u }) => ({ ...u, lastLogin: expires && expires - LOGIN_MS })),
    addFeedback(userId, textRaw, browser) {
      const text = typeof textRaw === 'string' ? textRaw.trim() : '';
      if (!text) throw new HttpError(400, 'Mesajını yaz.');
      if (text.length > 3000) throw new HttpError(400, 'Mesaj en fazla 3000 karakter olabilir.');
      q.addFeedback.run(userId, Date.now(), text, String(browser ?? '').slice(0, 300));
    },
    /** Son 200 mesaj, yeniden eskiye. */
    feedback: () => q.feedback.all(),
    /** Kişisel şablonlar: { anahtar: JSON metni }. */
    templates: (userId) => Object.fromEntries(q.templates.all(userId).map((r) => [r.key, r.value])),
    putTemplate: (userId, key, value) => q.putTemplate.run(userId, key, value),
    deleteTemplate: (userId, key) => q.delTemplate.run(userId, key),
    close: () => db.close(),
  };
}

export function readToken(req) {
  return /(?:^|;\s*)bt_login=([\w-]+)/.exec(req.headers.cookie ?? '')?.[1] ?? null;
}

export function loginCookie(token, secure) {
  return `${COOKIE}=${token ?? ''}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${token ? 365 * 86_400 : 0}${secure ? '; Secure' : ''}`;
}
