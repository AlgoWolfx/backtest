// Kayıtta doğrulama e-postası gitmediği için sık yapılan adres hataları burada yakalanır.

const COMMON = ['gmail.com', 'hotmail.com', 'outlook.com', 'icloud.com', 'yahoo.com'];
/** Bunlara çok benzeyen ama gerçek olan adresler */
const REAL = ['mail.com', 'email.com', 'ymail.com', 'hotmail.co', 'yahoo.co'];

function distance(a: string, b: string): number {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    row = next;
  }
  return row[b.length];
}

/** "ad@gmial.com" için "ad@gmail.com"; adres olağansa null. */
export function suggestEmail(email: string): string | null {
  const at = email.lastIndexOf('@');
  const domain = email.slice(at + 1).trim().toLowerCase();
  if (at < 1 || !domain.includes('.') || COMMON.includes(domain) || REAL.includes(domain)) return null;
  const near = COMMON.find((c) => distance(domain, c) <= 2);
  return near ? `${email.slice(0, at).trim()}@${near}` : null;
}
