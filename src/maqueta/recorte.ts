// The part of a font that a PDF needs (MAQ-06): only the glyphs of the text. The numbers of the glyphs do not change.
// Test: node src/imprenta.test.ts
import { tablasDe, type Datos } from "./fuentes.ts";

const TABLAS = ["cvt ", "fpgm", "glyf", "head", "hhea", "hmtx", "loca", "maxp", "prep"]; // what a PDF asks for in a TrueType font
const suma = (v: DataView, desde: number, largo: number) => { let s = 0; for (let i = desde; i < desde + largo; i += 4) s = (s + v.getUint32(i)) >>> 0; return s; };

function truetype(sfnt: Uint8Array, usados: Iterable<number>): Uint8Array {
  const { v, dir, largo } = tablasDe(sfnt), n = v.getUint16(dir.maxp + 4), larga = v.getInt16(dir.head + 50) === 1;
  const en = (g: number) => (larga ? v.getUint32(dir.loca + g * 4) : v.getUint16(dir.loca + g * 2) * 2), quedan = new Set([0, ...usados]);
  for (const g of quedan) { // a glyph can be made of others: the set grows while the loop goes through it
    const p = dir.glyf + en(g);
    if (g >= n || en(g + 1) - en(g) < 10 || v.getInt16(p) >= 0) continue;
    for (let q = p + 10, sigue = true; sigue;) {
      const que = v.getUint16(q);
      quedan.add(v.getUint16(q + 2));
      q += 4 + (que & 1 ? 4 : 2) + (que & 8 ? 2 : que & 0x40 ? 4 : que & 0x80 ? 8 : 0);
      sigue = !!(que & 0x20);
    }
  }
  const loca = new Uint8Array((n + 1) * 4), lv = new DataView(loca.buffer), partes: Uint8Array[] = [];
  let pos = 0;
  for (let g = 0; g < n; g++) {
    lv.setUint32(g * 4, pos);
    if (!quedan.has(g)) continue;
    const x = sfnt.subarray(dir.glyf + en(g), dir.glyf + en(g + 1));
    partes.push(x);
    pos += (x.length + 3) & ~3;
  }
  lv.setUint32(n * 4, pos);
  const glyf = new Uint8Array(pos);
  pos = 0;
  for (const x of partes) { glyf.set(x, pos); pos += (x.length + 3) & ~3; }
  const head = sfnt.slice(dir.head, dir.head + largo.head), hv = new DataView(head.buffer);
  hv.setInt16(50, 1); // `loca` has numbers of 32 bits
  hv.setUint32(8, 0);
  const tablas = TABLAS.filter((t) => dir[t]).map((t) => ({ t, x: t === "glyf" ? glyf : t === "loca" ? loca : t === "head" ? head : sfnt.subarray(dir[t], dir[t] + largo[t]) }));
  const cab = 12 + tablas.length * 16, out = new Uint8Array(cab + tablas.reduce((s, { x }) => s + ((x.length + 3) & ~3), 0)), o = new DataView(out.buffer), pot = Math.floor(Math.log2(tablas.length));
  o.setUint32(0, 0x00010000); o.setUint16(4, tablas.length); o.setUint16(6, 16 << pot); o.setUint16(8, pot); o.setUint16(10, tablas.length * 16 - (16 << pot));
  let p = cab, enHead = 0;
  tablas.forEach(({ t, x }, i) => {
    const r = 12 + i * 16;
    out.set(x, p);
    for (let k = 0; k < 4; k++) out[r + k] = t.charCodeAt(k);
    if (t === "head") enHead = p;
    o.setUint32(r + 4, suma(o, p, (x.length + 3) & ~3)); o.setUint32(r + 8, p); o.setUint32(r + 12, x.length);
    p += (x.length + 3) & ~3;
  });
  o.setUint32(enHead + 8, (0xb1b0afba - suma(o, 0, out.length)) >>> 0);
  return out;
}

// ---------- CFF ----------
// A list of the CFF format: where each piece starts, and where the list ends.
function lista(v: DataView, p: number): { en: number[]; fin: number } {
  const n = v.getUint16(p);
  if (!n) return { en: [], fin: p + 2 };
  const t = v.getUint8(p + 2), base = p + 3 + (n + 1) * t - 1;
  const en = Array.from({ length: n + 1 }, (_, i) => { let x = 0; for (let k = 0; k < t; k++) x = x * 256 + v.getUint8(p + 3 + i * t + k); return base + x; });
  return { en, fin: en[n] };
}
// The operators of a dictionary with their numbers. The ones of two bytes are 1200 + the second one.
function diccionario(v: DataView, p: number, fin: number): Map<number, number[]> {
  const out = new Map<number, number[]>();
  for (let xs: number[] = []; p < fin;) {
    const b = v.getUint8(p++);
    if (b <= 21) { out.set(b === 12 ? 1200 + v.getUint8(p++) : b, xs); xs = []; }
    else if (b === 28) { xs.push(v.getInt16(p)); p += 2; }
    else if (b === 29) { xs.push(v.getInt32(p)); p += 4; }
    else if (b === 30) { while ((v.getUint8(p++) & 15) !== 15) { /* a real number: nothing here uses it */ } xs.push(0); }
    else if (b <= 246) xs.push(b - 139);
    else if (b <= 250) xs.push((b - 247) * 256 + v.getUint8(p++) + 108);
    else xs.push(-(b - 251) * 256 - v.getUint8(p++) - 108);
  }
  return out;
}
// The glyphs that the text does not use become empty, and they keep their place: no other number of the font changes, and the compression takes the
// zeros away. `cid`: the number that the PDF writes for each glyph, which is another one if the font has its own.
function cff(tabla: Uint8Array, usados: Set<number>, entera: boolean): { data: Uint8Array; cid: (g: number) => number } {
  const data = tabla.slice(), v = new DataView(data.buffer), nombres = lista(v, v.getUint8(2)), dic = lista(v, nombres.fin), top = diccionario(v, dic.en[0], dic.en[1]);
  const letras = lista(v, top.get(17)![0]), n = letras.en.length - 1;
  if (!entera) for (let g = 1; g < n; g++) if (!usados.has(g) && letras.en[g + 1] > letras.en[g]) { data.fill(0, letras.en[g], letras.en[g + 1]); data[letras.en[g]] = 14; } // 14: the end of a glyph
  const cids = [0];
  if (top.has(1230)) { // the font has its own numbers
    let p = top.get(15)![0];
    const f = v.getUint8(p++);
    while (cids.length < n) {
      const a = v.getUint16(p);
      p += 2;
      if (!f) { cids.push(a); continue; }
      const mas = f === 1 ? v.getUint8(p) : v.getUint16(p);
      p += f;
      for (let k = 0; k <= mas; k++) cids.push(a + k);
    }
  }
  return { data, cid: top.has(1230) ? (g) => cids[g] ?? 0 : (g) => g };
}

export function recortar(d: Datos, usados: Set<number>): { data: Uint8Array; cid: (g: number) => number } {
  const { dir, largo } = tablasDe(d.sfnt);
  if (d.cff) return cff(d.sfnt.subarray(dir["CFF "], dir["CFF "] + largo["CFF "]), usados, !!d.entera);
  return { data: d.entera ? d.sfnt : truetype(d.sfnt, usados), cid: (g) => g };
}
