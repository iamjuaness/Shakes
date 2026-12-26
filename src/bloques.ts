// The text of a chapter, block by block (paragraph, title or code), and the changes to it that keep the tags.
// The search, the replacement and the operations on the text all use it. In the editor, `bloquesDoc` (Buscar.tsx) gives the same blocks.
// Test: node src/bloques.test.ts
import { BORRADO, mapaDe, textoDe } from "./texto.ts";

export interface Bloque { texto: string; codigo: boolean }
interface BloqueMapa extends Bloque { origen: number[]; fin: number } // the place in the HTML of each character, and of the end of the text

// The end of a block. A cell or an item closes a block only if its text has no paragraph (a file from before 2.0).
const FIN = /<\/(?:p|h\d|(pre))>|(?<!<\/(?:p|h\d|pre|ul|ol|li|blockquote|tr|tbody|table)>)<\/(?:li|td|th|div|blockquote)>/gi;
// A recorded revision deleted the break that starts the next paragraph: the two are one block.
const UNIDO = /^(?:<\/\w+>|<(?!hr|img|br|p\b|h\d)\w+[^>]*>)*<(?:p|h[1-6])\b[^>]* data-rp="[^"]*\bdel:/i;

function conMapa(html: string): BloqueMapa[] {
  const out: BloqueMapa[] = [], tapado = html.replace(BORRADO, (x) => "\0".repeat(x.length)); // the same length: the positions stay
  const anadir = (ini: number, fin: number, codigo: boolean) => {
    // `mapaDe` makes a line break of each block, <hr> and <br>. Only the <br> is text of the block.
    const { texto, origen } = mapaDe(html.slice(ini, fin)), k: number[] = [];
    for (let i = 0; i < texto.length; i++) { const p = ini + origen[i]; if (texto[i] !== "\n" || html[p] !== "<" || /^<br\b/i.test(html.slice(p, p + 4))) k.push(i); }
    return { texto: k.map((i) => texto[i]).join(""), codigo, origen: k.map((i) => ini + origen[i]), fin };
  };
  let ini = 0, previo: BloqueMapa | null = null;
  const cerrar = (b: BloqueMapa) => { if (previo) { b.texto = previo.texto + b.texto; b.origen = [...previo.origen, ...b.origen]; previo = null; } return b; };
  for (const m of tapado.matchAll(FIN)) {
    const b = cerrar(anadir(ini, m.index!, !!m[1]));
    ini = m.index! + m[0].length;
    if (html.includes(" data-rp=") && UNIDO.test(html.slice(ini, ini + 500))) previo = b; else out.push(b);
  }
  const resto = cerrar(anadir(ini, html.length, false));
  if (resto.texto.trim()) out.push(resto);
  return out;
}

// Each block, also the empty ones. The fast way: without the map of positions, and only for a text without recorded changes.
const P = "\u0001", PRE = "\u0002";
export function bloquesDe(html = ""): Bloque[] {
  if (html.includes(" data-r") || html.includes(P) || html.includes(PRE)) return conMapa(html);
  const partes = html.replace(FIN, (_, pre) => (pre ? PRE : P)).replace(/<(?!br\b)[^>]*>/gi, "").split(/([\u0001\u0002])/), out: Bloque[] = [];
  for (let i = 0; i < partes.length; i += 2) if (i + 1 < partes.length || textoDe(partes[i]).trim()) out.push({ texto: textoDe(partes[i]), codigo: partes[i + 1] === PRE });
  return out;
}

export interface Edicion { ini: number; fin: number; por: string } // characters of the block, and the text that goes in their place
export const aHtml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/\u00a0/g, "&nbsp;");

// Changes the text of the blocks. `f` gives the changes of each one, in order and without overlap. The tags stay where they are, and the new
// text goes where the old one started: it takes that format. The result: the new HTML and the number of changes.
// `marca`: the ids of a change when the record is on (REV-01). The old text stays as deleted, and the new one is marked as inserted.
export function editar(html: string, f: (b: Bloque, n: number) => Edicion[], marca?: () => { del: string; ins: string }): [string, number] {
  const cambios = bloquesDe(html).map(f);
  if (!cambios.some((c) => c.length)) return [html, 0];
  let out = "", i = 0, n = 0;
  conMapa(html).forEach(({ origen, fin: final }, k) => {
    for (const { ini, fin, por } of cambios[k] ?? []) {
      n++;
      const ids = marca?.(), nuevo = aHtml(por), donde = origen[ini] ?? final;
      out += html.slice(i, donde) + (ids ? "" : nuevo);
      i = donde;
      let viejo = "";
      const cerrar = () => { if (viejo) out += `<del data-r="${ids!.del}">${viejo}</del>`; viejo = ""; };
      for (let c = ini; c < fin; c++) {
        const p = origen[c], largo = html[p] === "<" ? html.slice(p).indexOf(">") + 1 : html.slice(p, p + 12).match(/^&[#\w]+;/)?.[0].length ?? 1;
        if (p > i) { cerrar(); out += html.slice(i, p); }
        if (ids) viejo += html.slice(p, p + largo);
        i = Math.max(i, p + largo);
      }
      cerrar();
      if (ids && nuevo) out += `<ins data-r="${ids.ins}">${nuevo}</ins>`;
    }
  });
  return [out + html.slice(i), n];
}

// What a character says in a paragraph. With a dash, the part of the narrator is between two dashes. With quotes, it is what is inside them.
export function dichoEn(texto: string): [number, number][] {
  const raya = texto.match(/^\s*[—–-]/);
  if (raya) {
    const cortes = [raya[0].length, ...[...texto.matchAll(/[—–]|(?<=\s)-(?=\p{L})|(?<=[\p{L}.,])-(?=[\s.,;:!?…]|$)/gu)].map((m) => m.index!).filter((i) => i >= raya[0].length), texto.length];
    return cortes.flatMap((x, k) => (k % 2 || k === cortes.length - 1 ? [] : [[x + (k ? 1 : 0), cortes[k + 1]] as [number, number]]));
  }
  return [...texto.matchAll(/«[^»]*»?|“[^”]*”?|„[^“”]*[“”]?|"[^"]*"?/g)].map((m) => [m.index!, m.index! + m[0].length]);
}
