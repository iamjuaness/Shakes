// Reads the HTML of a chapter as blocks with their pieces of text. Word, EPUB, HTML, Markdown and PDF start here (EXP-01, EXP-02).
// It is pure and it needs no page. Test: node src/export.test.ts
import { esEnlace } from "./enlaces.ts";
import type { Node } from "./tree.ts";

// nota: the text of a footnote (`t` is empty). cod: code, thus no other format. The last four are the ids of the marks of the revision and of
// the comments (REV-04): only the HTML that did not go through `htmlFinal` has them. idx: the entries of the index (MAQ-10). lang: another language.
export interface Run { t: string; b: boolean; i: boolean; nota?: string; u?: boolean; s?: boolean; cod?: boolean; href?: string; idx?: string[]; lang?: string; ins?: string; del?: string; formato?: string; coms?: string[] }
// w×h in pixels; ancho: % of the text width. pie: the caption. tam: the width of the text box, or a full page; without it, the width of a column.
// donde: at the top or at the bottom of a page; without it, where it is in the text (MAQ-05).
export interface Imagen { src: string; w: number; h: number; ancho: number; alt: string; pie?: string; tam?: "ancho" | "pagina"; donde?: "arriba" | "abajo" }
export interface Fila { cab: boolean; celdas: Block[][]; une?: [number, number][] } // une: the columns and the rows of each cell, if one of them has more than one
// What a block is inside of. Two blocks are in the same list if they have the same object. `n`: the number of an item, or where a list starts.
export interface Caja { tag: "ul" | "ol" | "li" | "blockquote"; n?: number }
export interface Lista { nivel: number; ordenada: boolean; inicio?: number } // inicio: only the first paragraph of a list has it
// tag: p, h1-h6, li (the first paragraph of an item), blockquote (a paragraph of a quote), pre, table, img, hr, salto (a page break).
// sp: the element of a script. ref: a reference of the bibliography (INV-05). num: the number of the item. rp: the revision of the block.
// escena: the id of the scene that a cut starts.
export interface Block { tag: string; runs: Run[]; escena?: string; sp?: string; img?: Imagen; filas?: Fila[]; num?: number; ref?: boolean; cajas?: Caja[]; lista?: Lista; rp?: string }

export const dec = (s: string) => s.replace(/&nbsp;/g, " ").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&");
// XML 1.0 does not have control characters or half of a pair: with only one, Word or a reader does not open the file.
export const xml = (s: string) => s.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]|[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]/g, "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
export const xmlAttr = (s: string) => xml(s).replace(/"/g, "&quot;");
export const atributo = (s: string, n: string) => dec(s.match(new RegExp(`(?:^|\\s)${n}="([^"]*)"`))?.[1] ?? "");
const descifrar = (s: string) => { try { return decodeURIComponent(s); } catch { return s; } };
export const bytesDe = (url: string) => Uint8Array.from(atob(url.slice(url.indexOf(",") + 1)), (c) => c.charCodeAt(0));

const TOKEN = /<(\/?)([a-z][a-z0-9]*)\b((?:"[^"]*"|[^">])*)>|<!--[\s\S]*?-->|[^<]+|</gi;
const MARCA: Record<string, keyof Run> = { strong: "b", b: "b", em: "i", i: "i", u: "u", s: "s", strike: "s", del: "s", code: "cod" };
const EN_LINEA = new Set([...Object.keys(MARCA), "a", "ins", "span", "cite", "sup", "sub", "small", "mark"]);
const MAYUS = new Set(["heading", "character", "transition"]); // the elements of a script that are in capital letters

