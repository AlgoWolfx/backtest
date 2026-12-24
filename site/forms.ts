// Kayıt, giriş ve hesap formları. <form data-action="login" data-then="/panel">
// Alan hataları alanın altında, sunucu yanıtı .form-message içinde gösterilir.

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
    button.disabled = true;
    button.textContent = button.dataset.busy ?? label;
    try {
      const r = await fetch(`/api/auth/${form.dataset.action}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(Object.fromEntries(new FormData(form))),
      });
      if (r.ok) {
        if (form.dataset.then) return location.assign(form.dataset.then);
        form.reset();
        return message(form, form.dataset.done ?? '', true);
      }
      message(form, (await r.json().catch(() => null))?.error ?? 'Sunucu yanıt vermedi. Biraz sonra tekrar dene.');
    } catch {
      message(form, 'Bağlantı kurulamadı. İnternetini kontrol edip tekrar dene.');
    } finally {
      button.disabled = false;
      button.textContent = label;
    }
  });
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
}

export {};
