// Hesap menüsü: yuvarlak simge ve açılır liste. Site sayfaları (me.ts) ve panelin üst çubuğu aynısını kullanır.
// Açma, dışarı tıklayınca ve Esc ile kapanma tarayıcının kendi popover'ıdır.

import './account-menu.css';

export interface Member {
  email: string;
  admin?: boolean;
}

export const initial = (email: string) => email[0].toLocaleUpperCase('tr');

const ICONS = {
  panel: 'M7 5v3m0 6v3m-2-9h4v6H5zM17 4v4m0 7v5m-2-12h4v7h-4z',
  settings: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4.5 20c.6-3.4 3.6-5 7.5-5s6.9 1.6 7.5 5',
  lock: 'M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3',
  members: 'M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM3.5 19c.4-3 2.5-4.5 5.5-4.5s5.1 1.5 5.5 4.5M15.5 5.3a3 3 0 0 1 0 5.4M17 14.8c2 .5 3.2 1.9 3.5 4.2',
  home: 'M4 11.5 12 5l8 6.5M6.5 10v9h11v-9',
  help: 'M12 20.5a8.5 8.5 0 1 0 0-17 8.5 8.5 0 0 0 0 17zM9.7 9.7a2.4 2.4 0 1 1 3.6 2c-.9.5-1.3 1-1.3 1.8M12 16.5v.1',
  note: 'M5 5h14v11h-7l-4 3.5V16H5zM9 9h6M9 12h4',
  out: 'M10 5H5v14h5M14 8l4 4-4 4M18 12H9.5',
};
const icon = (name: keyof typeof ICONS) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONS[name]}" /></svg>`;
const link = (href: string, name: keyof typeof ICONS, text: string) => (href === location.pathname ? '' : `<a href="${href}">${icon(name)}${text}</a>`);

export function accountMenu(user: Member): HTMLElement {
  const root = document.createElement('div');
  root.className = 'acct';
  root.innerHTML = `
    <button class="acct-face" type="button" popovertarget="acct-menu" aria-label="Hesap menüsü"></button>
    <div class="acct-menu" id="acct-menu" popover>
      <p class="acct-who"><span class="acct-face" aria-hidden="true"></span><b></b></p>
      <hr />
      ${link('/panel', 'panel', 'Backtest paneli')}
      ${link('/hesap', 'settings', 'Hesap ayarları')}
      ${link('/hesap#guvenlik', 'lock', 'Parola ve güvenlik')}
      ${user.admin ? link('/admin', 'members', 'Üyeler') : ''}
      <hr />
      ${link('/', 'home', 'Ana sayfa')}
      ${link('/rehber', 'help', 'Nasıl kullanılır')}
      <a href="/hesap#destek">${icon('note')}Sorun bildir</a>
      <hr />
      <button type="button" data-out>${icon('out')}<span>Çıkış yap</span></button>
    </div>`;
  const [open, face] = root.querySelectorAll<HTMLElement>('.acct-face');
  const menu = root.querySelector<HTMLElement>('.acct-menu')!;
  open.textContent = face.textContent = initial(user.email);
  root.querySelector('b')!.textContent = user.email;

  menu.addEventListener('beforetoggle', () => {
    const r = open.getBoundingClientRect();
    menu.style.top = `${r.bottom + 8}px`;
    menu.style.right = `${document.documentElement.clientWidth - r.right}px`;
  });
  // Aynı sayfanın içindeki bağlantı sayfayı değiştirmez; menüyü kendimiz kapatırız.
  menu.addEventListener('click', (e) => (e.target as Element).closest('a') && menu.hidePopover());

  const out = root.querySelector<HTMLButtonElement>('[data-out]')!;
  out.addEventListener('click', async () => {
    out.disabled = true;
    const ok = await fetch('/api/auth/logout', { method: 'POST' }).then(
      (r) => r.ok,
      () => false,
    );
    if (ok) return location.assign('/');
    out.disabled = false;
    out.querySelector('span')!.textContent = 'Çıkılamadı, tekrar dene';
  });
  return root;
}