export function parseBlocks(html = ""): Block[] {
  const out: Block[] = [], cajas: Caja[] = [], dichos = new Set<Caja>(); // dichos: the items and the lists that have their first paragraph
  let abiertas: { tag: string; f: Partial<Run> }[] = [], formato: Partial<Run> = {}, b: Block | null = null, mayus = false;
  const mezclar = () => { formato = Object.assign({}, ...abiertas.map((x) => x.f)); const c = abiertas.flatMap((x) => x.f.coms ?? []), i = abiertas.flatMap((x) => x.f.idx ?? []); if (c.length) formato.coms = c; if (i.length) formato.idx = i; };
  const poner = (r: { t: string; nota?: string }) => { b!.runs.push({ b: false, i: false, ...formato, ...r }); };
  const lista = () => cajas.filter((c) => c.tag === "ul" || c.tag === "ol");
  const fin = () => {
    if (b?.sp === "paren" && b.runs[0] && !b.runs[0].t.startsWith("(")) { b.runs.unshift({ t: "(", b: false, i: false }); b.runs.push({ t: ")", b: false, i: false }); }
    b = null; abiertas = []; formato = {}; mayus = false;
  };
  const meter = (x: Block, attrs: string) => {
    const rp = atributo(attrs, "data-rp"), ls = lista(), li = [...cajas].reverse().find((c) => c.tag === "li");
    if (rp) x.rp = rp;
    if (cajas.length) x.cajas = [...cajas];
    if (ls.length) {
      const suya = ls[ls.length - 1];
      x.lista = { nivel: ls.length - 1, ordenada: suya.tag === "ol", ...(dichos.has(suya) ? {} : { inicio: suya.n ?? 1 }) };
      dichos.add(suya);
    }
    if (li && !dichos.has(li)) { dichos.add(li); if (x.tag === "p") x.tag = "li"; if (li.n !== undefined) x.num = li.n; }
    else if (x.tag === "p" && cajas.length && cajas[cajas.length - 1].tag === "blockquote") x.tag = "blockquote";
    out.push(x);
    return x;
  };
  const abrir = (tag: string, attrs = "") => {
    fin();
    const sp = atributo(attrs, "data-sp");
    b = meter({ tag, runs: [], ...(sp ? { sp } : {}), ...(attrs.includes("data-ref") ? { ref: true } : {}) }, attrs);
    mayus = MAYUS.has(sp);
    if (tag === "pre") formato = { cod: true };
  };
  TOKEN.lastIndex = 0;
  for (let m; (m = TOKEN.exec(html)); ) {
    const [tok, cierra, nombre, attrs = ""] = m, tag = nombre?.toLowerCase();
    if (!tag) {
      if (tok.startsWith("<!--") || (!b && !tok.trim())) continue;
      if (!b) abrir("p"); // an old text without its paragraph
      const s = mayus ? dec(tok).toUpperCase() : dec(tok);
      if ((b as Block | null)?.tag === "pre") s.split(/\r?\n/).forEach((x, k) => { if (k) poner({ t: "\n" }); if (x) poner({ t: x }); });
      else poner({ t: s });
    } else if (/^(?:p|h[1-6]|pre)$/.test(tag)) { if (cierra) fin(); else abrir(tag, attrs); }
    else if (tag === "br") { if (!b) abrir("p"); poner({ t: "\n" }); }
    else if (tag === "ul" || tag === "ol" || tag === "blockquote" || tag === "li") {
      const vacio = cierra && tag === "li" && !b && cajas.length && cajas[cajas.length - 1].tag === "li" && !dichos.has(cajas[cajas.length - 1]);
      if (vacio) abrir("p"); // an item without a paragraph is an item
      fin();
      if (cierra) { const k = cajas.map((c) => c.tag).lastIndexOf(tag); if (k >= 0) cajas.length = k; continue; }
      const madre = cajas[cajas.length - 1], n = Number(atributo(attrs, "start"));
      if (tag === "li") { const van = siguiente.get(madre) ?? madre?.n; if (van !== undefined) siguiente.set(madre, van + 1); cajas.push({ tag, ...(van !== undefined ? { n: van } : {}) }); }
      else cajas.push({ tag, ...(tag === "ol" ? { n: Number.isInteger(n) && n > 0 ? n : 1 } : {}) });
    } else if (tag === "hr") { fin(); const escena = atributo(attrs, "data-escena"); meter({ tag: attrs.includes("data-salto") ? "salto" : "hr", runs: [], ...(escena ? { escena } : {}) }, attrs); }
    else if (tag === "img") {
      const n = (k: string, d: number) => Number(atributo(attrs, k)) || d, pie = atributo(attrs, "data-leyenda").trim(), tam = atributo(attrs, "data-tam"), donde = atributo(attrs, "data-donde");
      meter({ tag: "img", runs: [], img: { src: atributo(attrs, "src"), alt: atributo(attrs, "alt"), w: n("data-w", 600), h: n("data-h", 400), ancho: Math.min(100, n("data-ancho", 100)),
        ...(pie ? { pie } : {}), ...(tam === "ancho" || tam === "pagina" ? { tam } : {}), ...(donde === "arriba" || donde === "abajo" ? { donde } : {}) } }, attrs);
    } else if (tag === "table" && !cierra) {
      fin();
      const hasta = html.indexOf("</table>", TOKEN.lastIndex), dentro = html.slice(TOKEN.lastIndex, hasta < 0 ? undefined : hasta), sigue = hasta < 0 ? html.length : hasta + 8;
      const filas = [...dentro.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)].map((f): Fila => {
        const celdas = [...f[1].matchAll(/<(t[dh])\b([^>]*)>([\s\S]*?)<\/\1>/gi)], n = (attrs: string, k: string) => Math.min(100, Math.max(1, Math.floor(Number(atributo(attrs, k))) || 1));
        const une = celdas.map((c): [number, number] => [n(c[2], "colspan"), n(c[2], "rowspan")]);
        return { cab: celdas.length > 0 && celdas.every((c) => c[1].toLowerCase() === "th"), celdas: celdas.map((c) => parseBlocks(c[3])), ...(une.some(([c, r]) => c > 1 || r > 1) ? { une } : {}) };
      });
      meter({ tag: "table", runs: [], filas: filas.filter((f) => f.celdas.length) }, attrs);
      TOKEN.lastIndex = sigue; // the cells use the same expression
    } else if (EN_LINEA.has(tag)) {
      if (cierra) { const k = abiertas.map((x) => x.tag).lastIndexOf(tag); if (k >= 0) { abiertas.splice(k, 1); mezclar(); if ((b as Block | null)?.tag === "pre") formato.cod = true; } continue; }
      const id = atributo(attrs, "data-r"), href = tag === "a" ? atributo(attrs, "href") : "", nota = tag === "span" ? atributo(attrs, "data-pie") : "", rf = atributo(attrs, "data-rf"), c = atributo(attrs, "data-c"), idx = tag === "span" ? atributo(attrs, "data-idx").trim() : "", lang = tag === "span" ? atributo(attrs, "lang") : "";
      if (nota) { if (!b) abrir("p"); poner({ t: "", nota: descifrar(nota) }); }
      const f: Partial<Run> = id && (tag === "ins" || tag === "del") ? { [tag]: id } : esEnlace(href) ? { href } : rf ? { formato: rf } : c ? { coms: [c] } : idx ? { idx: [idx] } : lang ? { lang } : MARCA[tag] ? { [MARCA[tag]]: true } : {};
      if (Object.keys(f).length && !b) abrir("p");
      abiertas.push({ tag, f });
      if (Object.keys(f).length) { mezclar(); if ((b as Block | null)?.tag === "pre") formato.cod = true; }
    }
  }
  fin();
  return out;
}
const siguiente = new WeakMap<Caja, number>(); // the number of the next item of a list

