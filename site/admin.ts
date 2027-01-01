// Yönetim sayfası: yönetici parolası ve uygulama kodu doğrulanınca üye listesini gösterir (/api/admin). Hiçbir şeyi değiştirmez.

interface Member {
  email: string;
  createdAt: number;
  lastSeen: number;
  sessions: number;
  trades: number;
  bytes: number;
}

interface Message {
  email: string;
  at: number;
  text: string;
  browser: string;
}

const DAY = 86_400_000;
const num = (v: number) => v.toLocaleString('tr-TR');
const size = (b: number) => (b >= 1e9 ? `${(b / 1e9).toLocaleString('tr-TR', { maximumFractionDigits: 1 })} GB` : b >= 1e6 ? `${(b / 1e6).toLocaleString('tr-TR', { maximumFractionDigits: 1 })} MB` : `${num(Math.ceil(b / 1e3))} KB`);
const date = new Intl.DateTimeFormat('tr-TR', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
const relative = new Intl.RelativeTimeFormat('tr', { numeric: 'auto' });
const midnight = (t: number) => new Date(t).setHours(0, 0, 0, 0);
/** "bugün", "dün", "5 gün önce" */
const daysAgo = (t: number) => relative.format(Math.round((midnight(t) - midnight(Date.now())) / DAY), 'day');

const el = (tag: string, text: string) => Object.assign(document.createElement(tag), { textContent: text });

function show({ members, feedback, diskFree, lastLogin }: { members: Member[]; feedback: Message[]; diskFree: number; lastLogin: number }) {
  document.querySelector('h1')!.textContent = 'Üyeler';
  document.querySelector('h1')!.after(el('p', lastLogin ? `Buraya bir önceki giriş: ${date.format(lastLogin)}. Sen değilsen parolayı yenile.` : 'Buraya ilk giriş.'));
  const recent = (key: 'createdAt' | 'lastSeen') => num(members.filter((m) => m[key] > Date.now() - 7 * DAY).length);
  const totals = document.querySelector<HTMLElement>('.totals')!;
  for (const [label, value] of [
    ['Üye', num(members.length)],
    ['Son 7 günde kayıt', recent('createdAt')],
    ['Son 7 günde gelen', recent('lastSeen')],
    ['Oturum', num(members.reduce((a, m) => a + m.sessions, 0))],
    ['Sunucuda boş yer', size(diskFree)],
  ]) {
    const box = document.createElement('div');
    box.append(el('dt', label), el('dd', value));
    totals.append(box);
  }
  document.querySelector('tbody')!.append(
    ...members.map((m) => {
      const row = document.createElement('tr');
      const email = el('th', m.email);
      email.setAttribute('scope', 'row');
      email.title = m.email;
      row.append(email, ...[daysAgo(m.lastSeen), date.format(m.createdAt), num(m.sessions), num(m.trades), m.bytes ? size(m.bytes) : '0'].map((v) => el('td', v)));
      return row;
    }),
  );
  const inbox = document.querySelector<HTMLElement>('.feedback')!;
  inbox.append(
    ...feedback.map((m) => {
      const box = document.createElement('article');
      const who = el('p', '');
      const mail = Object.assign(document.createElement('a'), { href: `mailto:${encodeURIComponent(m.email)}`, textContent: m.email });
      who.append(mail, `, ${date.format(m.at)}`);
      box.append(who, el('p', m.text), el('small', m.browser));
      return box;
    }),
  );
  if (!feedback.length) inbox.append(el('p', 'Henüz mesaj yok.'));
  inbox.hidden = false;
  totals.hidden = false;
  document.querySelector<HTMLElement>('.members')!.hidden = false;
}

const form = document.querySelector('form')!;
const message = form.querySelector('.form-message')!;
const input = form.querySelector<HTMLInputElement>('#password')!;
const code = form.querySelector<HTMLInputElement>('#code')!;
const button = form.querySelector('button')!;
form.addEventListener('submit', async (e) => {
  e.preventDefault();
  message.textContent = '';
  button.disabled = true;
  try {
    const r = await fetch('/api/admin', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ password: input.value, code: code.value }) });
    const body = await r.json();
    if (!r.ok) {
      message.textContent = body.error;
      return code.select();
    }
    form.reset();
    form.hidden = true;
    show(body);
  } catch {
    message.textContent = 'Bağlantı kurulamadı. İnternetini kontrol edip tekrar dene.';
  } finally {
    button.disabled = false;
  }
});
if (matchMedia('(hover: hover)').matches) input.focus();

export {};
