// 1m veri dosyasının (format 3) internet için küçültülmüş hâli: mumlar bir öncekine göre fark olarak yazılır ve
// baytlar ağırlığına göre gruplanır. Kayıpsızdır; brotli ile birlikte ~93 MB -> ~12 MB.
// Sütunlar: t, o, h, l, c, ask o/h/l/c (Int32) + kaynak (Uint8) = mum başına 37 bayt.

/** @param {Uint8Array} raw @returns {Uint8Array} */
export function packBars(raw) {
  const n = raw.length / 37;
  const a = new Int32Array(new Uint8Array(raw.subarray(0, 36 * n)).buffer);
  const out = new Uint8Array(raw.length);
  out.set(raw.subarray(36 * n), 36 * n);
  const put = (/** @type {number} */ k, /** @type {number} */ v) => {
    for (let p = 0; p < 4; p++) out[p * 9 * n + k] = v >> (8 * p);
  };
  for (let i = 0; i < n; i++) {
    const [t, o, h, l, c] = [a[i], a[n + i], a[2 * n + i], a[3 * n + i], a[4 * n + i]];
    put(i, t - (i ? a[i - 1] : 0));
    put(n + i, o - (i ? a[4 * n + i - 1] : 0));
    put(2 * n + i, h - o);
    put(3 * n + i, o - l);
    put(4 * n + i, c - o);
    put(5 * n + i, a[5 * n + i] - o);
    put(6 * n + i, a[6 * n + i] - h);
    put(7 * n + i, a[7 * n + i] - l);
    put(8 * n + i, a[8 * n + i] - c);
  }
  return out;
}

/** @param {Uint8Array} packed @returns {Uint8Array<ArrayBuffer>} */
export function unpackBars(packed) {
  const n = packed.length / 37;
  const m = 9 * n;
  const a = new Int32Array(m);
  for (let k = 0; k < m; k++) a[k] = packed[k] | (packed[m + k] << 8) | (packed[2 * m + k] << 16) | (packed[3 * m + k] << 24);
  for (let i = 0; i < n; i++) {
    if (i) {
      a[i] += a[i - 1];
      a[n + i] += a[4 * n + i - 1];
    }
    const o = a[n + i];
    a[2 * n + i] += o;
    a[3 * n + i] = o - a[3 * n + i];
    a[4 * n + i] += o;
    a[5 * n + i] += o;
    a[6 * n + i] += a[2 * n + i];
    a[7 * n + i] += a[3 * n + i];
    a[8 * n + i] += a[4 * n + i];
  }
  const out = new Uint8Array(37 * n);
  out.set(new Uint8Array(a.buffer));
  out.set(packed.subarray(36 * n), 36 * n);
  return out;
}
