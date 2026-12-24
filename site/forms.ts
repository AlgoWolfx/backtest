// Kayıt, giriş ve hesap formları. <form data-action="login" data-then="/panel">

const message = (form: HTMLFormElement, text: string, ok = false) => {
  const el = form.querySelector<HTMLElement>('.form-message')!;
  el.textContent = text;
  el.classList.toggle('ok', ok);
};

for (const form of document.querySelectorAll<HTMLFormElement>('form[data-action]')) {
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const button = form.querySelector<HTMLButtonElement>('button[type=submit]')!;
    message(form, '');
    button.disabled = true;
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
    }
  });
  form.querySelector<HTMLInputElement>('.show input')?.addEventListener('change', (e) => {
    const on = (e.target as HTMLInputElement).checked;
    for (const i of form.querySelectorAll<HTMLInputElement>('[autocomplete*=password]')) i.type = on ? 'text' : 'password';
  });
}

const email = document.querySelector('[data-email]');
if (email) {
  const me = await fetch('/api/me').then((r) => r.json());
  email.textContent = me.user?.email ?? '';
}

export {};
