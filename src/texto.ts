// Única fuente del texto plano de un capítulo (EDI-02). Una etiqueta en línea no deja nada: `in<em>crei</em>ble` es una palabra.
// El fin de un bloque o de una celda, <br> y <hr> dejan un salto de línea. Test: node src/texto.test.ts
const SALTO = /<(?:\/(?:p|h\d|li|pre|td|th|div)|[bh]r)\b[^>]*>/gi;
const ENTIDAD = /&(?:amp|lt|gt|quot|apos|nbsp|#\d{1,7}|#x[\da-f]{1,6});/gi;
// What a recorded revision deleted (REV-01): it is still in the HTML, but it is not part of the text.
export const BORRADO = /<del\b[^>]* data-r=[^>]*>[\s\S]*?<\/del>|<table\b[^>]* data-rp="[^"]*\bdel:[^>]*>[\s\S]*?<\/table>|<(?:hr|img)\b[^>]* data-rp="[^"]*\bdel:[^>]*>/gi;
const PIEZA = new RegExp(`(?:${BORRADO.source})|(${SALTO.source})|<[^>]*>|${ENTIDAD.source}`, "gi");
// The rest of the HTML after the end of a block, when the revision joins that block with the next paragraph.
const UNIDO = /(?:<\/(?!t[dhr]\b|table)\w+>|<(?!hr|img|br|p\b|h\d)\w+[^>]*>|< *>)*<(?:p|h[1-6])\b[^>]* data-rp="[^"]*\bdel:/iy;
// A paragraph that the revision deleted with all its text leaves nothing, and neither does a list that had only it. In their place there is a
// tag without a name and with the same length: the positions do not change.
const VACIO = /<(p|h[1-6])\b[^>]* data-rp="[^"]*\bdel:[^>]*>(?:<del\b[^>]* data-r=[^>]*>(?:(?!<\/del>)[\s\S])*<\/del>|<(?:span|ins)\b(?![^>]* data-pie=)[^>]*>|<\/(?:span|ins)>)*<\/\1>/gi;
const hueco = (s: string) => `<${" ".repeat(s.length - 2)}>`;
function sinVacios(html: string): string {
  let s = html.replace(VACIO, hueco);
  for (let antes = html; antes !== s; ) { antes = s; s = s.replace(/<(li|ul|ol|blockquote)\b[^>]*>(?:< *>)+<\/\1>/gi, hueco); }
  return s;
}
const ENT: Record<string, string> = { "&amp;": "&", "&lt;": "<", "&gt;": ">", "&quot;": '"', "&apos;": "'", "&nbsp;": "\u00a0" };

function entidad(e: string): string {
  if (e[1] !== "#") return ENT[e.toLowerCase()];
  const n = /x/i.test(e[2]) ? parseInt(e.slice(3), 16) : parseInt(e.slice(2), 10);
  return n <= 0x10ffff ? String.fromCodePoint(n) : e; // fuera de Unicode: se deja escrito, sin lanzar un error
}

// Tres pasadas simples y no una con PIEZA: el conteo corre en cada tecla y así tarda menos.
export function textoDe(html = ""): string {
  if (html.includes(" data-r")) html = htmlFinal(html);
  const s = html.replace(SALTO, "\n").replace(/<[^>]*>/g, "");
  return s.includes("&") ? s.replace(ENTIDAD, entidad) : s;
}

// The letters with an accent in one character, so that the search and the count see one letter (EDI-12). Not in the signs of the HTML and of a JSON.
export function nfc(s: string): string {
  const x = s.normalize("NFC");
  return x === s ? s : s.replace(/[^<>"&;\\]+/g, (p) => p.normalize("NFC"));
}

// Una palabra tiene al menos una letra o un número: una raya suelta no cuenta.
// Las clases \p{} son lentas: un texto con solo letras latinas usa la expresión rápida, que da el mismo número.
const LATINA = /[0-9A-Za-zª²³µ¹º¼-¾À-ÖØ-öø-\u024f]\S*/g, CUALQUIERA = /[\p{L}\p{N}]\S*/gu, NO_LATINA = /[^\0-\u024f\u2000-\u206f]/;
export const contar = (texto: string): number => texto.match(NO_LATINA.test(texto) ? CUALQUIERA : LATINA)?.length ?? 0;

// El mismo texto que `textoDe`, con la posición en el HTML de cada carácter (`origen[i]`).
export function mapaDe(html = ""): { texto: string; origen: number[] } {
  const origen: number[] = [];
  const revisado = html.includes(" data-rp=");
  if (revisado) html = sinVacios(html);
  const unido = (en: number) => { UNIDO.lastIndex = en; return UNIDO.test(html); };
  let texto = "", i = 0;
  const literal = (fin: number) => { texto += html.slice(i, fin); while (i < fin) origen.push(i++); };
  for (const m of html.matchAll(PIEZA)) {
    literal(m.index!);
    const v = m[1] ? (revisado && unido(i + m[0].length) ? "" : "\n") : m[0][0] === "<" ? "" : entidad(m[0]);
    texto += v;
    for (let k = 0; k < v.length; k++) origen.push(i);
    i += m[0].length;
  }
  literal(html.length);
  return { texto, origen };
}

// ---------- Marks that are not text (format 3) ----------
// Takes the `span` and `ins` tags that `si` chooses out of the HTML. What is inside them stays.
export function desenvolver(html: string, si: (tag: string) => boolean): string {
  const pila: boolean[] = [];
  return html.replace(/<(\/?)(?:span|ins)\b[^>]*>/gi, (tag, cierra: string) => {
    const fuera = cierra ? !!pila.pop() : si(tag);
    if (!cierra) pila.push(fuera);
    return fuera ? "" : tag;
  });
}

// The HTML that the reader gets: the revision accepted (REV-01), and no marks of comments, of the index, of the metre or of scenes.
// It is for export, comparison and count. Do not put the result back in the project: the marks would be lost. For a copy that goes to the project,
// `copia` keeps the scenes and the index.
export function htmlFinal(html = "", copia = false): string {
  if (!/ data-(?:r[fp]?|c|idx|hiato|escena)="/.test(html)) return html;
  if (html.includes(' data-rp="')) html = sinVacios(html).replace(/< *>/g, "");
  let s = desenvolver(html.replace(BORRADO, ""), (tag) => (copia ? / data-(?:rf?|c)="/ : / data-(?:rf?|c|idx|hiato)="/).test(tag));
  if (!copia) s = s.replace(/(<hr\b[^>]*?) data-escena="[^"]*"/gi, "$1");
  if (!s.includes(' data-rp="')) return s;
  const union = /((?:<\/(?!t[dhr]\b|table)\w+>)+)((?:<(?!hr|img|br)\w+[^>]*>)*?<(p|h[1-6])\b[^>]* data-rp="[^"]*\bdel:[^>]*>)/i;
  for (let m; (m = union.exec(s)); ) {
    const cierran = m[1].match(/\w+/g)!, resto = s.slice(m.index + m[0].length);
    // The same number of blocks closes and opens: the paragraphs become one, and it keeps the type of the first one.
    // If not, they are in different containers, and they stay apart.
    s = s.slice(0, m.index) + (cierran.length === m[2].match(/</g)!.length ? resto.replace(new RegExp(`</${m[3]}>`, "i"), `</${cierran[0]}>`) : m[0].replace(/ data-rp="[^"]*"/, "") + resto);
  }
  return s.replace(/<(p|h[1-6])\b[^>]* data-rp="[^"]*\bdel:[^>]*><\/\1>/gi, "").replace(/ data-rp="[^"]*"/g, "");
}
