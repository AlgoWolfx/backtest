// Giriş yapmış ziyaretçi: üst çubukta hesap menüsü durur, "Kayıt ol" düğmeleri paneli açar.

import { accountMenu, type Member } from './account-menu';

export const me: Promise<Member | null> = fetch('/api/me')
  .then((r) => r.json())
  .then((r) => r.user)
  .catch(() => null);

me.then((user) => {
  if (!user) return;
  for (const a of document.querySelectorAll<HTMLAnchorElement>('a[href="/kayit"]')) {
    a.href = '/panel';
    a.textContent = 'Paneli aç';
  }
  document.querySelector('.top > a[href="/giris"]')?.remove();
  for (const a of document.querySelectorAll<HTMLAnchorElement>('a[href="/giris"]')) {
    a.href = '/hesap';
    a.textContent = 'Hesap ayarları';
  }
  document.querySelector('.top')?.append(accountMenu(user));
});
