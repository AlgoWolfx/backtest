// Hesap ayarları: solda bölümler (#hesap, #guvenlik, #sil), sağda seçilen bölüm. Formlar forms.ts'tedir.

import { initial } from './account-menu';
import { me } from './me';

const $ = <T extends HTMLElement>(q: string) => document.querySelector<T>(q)!;
const text = (q: string, v: string) => ($(q).textContent = v);
const num = (v: number) => v.toLocaleString('tr-TR');
const mb = (b: number) => (b / 1e6).toLocaleString('tr-TR', { maximumFractionDigits: 1 });

const tabs = [...document.querySelectorAll<HTMLElement>('[data-tab]')];
function show() {
  const on = tabs.find((t) => `#${t.dataset.tab}` === location.hash) ?? tabs[0];
  for (const t of tabs) t.hidden = t !== on;
  for (const a of document.querySelectorAll('.settings-nav a')) a.toggleAttribute('aria-current', a.getAttribute('href') === `#${on.dataset.tab}`);
}
addEventListener('hashchange', show);
show();

function showEmail(email: string) {
  for (const el of document.querySelectorAll('[data-email]')) el.textContent = email;
  text('.who .acct-face', initial(email));
}
me.then((user) => user && showEmail(user.email));

async function load() {
  const r = await fetch('/api/account');
  if (r.status === 401) return location.assign('/giris');
  const a = await r.json();
  text('[data-since]', new Intl.DateTimeFormat('tr-TR', { dateStyle: 'long' }).format(a.createdAt));
  text('[data-usage]', a.sessions ? `${num(a.sessions)} oturum, ${num(a.trades)} işlem` : 'Henüz oturum yok');
  text('[data-space]', `${mb(a.bytes)} MB / ${mb(a.maxBytes)} MB`);
  $<HTMLMeterElement>('meter').value = a.bytes / a.maxBytes;
  text('[data-logins]', a.logins > 1 ? `Bu tarayıcı ve ${num(a.logins - 1)} giriş daha` : 'Yalnızca bu tarayıcı');
  $('form[data-action=others]').hidden = a.logins < 2;
}
const refresh = () => load().catch(() => text('[data-usage]', 'Bilgiler alınamadı. Sayfayı yenile.'));
refresh();

document.addEventListener('done', (e) => {
  const email = (e as CustomEvent).detail?.user?.email;
  if (email) {
    showEmail(email);
    $('.acct-menu b').textContent = email;
    $('.top .acct button').textContent = initial(email);
  }
  refresh();
});
