// Kayıt, giriş ve hesap formları. <form data-action="login" data-then="/panel">
// Alan hataları alanın altında, sunucu yanıtı .form-message içinde gösterilir.

import { suggestEmail } from './email';

/** Sekme içinde taşınan e-posta (yalnızca adres, parola asla) */
const CARRY = 'gx-email';

const message = (form: HTMLFormElement, text: string, ok = false) => {
  const el = form.querySelector<HTMLElement>('.form-message')!;
  el.textContent = text;
  el.classList.toggle('ok', ok);
};

function problem(i: HTMLInputElement): string {
  if (i.validity.valueMissing) return i.type === 'email' ? 'E-posta adresini yaz.' : 'Parolanı yaz.';
  if (i.validity.typeMismatch) return 'Bu bir e-posta adresine benzemiyor. Örnek: ad@site.com';
  if (i.validity.tooShort || (i.minLength > 0 && i.value.length < i.minLength)) return `En az ${i.minLength} karakter olmalı, ${i.minLength - i.value.length} karakter daha ekle.`;
  return '';
}

/** Alanın altındaki hatayı yazar; hata varsa true. */
function check(i: HTMLInputElement): boolean {
  const text = problem(i);
  const field = i.closest('.field')!;
  let el = field.querySelector<HTMLElement>('.field-error');
  if (!el) {
    el = document.createElement('p');
    el.className = 'field-error';
    el.id = `${i.id}-error`;
    field.append(el);
    i.setAttribute('aria-describedby', [i.getAttribute('aria-describedby'), el.id].filter(Boolean).join(' '));
  }
  el.textContent = text;
  i.setAttribute('aria-invalid', String(!!text));
  return !!text;
}

/** Alanın altına, varsa öncekinin yerine kısa bir not yazar (Caps Lock, adres önerisi). */
function note(i: HTMLInputElement, ...content: (string | Node)[]) {
  const field = i.closest('.field')!;
  let el = field.querySelector<HTMLElement>('.field-note');
  if (!el) {
    if (!content.length) return;
    el = document.createElement('p');
    el.className = 'field-note';
    el.setAttribute('role', 'status');
    field.append(el);
  }
  el.replaceChildren(...content);
}

for (const form of document.querySelectorAll<HTMLFormElement>('form[data-action]')) {
  const inputs = [...form.querySelectorAll<HTMLInputElement>('.field input')];
  form.noValidate = true;
  for (const i of inputs) {
    // Boş bırakıp geçene hata gösterilmez; yazılmış ama eksik alan çıkınca, düzeltilirken her tuşta denetlenir.
    i.addEventListener('blur', () => i.value && check(i));
    i.addEventListener('input', () => i.getAttribute('aria-invalid') === 'true' && check(i));
  }
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    message(form, '');
    const wrong = inputs.filter(check);
    if (wrong.length) return wrong[0].focus();
    const button = form.querySelector<HTMLButtonElement>('button[type=submit]')!;
    const label = button.textContent;
    let leaving = false;
    button.disabled = true;
    button.textContent = button.dataset.busy ?? label;
    try {
      const r = await fetch(`/api/auth/${form.dataset.action}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(Object.fromEntries(new FormData(form))),
      });
      if (r.ok) {
        if (form.dataset.then) {
          leaving = true; // sayfa değişene kadar düğme bekleme hâlinde kalır
          sessionStorage.removeItem(CARRY);
          return location.assign(form.dataset.then);
        }
        form.reset();
        return message(form, form.dataset.done ?? '', true);
      }
      message(form, (await r.json().catch(() => null))?.error ?? 'Sunucu yanıt vermedi. Biraz sonra tekrar dene.');
      if (r.status === 409) {
        message(form, 'Bu e-posta ile bir hesap var.');
        const a = Object.assign(document.createElement('a'), { href: '/giris', textContent: 'Giriş yap' });
        form.querySelector('.form-message')!.append(' ', a);
      }
      if (r.status === 401 || r.status === 403) form.querySelector<HTMLInputElement>('[type=password], .secret input')?.select();
    } catch {
      message(form, 'Bağlantı kurulamadı. İnternetini kontrol edip tekrar dene.');
    } finally {
      if (leaving) return;
      button.disabled = false;
      button.textContent = label;
    }
  });
}

// Giriş ve kayıt arasında geçince e-posta yeniden yazılmaz (yalnızca bu sekmede, sayfa kapanınca silinir).
for (const i of document.querySelectorAll<HTMLInputElement>('[data-carry]')) {
  i.value ||= sessionStorage.getItem(CARRY) ?? '';
  i.addEventListener('input', () => sessionStorage.setItem(CARRY, i.value));
  // Telefonda klavye kendiliğinden açılmasın
  if (matchMedia('(hover: hover)').matches) (i.value ? i.form!.querySelector<HTMLInputElement>('.secret input')! : i).focus();
}

for (const i of document.querySelectorAll<HTMLInputElement>('[data-suggest]')) {
  const look = () => {
    const better = suggestEmail(i.value);
    if (!better) return note(i);
    const b = Object.assign(document.createElement('button'), { type: 'button', textContent: better });
    b.addEventListener('click', () => {
      i.value = better;
      i.dispatchEvent(new Event('input'));
      note(i);
      i.form!.querySelector<HTMLInputElement>('.secret input')!.focus();
    });
    note(i, 'Şunu mu demek istedin: ', b);
  };
  look(); // öteki sayfadan taşınan adres
  // Yazmaya ara verince bakılır. Alandan çıkarken bakılsaydı düğme kayar, tıklama boşa giderdi.
  let timer = 0;
  i.addEventListener('input', () => {
    note(i);
    clearTimeout(timer);
    timer = window.setTimeout(look, 500);
  });
}

for (const i of document.querySelectorAll<HTMLInputElement>('.secret input')) {
  const caps = (e: KeyboardEvent) => (e.getModifierState?.('CapsLock') ? note(i, 'Caps Lock açık.') : note(i));
  i.addEventListener('keydown', caps);
  i.addEventListener('keyup', caps);
  const length = i.closest('.field')!.querySelector('[data-length]');
  if (length) i.addEventListener('input', () => length.classList.toggle('met', i.value.length >= i.minLength));
}

for (const b of document.querySelectorAll<HTMLButtonElement>('[data-reveal]')) {
  const input = b.parentElement!.querySelector('input')!;
  b.addEventListener('click', () => {
    const show = input.type === 'password';
    input.type = show ? 'text' : 'password';
    b.textContent = show ? 'Gizle' : 'Göster';
    b.setAttribute('aria-label', show ? 'Parolayı gizle' : 'Parolayı göster');
    input.focus();
  });
}

const email = document.querySelector('[data-email]');
if (email) {
  const me = await fetch('/api/me').then((r) => r.json());
  email.textContent = me.user?.email ?? '';
  document.querySelector<HTMLElement>('[data-admin]')!.hidden = !me.user?.admin;
}

export {};
