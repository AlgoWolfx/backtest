// Yayındaki sunucu için veri dosyalarını küçültür: data/bars-dukascopy/<SEMBOL>.bin -> data/bars-packed/<SEMBOL>.pack.br (+ .json, günlük özet .daily.json)
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { packBars, unpackBars } from '../shared/barpack.js';
import { dailyBars } from '../shared/daily.js';

const DATA = process.env.BACKTEST_DATA_DIR || 'data';
const SRC = path.join(DATA, 'bars-dukascopy');
const OUT = process.env.BACKTEST_PACK_DIR || path.join(DATA, 'bars-packed');
fs.mkdirSync(OUT, { recursive: true });
const { BROTLI_PARAM_QUALITY: Q, BROTLI_PARAM_LGWIN: W } = zlib.constants;
for (const f of fs.readdirSync(SRC).filter((x) => x.endsWith('.bin'))) {
  const id = f.slice(0, -4);
  const raw = fs.readFileSync(path.join(SRC, f));
  const packed = packBars(raw);
  if (Buffer.compare(raw, unpackBars(packed)) !== 0) throw new Error(`${id}: açılan veri aslıyla aynı değil`);
  const br = zlib.brotliCompressSync(packed, { params: { [Q]: 5, [W]: 24 } });
  fs.writeFileSync(path.join(OUT, `${id}.pack.br`), br);
  fs.writeFileSync(path.join(OUT, `${id}.daily.json`), JSON.stringify(dailyBars(raw, JSON.parse(fs.readFileSync(path.join(SRC, `${id}.json`), 'utf8')).count)));
  fs.copyFileSync(path.join(SRC, `${id}.json`), path.join(OUT, `${id}.json`));
  console.log(`${id}: ${(raw.length / 1e6).toFixed(0)} MB -> ${(br.length / 1e6).toFixed(1)} MB`);
}
