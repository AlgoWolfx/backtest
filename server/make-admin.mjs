// Bir hesaba yönetim sayfasını (/admin) açar (sunucuda çalıştırılır):
//   node server/make-admin.mjs kisi@ornek.com            yetki verir
//   node server/make-admin.mjs kisi@ornek.com --kaldir   yetkiyi geri alır
import path from 'node:path';
import { openAccounts } from './accounts.mjs';

const accounts = openAccounts(path.join(process.env.BACKTEST_DATA_DIR || 'data', 'accounts.db'));
const user = accounts.findByEmail(process.argv[2]);
if (!user) {
  console.error('Bu e-posta ile hesap yok.');
  process.exitCode = 1;
} else {
  const on = process.argv[3] !== '--kaldir';
  accounts.setAdmin(user.id, on);
  console.log(on ? 'Yönetim sayfası açıldı: /admin' : 'Yönetim yetkisi kaldırıldı.');
}
accounts.close();
