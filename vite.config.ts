import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// index.html = panel. site/ = yayındaki tanıtım ve hesap sayfaları (adres eşlemesi: server/index.mjs, PAGES).
const site = ['index', 'giris', 'kayit', 'hesap', 'admin', 'gizlilik', 'kosullar', 'rehber', '404'].map((p) => `site/${p}.html`);

export default defineConfig({
  plugins: [react()],
  build: { outDir: 'dist', chunkSizeWarningLimit: 1500, target: 'es2022', rollupOptions: { input: ['index.html', ...site] } },
});
