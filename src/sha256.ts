// SHA-256 síncrono de un texto (UTF-8). Sin imports, para probarlo con node. Test: node src/sha256.test.ts
const K = Uint32Array.from({ length: 64 }, (_, i) => {
  let n = 2, c = 0;
  for (; c <= i; n++) if ([...Array(n).keys()].slice(2).every((d) => n % d)) c++;
  return Math.floor((Math.cbrt(n - 1) % 1) * 2 ** 32);
});

export function sha256Texto(texto: string): string {
  const m = new TextEncoder().encode(texto);
  const len = ((m.length + 9 + 63) >> 6) << 6;
  const b = new Uint8Array(len);
  b.set(m);
  b[m.length] = 0x80;
  new DataView(b.buffer).setBigUint64(len - 8, BigInt(m.length) * 8n);
  const h = Uint32Array.from({ length: 8 }, (_, i) => {
    let n = 2, c = 0;
    for (; c <= i; n++) if ([...Array(n).keys()].slice(2).every((d) => n % d)) c++;
    return Math.floor((Math.sqrt(n - 1) % 1) * 2 ** 32);
  });
  const w = new Uint32Array(64), v = new DataView(b.buffer);
  const r = (x: number, n: number) => (x >>> n) | (x << (32 - n));
  for (let o = 0; o < len; o += 64) {
    for (let i = 0; i < 16; i++) w[i] = v.getUint32(o + i * 4);
    for (let i = 16; i < 64; i++) w[i] = (w[i - 16] + (r(w[i - 15], 7) ^ r(w[i - 15], 18) ^ (w[i - 15] >>> 3)) + w[i - 7] + (r(w[i - 2], 17) ^ r(w[i - 2], 19) ^ (w[i - 2] >>> 10))) | 0;
    let [a, bb, c, d, e, f, g, hh] = h;
    for (let i = 0; i < 64; i++) {
      const t1 = (hh + (r(e, 6) ^ r(e, 11) ^ r(e, 25)) + ((e & f) ^ (~e & g)) + K[i] + w[i]) | 0;
      const t2 = ((r(a, 2) ^ r(a, 13) ^ r(a, 22)) + ((a & bb) ^ (a & c) ^ (bb & c))) | 0;
      hh = g; g = f; f = e; e = (d + t1) | 0; d = c; c = bb; bb = a; a = (t1 + t2) | 0;
    }
    [a, bb, c, d, e, f, g, hh].forEach((x, i) => (h[i] = (h[i] + x) | 0));
  }
  return [...h].map((x) => (x >>> 0).toString(16).padStart(8, "0")).join("");
}
