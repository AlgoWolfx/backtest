// Yönetim sayfasının (/admin) girişini kurar: üyelikten ayrı parola ve telefondaki doğrulama uygulaması (sunucuda çalıştırılır).
//   node server/make-admin.mjs             yeni parola ve kurulum anahtarı üretir, eskisi geçersiz olur
//   node server/make-admin.mjs --kaldir    yönetim sayfasını kapatır
import path from 'node:path';
import { openAccounts } from './accounts.mjs';

const accounts = openAccounts(path.join(process.env.BACKTEST_DATA_DIR || 'data', 'accounts.db'));
if (process.argv[2] === '--kaldir') {
  accounts.removeAdmin();
  console.log('Yönetim sayfası kapatıldı.');
} else if (process.argv[2]) {
  console.error('Yönetim girişi artık üye hesabına bağlı değil: e-posta yazmadan çalıştır.');
  process.exitCode = 1;
} else {
  const { password, secret } = await accounts.createAdmin();
  console.log(`Parola:           ${password}
Kurulum anahtarı: ${secret.match(/.{4}/g).join(' ')}

Parolayı parola yöneticine kaydet. Anahtarı telefonda Google Authenticator gibi bir uygulamaya gir
("Kurulum anahtarı gir", hesap adı: GXREPLAY, tür: zamana dayalı). İkisi de bir daha gösterilmez.`);
}
accounts.close();
