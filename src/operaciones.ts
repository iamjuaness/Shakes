// The operations on the text of a selection, a chapter or the whole book (EDI-14). Each one gives the new text, the number of changes and what they
// look like, so that the user sees them before. Test: node src/operaciones.test.ts
import { editar, bloquesDe, type Bloque, type Edicion } from "./bloques.ts";
import { sobrantes } from "./caracteres.ts";
import { corregir, type Estilo } from "./tipografia.ts";
import { antesDe, conTexto, scenes, type Node, type Rango } from "./tree.ts";

export const OPERACIONES = ["comillas", "espacios", "vacios", "lineas", "ocultos", "mayusculas", "minusculas", "titulo1", "frase"] as const;
export type Operacion = (typeof OPERACIONES)[number];
// These change the paragraphs. The record of changes (REV-01) does not keep them, and a poem or a script needs its lines.
export const DE_PARRAFOS: readonly Operacion[] = ["vacios", "lineas"];
export interface Alcance { solo?: string; rango?: Rango }
export interface Con { idioma: string; estilo: Estilo; lineal: (capId: string) => boolean } // `lineal`: a chapter where each line counts
export interface Muestra { cap: string; antes: string; quita: string; pone: string; despues: string }

const palabras = (b: Bloque, f: (p: string, en: number) => string): Edicion[] =>
  [...b.texto.matchAll(/[\p{L}\p{M}\p{N}]+(?:['’][\p{L}\p{M}]+)*/gu)].flatMap((m) => { const ini = m.index!, por = f(m[0], ini); return por === m[0] ? [] : [{ ini, fin: ini + m[0].length, por }]; });
const mayuscula = (s: string, idioma: string) => { const [c = "", ...r] = s; return c.toLocaleUpperCase(idioma) + r.join(""); };
const TEXTO: Partial<Record<Operacion, (b: Bloque, c: Con) => Edicion[]>> = {
  comillas: (b, c) => corregir(b.texto, c.estilo),
  espacios: (b) => [...b.texto.matchAll(/ {2,}/g)].map((m) => ({ ini: m.index!, fin: m.index! + m[0].length, por: " " })),
  ocultos: (b, c) => [...b.texto.matchAll(sobrantes(c.idioma))].map((m) => ({ ini: m.index!, fin: m.index! + 1, por: m[0] === "\t" ? " " : "" })),
  mayusculas: (b, c) => palabras(b, (p) => p.toLocaleUpperCase(c.idioma)),
  minusculas: (b, c) => palabras(b, (p) => p.toLocaleLowerCase(c.idioma)),
  titulo1: (b, c) => palabras(b, (p) => mayuscula(p.toLocaleLowerCase(c.idioma), c.idioma)),
  // The first word of each sentence. shortcut: it does not know the names, so it leaves them in small letters. Read the cards if the users ask for it.
  frase: (b, c) => {
    const abre = new Set([...b.texto.matchAll(/(?:^|[.!?…]["»”’)]*\s)[^\p{L}\p{N}]*/gu)].map((m) => m.index! + m[0].length));
    return palabras(b, (p, en) => { const x = p.toLocaleLowerCase(c.idioma); return abre.has(en) ? mayuscula(x, c.idioma) : x; });
  },
};

// ---------- Paragraphs ----------
interface Parrafo { ini: number; fin: number; dentro: number; atributos: string; cuerpo: string; bloque: number }
const CORTES = /<(\/?)(td|th|li|blockquote)\b[^>]*>|<p\b([^>]*)>([\s\S]*?)<\/p>|<(h\d|pre)\b[^>]*>[\s\S]*?<\/\5>/gi;
function parrafos(html: string): Parrafo[] {
  let dentro = 0, bloque = -1;
  const out: Parrafo[] = [];
  for (const m of html.matchAll(CORTES)) {
    if (m[2]) dentro += m[1] ? -1 : 1;
    else { bloque++; if (m[4] !== undefined) out.push({ ini: m.index!, fin: m.index! + m[0].length, dentro, atributos: m[3], cuerpo: m[4], bloque }); }
  }
  return out;
}
const vacio = (s: string) => !/<(?!\/?(?:strong|b|em|i|u|s|span|a|code|br)\b)|data-pie/i.test(s) && !s.replace(/<[^>]*>|&nbsp;|\s/g, "");
const quieto = (p: Parrafo) => !!p.dentro || /data-(?:sp|rp)/.test(p.atributos);
type Corte = [ini: number, fin: number, por: string, muestra: Omit<Muestra, "cap">];
const enRango = (r: Rango | undefined, k: number) => !r || (k >= r.ini[0] && k <= r.fin[0]);

const quitarVacios = (html: string, r?: Rango): Corte[] => parrafos(html).filter((p) => !quieto(p) && enRango(r, p.bloque) && vacio(p.cuerpo)).map((p) => [p.ini, p.fin, "", { antes: "", quita: "¶", pone: "", despues: "" }]);

// A text from a PDF or from an e-mail has a paragraph for each line. A line goes on if it does not end a sentence and the next one starts with a
// small letter. If all the lines have the same length, a line that is full goes on too.
function unirLineas(html: string, r?: Rango): Corte[] {
  const ps = parrafos(html), textos = bloquesDe(html).map((b) => b.texto), largos = ps.map((p) => textos[p.bloque].length), tope = largos.reduce((m, n) => Math.max(m, n), 0);
  const llenas = largos.filter((n) => n >= tope * 0.8).length, cortado = tope <= 110 && tope >= 40 && llenas >= 3 && llenas >= ps.length * 0.3, out: Corte[] = [];
  for (let i = 1; i < ps.length; i++) {
    const a = ps[i - 1], b = ps[i], ta = textos[a.bloque].trimEnd(), tb = textos[b.bloque].trimStart();
    if (quieto(a) || quieto(b) || !ta || !tb || html.slice(a.fin, b.ini).trim() || !enRango(r, a.bloque) || !enRango(r, b.bloque) || /^[—–•*-]/.test(tb)) continue;
    const parte = /\p{Ll}-$/u.test(ta) && /^\p{Ll}/u.test(tb), sigue = /^[\p{Ll},;]/u.test(tb) && !/[.!?…:]["»”’)]*$/.test(ta), llena = cortado && ta.length >= tope * 0.8;
    if (!parte && !sigue && !llena) continue;
    const fin = a.cuerpo.trimEnd(), ini = a.fin - 4 - (a.cuerpo.length - fin.length), hasta = b.ini + 2 + 1 + b.atributos.length + (b.cuerpo.length - b.cuerpo.trimStart().length);
    const guion = parte && fin.endsWith("-") ? 1 : 0;
    out.push([ini - guion, hasta, guion ? "" : " ", { antes: ta.slice(-40 - guion, guion ? -1 : undefined), quita: guion ? "-¶" : "¶", pone: guion ? "" : " ", despues: tb.slice(0, 40) }]);
  }
  return out;
}
const POR_CORTES: Partial<Record<Operacion, (html: string, r?: Rango) => Corte[]>> = { vacios: quitarVacios, lineas: unirLineas };

// ---------- The book ----------
const MAX = 200; // changes on the screen
export function operar(book: Node, op: Operacion, { solo, rango }: Alcance, con: Con, marca?: () => { del: string; ins: string }): { book: Node; n: number; muestras: Muestra[] } {
  const muestras: Muestra[] = [], nuevos = new Map<string, string>(), texto = TEXTO[op], cortar = POR_CORTES[op];
  let total = 0;
  for (const { scene: { id, title, content = "" } } of scenes(book)) {
    if ((solo && id !== solo) || !content) continue;
    if (texto) {
      const [html, n] = editar(content, (b, k) => {
        if (b.codigo) return [];
        const l = texto(b, con).filter((e) => !rango || (antesDe(rango.ini, [k, e.ini]) && antesDe([k, e.fin], rango.fin)));
        for (const e of l) if (muestras.length < MAX) muestras.push({ cap: title, antes: b.texto.slice(Math.max(0, e.ini - 30), e.ini), quita: b.texto.slice(e.ini, e.fin), pone: e.por, despues: b.texto.slice(e.fin, e.fin + 30) });
        return l;
      }, marca);
      if (n) { total += n; nuevos.set(id, html); }
    } else if (cortar && !con.lineal(id)) {
      const l = cortar(content, rango);
      if (!l.length) continue;
      total += l.length;
      for (const c of l) if (muestras.length < MAX) muestras.push({ cap: title, ...c[3] });
      let html = "", i = 0;
      for (const [ini, fin, por] of l) { html += content.slice(i, ini) + por; i = fin; }
      nuevos.set(id, html + content.slice(i));
    }
  }
  const go = (n: Node): Node => (conTexto(n.kind) ? (nuevos.has(n.id) ? { ...n, content: nuevos.get(n.id) } : n) : { ...n, children: n.children.map(go) });
  return { book: total ? go(book) : book, n: total, muestras };
}
