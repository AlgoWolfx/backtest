// Yönetim sayfası: üye listesi (/api/admin). Yalnızca gösterir.

interface Member {
  email: string;
  createdAt: number;
  lastSeen: number;
  sessions: number;
  trades: number;
  bytes: number;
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

try {
  const r = await fetch('/api/admin');
  if (!r.ok) throw new Error();
  const { members, diskFree }: { members: Member[]; diskFree: number } = await r.json();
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
  totals.hidden = false;
  document.querySelector<HTMLElement>('.members')!.hidden = false;
} catch {
  document.querySelector('.form-message')!.textContent = 'Üye listesi alınamadı. Sayfayı yenile.';
}

export {};
