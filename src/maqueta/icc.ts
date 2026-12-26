// Color profiles of a PDF for a printer (MAQ-07). The user loads the profile of the printer. The one of sRGB is made here from its public numbers.
// Test: node src/imprenta.test.ts
const ascii = (b: Uint8Array, p: number, n: number) => String.fromCharCode(...b.subarray(p, p + n));
const COMPONENTES: Record<string, number> = { "GRAY": 1, "RGB ": 3, "CMYK": 4 };

// null: the file is not the profile of a printer.
export function leerIcc(b: Uint8Array): { n: number; nombre: string } | null {
  if (b.length < 132 || ascii(b, 36, 4) !== "acsp" || ascii(b, 12, 4) !== "prtr") return null;
  const n = COMPONENTES[ascii(b, 16, 4)], v = new DataView(b.buffer, b.byteOffset, b.byteLength);
  if (!n || v.getUint32(0) !== b.length) return null;
  let nombre = "";
  for (let i = 0; i < v.getUint32(128); i++) {
    const r = 132 + i * 12, p = v.getUint32(r + 4);
    if (r + 12 > b.length || ascii(b, r, 4) !== "desc" || p + 28 > b.length) continue;
    if (ascii(b, p, 4) === "desc") nombre = ascii(b, p + 12, Math.max(0, Math.min(200, v.getUint32(p + 8) - 1)));
    else { const largo = Math.min(400, v.getUint32(p + 20)), en = p + v.getUint32(p + 24); for (let k = 0; k + 1 < largo && en + k + 1 < b.length; k += 2) nombre += String.fromCharCode(v.getUint16(en + k)); }
  }
  return { n, nombre: nombre.replace(/[^\x20-\x7e\u00a0-\uffff]/g, "").trim() };
}

let hecho: Uint8Array | undefined;
export function sRgb(): Uint8Array {
  if (hecho) return hecho;
  const s15 = (x: number) => { const n = Math.round(x * 65536); return [(n >> 24) & 255, (n >> 16) & 255, (n >> 8) & 255, n & 255]; }, u32 = (n: number) => [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255], txt = (x: string) => [...x].map((c) => c.charCodeAt(0));
  const xyz = (...v: number[]) => [...txt("XYZ "), ...u32(0), ...v.flatMap(s15)], nombre = "sRGB", N = 1024, D50 = [0.9642, 1, 0.8249];
  const curva = Array.from({ length: N }, (_, i) => { const x = i / (N - 1), y = Math.round(65535 * (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4)); return [y >> 8, y & 255]; }).flat();
  const trc = [...txt("curv"), ...u32(0), ...u32(N), ...curva];
  const datos: [string[], number[]][] = [
    [["desc"], [...txt("desc"), ...u32(0), ...u32(nombre.length + 1), ...txt(nombre), 0, ...Array<number>(8 + 2 + 1 + 67).fill(0)]],
    [["cprt"], [...txt("text"), ...u32(0), ...txt("No copyright, use freely"), 0]],
    [["wtpt"], xyz(...D50)], [["rXYZ"], xyz(0.4361, 0.2225, 0.0139)], [["gXYZ"], xyz(0.3851, 0.7169, 0.0971)], [["bXYZ"], xyz(0.1431, 0.0606, 0.7139)],
    [["rTRC", "gTRC", "bTRC"], trc], // one curve for the three colors
  ];
  const etiquetas = datos.reduce((s, [t]) => s + t.length, 0), tabla: number[] = [], cuerpo: number[] = [];
  for (const [tags, x] of datos) {
    for (const t of tags) tabla.push(...txt(t), ...u32(132 + etiquetas * 12 + cuerpo.length), ...u32(x.length));
    cuerpo.push(...x, ...Array<number>((4 - (x.length % 4)) % 4).fill(0));
  }
  const total = 132 + tabla.length + cuerpo.length;
  const cab = [...u32(total), ...u32(0), ...u32(0x02100000), ...txt("mntrRGB XYZ "), 0x07, 0xea, 0, 1, 0, 1, 0, 0, 0, 0, 0, 0, ...txt("acsp"), ...Array<number>(28).fill(0), ...D50.flatMap(s15), ...Array<number>(48).fill(0)];
  return (hecho = new Uint8Array([...cab, ...u32(etiquetas), ...tabla, ...cuerpo]));
}
