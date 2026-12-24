// Kişisel şablonların kayıt yeri. Hesaplı sitede kullanıcının hesabı (sunucu), yerel kullanımda tarayıcı.
// Okumalar eşzamanlı kalsın diye hesaptakiler açılışta belleğe alınır; her değişiklik sırayla sunucuya yazılır.

const IMPORTED = 'backtest.templatesImported';
const isTemplateKey = (k: string) => /^backtest\.(drawTemplates?\.[a-z]+|chartTemplates)$/.test(k);

let account: Record<string, string> | null = null; // null: yerel kullanım
let queue: Promise<unknown> = Promise.resolve();
let writes = 0; // başlayan yazma sayısı
let pending = 0; // bitmemiş yazma sayısı
let onError = () => {};

export const getTemplate = (key: string): string | null => (account ? (account[key] ?? null) : localStorage.getItem(key));

/** value null ise kaydı siler. */
export function putTemplate(key: string, value: string | null) {
  if (!account) return value == null ? localStorage.removeItem(key) : localStorage.setItem(key, value);
  if (value == null) delete account[key];
  else account[key] = value;
  void send(key, value).catch(() => onError());
}

function send(key: string, value: string | null) {
  writes++;
  pending++;
  const run = queue.then(async () => {
    // keepalive: kaydettikten hemen sonra sayfa kapansa da istek tamamlanır (tarayıcı sınırı 64 KB)
    const r = await fetch(`/api/templates/${key}`, { method: value == null ? 'DELETE' : 'PUT', body: value ?? undefined, keepalive: (value?.length ?? 0) < 20_000 });
    if (!r.ok) throw new Error(String(r.status));
  });
  queue = run.catch(() => {}).finally(() => pending--);
  return run;
}

/** Hesaptaki şablonları okur. Okurken bir değişiklik yapıldıysa eski yanıt onun üstüne yazmaz. */
async function pull() {
  const at = writes;
  const r = await fetch('/api/templates');
  if (!r.ok) throw new Error(`şablonlar okunamadı (${r.status})`);
  const v = await r.json();
  if (at === writes && !pending) account = v;
}

/** Hesaplı sitede açılışta bir kez çağrılır. */
export async function loadAccountTemplates(failed: () => void) {
  onError = failed;
  await pull();
  // Bu özellikten önce tarayıcıya kaydedilmiş şablonlar bir kez hesaba taşınır (hesapta olanın üstüne yazılmaz).
  if (!localStorage.getItem(IMPORTED)) {
    const keys = Object.keys(localStorage).filter((k) => isTemplateKey(k) && account![k] === undefined);
    const jobs = keys.map((k) => send(k, (account![k] = localStorage.getItem(k)!)));
    Promise.all(jobs).then(() => localStorage.setItem(IMPORTED, '1'), failed);
  }
  // Başka cihazda / sekmede kaydedilen şablon, bu sekmeye dönünce görünür.
  window.addEventListener('focus', () => void pull().catch(() => {}));
}