export const vineta = (b: Pick<Block, "num">) => (b.num !== undefined ? `${b.num}. ` : "• ");
// Blocks as one paragraph, for the formats where a cell has only text.
export const enLinea = (bs: Block[]): Run[] => bs.flatMap((b, k) => [...(k ? [{ t: "\n", b: false, i: false }] : []), ...(b.tag === "li" ? [{ t: vineta(b), b: false, i: false }] : []), ...b.runs]);

// The cells of a table with their place (MAQ-02). A cell covers cs columns and rs rows. The next ones go to the free places.
export interface Celda<T = Block[]> { bloques: T; fila: number; col: number; cs: number; rs: number; cab: boolean }
type Filas<T> = (Pick<Fila, "cab" | "une"> & { celdas: T[] })[];
export function rejilla<T>(filas: Filas<T>): { celdas: Celda<T>[]; cols: number } {
  const ocupa: boolean[][] = filas.map(() => []), celdas: Celda<T>[] = [];
  let cols = 1;
  filas.forEach((f, fila) => {
    let col = 0;
    f.celdas.forEach((bloques, k) => {
      while (ocupa[fila][col]) col++;
      const cs = f.une?.[k][0] ?? 1, rs = Math.min(f.une?.[k][1] ?? 1, filas.length - fila);
      for (let r = 0; r < rs; r++) for (let c = 0; c < cs; c++) ocupa[fila + r][col + c] = true;
      celdas.push({ bloques, fila, col, cs, rs, cab: f.cab });
      cols = Math.max(cols, (col += cs));
    });
  });
  return { celdas, cols };
}

// For the formats without merged cells: each cell is in its first place, and the other places that it covers are empty.
export function sinUnir<T>(filas: Filas<T>): (T | undefined)[][] {
  const { celdas, cols } = rejilla(filas), r = filas.map(() => Array<T | undefined>(cols).fill(undefined));
  for (const c of celdas) r[c.fila][c.col] = c.bloques;
  return r;
}

// The opposite of the containers of `parseBlocks`: pieces of HTML with what each one is inside of -> nested lists and quotes.
export function envolver(piezas: { html: string; cajas?: Caja[] }[]): string {
  let out = "", antes: Caja[] = [];
  const cerrar = (n: number) => { for (let k = antes.length - 1; k >= n; k--) out += `</${antes[k].tag}>`; };
  for (const { html, cajas = [] } of piezas) {
    let n = 0;
    while (n < antes.length && antes[n] === cajas[n]) n++;
    cerrar(n);
    out += cajas.slice(n).map((c) => `<${c.tag}${c.tag === "ol" && c.n !== undefined && c.n !== 1 ? ` start="${c.n}"` : ""}>`).join("") + html;
    antes = cajas;
  }
  cerrar(0);
  return out;
}

// The cover: the picture of the root (a JPEG or a PNG in a data URL) as bytes, with its size.
export interface Cover { ext: "jpg" | "png"; mime: "jpeg" | "png"; data: Uint8Array; w: number; h: number; url: string }
export function coverOf(n: Node): Cover | null {
  const url = n.meta?.cover, m = url?.match(/^data:image\/(jpeg|png);base64,(.+)$/);
  if (!url || !m) return null;
  return { ext: m[1] === "png" ? "png" : "jpg", mime: m[1] as "jpeg" | "png", data: bytesDe(url), w: n.meta?.cw || 600, h: n.meta?.ch || 900, url };
}
