// Parolasını unutan kullanıcı için geçici parola üretir (sunucuda, yönetici çalıştırır):
//   node server/reset-password.mjs kisi@ornek.com
import path from 'node:path';
import { randomBytes } from 'node:crypto';
import { openAccounts } from './accounts.mjs';

const accounts = openAccounts(path.join(process.env.BACKTEST_DATA_DIR || 'data', 'accounts.db'));
const user = accounts.findByEmail(process.argv[2]);
if (!user) {
  console.error('Bu e-posta ile hesap yok.');
  process.exitCode = 1;
} else {
  const password = randomBytes(9).toString('base64url');
  await accounts.setPassword(user.id, password);
  console.log(`Geçici parola: ${password}`);
}
accounts.close();
