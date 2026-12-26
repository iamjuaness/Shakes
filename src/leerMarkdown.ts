// Reads Markdown as blocks. The emphasis follows CommonMark, so that «***a** b*» is two formats, one in the other. HTML in the file is text,
// except <u> and <br>, which Markdown has no sign for. Test: node src/importar.test.ts
import type { Bloque } from "./importar.ts";
import { hondo } from "./limites.ts";

export const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
export const dec = (s: string) => s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, "&");
export const plano = (html: string) => dec(html.replace(/<br>/g, " ").replace(/<[^>]+>/g, "")).trim();
export const pie = (texto: string) => (texto ? `<span data-pie="${encodeURIComponent(texto)}"></span>` : "");
// cs, rs: the columns and the rows of a cell that covers more than one.
export const tabla = (filas: { cab: boolean; celdas: (string | { html: string; cs: number; rs: number })[] }[]) =>
  `<table><tbody>${filas.map((f) => `<tr>${f.celdas.map((c) => (typeof c === "string" ? { html: c, cs: 1, rs: 1 } : c)).map((c) => `<${f.cab ? "th" : "td"} colspan="${c.cs}" rowspan="${c.rs}">${c.html}</${f.cab ? "th" : "td"}>`).join("")}</tr>`).join("")}</tbody></table>`;

const SIN = /\\([\\`*_{}[\]()#+\-.!|>~^<=])/g, sinBarras = (s: string) => s.replace(SIN, "$1");
const URL = "(?:https?:\\/\\/|mailto:)(?:\\\\.|\\([^\\s()]*\\)|[^\\s()\\\\\"])+";
const PIEZA = new RegExp([
  "\\\\([\\\\`*_{}[\\]()#+\\-.!|>~^<=])", // 1: a sign that is only a sign
  "(`+)(?!`)([\\s\\S]*?[^`])\\2(?!`)", // 2, 3: code
  "\\^\\[((?:\\\\.|\\[[^\\]]*\\]|[^\\]\\\\])+)\\]", // 4: a footnote in the text
  "\\[\\^([^\\]\\s]+)\\]", // 5: a call of a footnote
  "!\\[((?:\\\\.|[^\\]\\\\])*)\\]\\([^)]*\\)", // 6: a picture is not in the file: its description stays
  `\\[((?:\\\\.|\\[[^\\]]*\\]|[^\\]\\\\])+)\\]\\((${URL})(?:\\s+["'(][^)]*)?\\)`, // 7, 8: a link
  "(\\*+|_+|~~)", // 9: emphasis
  "<!--[\\s\\S]*?-->", "<(\\/?)u>", "(<br\\s*\\/?>|\\n)", // 10, 11
].join("|"), "gi");

// A piece of the result. If it is a group of signs, `n` is how many are still signs: what is over is text.
export interface Pieza { html: string; c?: string; n: number; total: number; abre: boolean; cierra: boolean; antes: string; despues: string }
export function inline(texto: string, notas: Map<string, string> = new Map()): string {
  const ps: Pieza[] = [], poner = (html: string) => { ps.push({ html, n: 0, total: 0, abre: false, cierra: false, antes: "", despues: "" }); };
  let i = 0, subrayado = 0;
  for (const m of texto.matchAll(PIEZA)) {
    const en = m.index!, fin = en + m[0].length;
    if (en > i) poner(esc(texto.slice(i, en)));
    i = fin;
    if (m[1]) poner(esc(m[1]));
    else if (m[2]) poner(`<code>${esc(/^ .*[^ ].* $/s.test(m[3]) ? m[3].slice(1, -1) : m[3])}</code>`);
    else if (m[4]) poner(pie(sinFormato(m[4])));
    else if (m[5]) poner(notas.has(m[5]) ? pie(sinFormato(notas.get(m[5])!)) : esc(m[0]));
    else if (m[6] !== undefined) poner(esc(sinBarras(m[6])));
    else if (m[7]) poner(`<a href="${esc(sinBarras(m[8])).replace(/"/g, "&quot;")}">${inline(m[7], notas)}</a>`);
    else if (m[9]) {
      const c = m[9][0], n = m[9].length, a = texto[en - 1] ?? " ", d = texto[fin] ?? " ", palabra = /[\p{L}\p{N}]/u;
      ps.push({ html: "", c, n, total: n, abre: /\S/.test(d) && !(c === "_" && palabra.test(a)), cierra: /\S/.test(a) && !(c === "_" && palabra.test(d)), antes: "", despues: "" });
    } else if (m[11]) poner(m[11] === "\n" ? " " : "<br>");
    else if (m[10] !== undefined) {
      const vale = m[10] ? subrayado > 0 : /<\/u>/i.test(texto.slice(fin));
      if (vale) subrayado += m[10] ? -1 : 1;
      poner(vale ? m[0].toLowerCase() : esc(m[0]));
    }
  }
  poner(esc(texto.slice(i)));
  return enlazar(ps, (c, dos) => (c === "~" ? "s" : dos ? "strong" : "em"));
}
// Puts the tags of the groups of signs that go together. `tag`: the tag of one sign, or of two. Fountain uses it too (src/guion/leerFountain.ts).
export function enlazar(ps: Pieza[], etiqueta: (c: string, dos: boolean) => string): string {
  const fondo = new Map<string, number>(); // below this piece, a group of this type found nothing: a long text does not look there again
  for (let k = 0; k < ps.length; k++) {
    const x = ps[k], clase = `${x.c}${x.total % 3}${x.abre}`;
    while (x.cierra && x.n) {
      const limite = fondo.get(clase) ?? 0;
      let j = k - 1;
      // The rule of three of CommonMark: «*a**b*» is one format, not two.
      while (j >= limite && !(ps[j].c === x.c && ps[j].abre && ps[j].n && !((x.abre || ps[j].cierra) && (x.total + ps[j].total) % 3 === 0 && (x.total % 3 || ps[j].total % 3)))) j--;
      if (j < limite) { fondo.set(clase, k); break; }
      const y = ps[j], dos = x.n > 1 && y.n > 1, tag = etiqueta(x.c!, dos);
      y.n -= dos ? 2 : 1; x.n -= dos ? 2 : 1;
      y.despues = `<${tag}>${y.despues}`;
      x.antes += `</${tag}>`;
      for (let z = j + 1; z < k; z++) ps[z].abre = ps[z].cierra = false;
    }
  }
  return ps.map((x) => x.antes + (x.c ? x.c.repeat(x.n) : x.html) + x.despues).join("");
}
const sinFormato = (s: string) => dec(inline(s).replace(/<br>/g, "\n").replace(/<[^>]+>/g, "")).trim(); // a footnote is only text

const FILA = /^\s*\|.*\|\s*$/, RAYA = /^\s*\|(?:\s*:?-+:?\s*\|)+\s*$/, ITEM = /^(\s*)([-+*]|(\d{1,9})[.)])(?:(\s+)(\S.*)|\s*)$/, REGLA = /^\s{0,3}([-*_])(?:\s*\1){2,}\s*$/, CERCA = /^\s*(`{3,}|~{3,})/;
const celdas = (l: string) => l.trim().slice(1, -1).split(/(?<!\\)\|/).map((c) => c.trim().replace(/\\\|/g, "|"));
const margen = (l: string) => /^\s*/.exec(l)![0].length;
const comoHtml = (b: Bloque) => b.bloque ?? (b.h ? `<h${b.n}>${b.html}</h${b.n}>` : b.t === "* * *" && !b.html ? "<hr>" : `<p>${b.html}</p>`);

// `dentro`: the lines are in an item. There, a list starts right after a paragraph. `nivel`: how many lists and quotes they are in.
function bloques(lineas: string[], notas: Map<string, string>, dentro = false, nivel = 0): Bloque[] {
  hondo(nivel);
  const out: Bloque[] = [], con = (x: string) => inline(x, notas);
  let par: string[] = [];
  const flush = () => {
    if (!par.length) return;
    // Two spaces or a «\» at the end of a line: a line break in the paragraph.
    const html = con(par.map((l, k) => (k === par.length - 1 ? l.trim() : /(?: {2,}|\\)$/.test(l) ? `${l.trim().replace(/\\$/, "")}<br>` : `${l.trim()}\n`)).join(""));
    if (html) out.push({ h: false, t: plano(html), html });
    par = [];
  };
  for (let i = 0; i < lineas.length; i++) {
    const l = lineas[i], h = l.match(/^\s{0,3}(#{1,6})\s+(.*?)(?:\s+#+)?\s*$/), cerca = CERCA.exec(l)?.[1], item = ITEM.exec(l);
    if (cerca) { // a block of code stays as it is
      flush();
      const cod: string[] = [], cierre = new RegExp(`^\\s*${cerca[0]}{${cerca.length},}\\s*$`);
      while (++i < lineas.length && !cierre.test(lineas[i])) cod.push(lineas[i]);
      if (cod.length) out.push({ h: false, t: cod.join("\n"), bloque: `<pre><code>${esc(cod.join("\n"))}</code></pre>` });
    } else if (h) { flush(); if (h[2]) { const html = con(h[2]); out.push({ h: true, t: plano(html), n: h[1].length, html }); } }
    else if (!l.trim()) flush();
    else if (par.length === 1 && /^(=+|-{3,})\s*$/.test(l)) { const html = con(par[0].trim()); par = []; out.push({ h: true, t: plano(html), n: l[0] === "=" ? 1 : 2, html }); }
    else if (REGLA.test(l)) { flush(); out.push({ h: false, t: "* * *" }); }
    else if (/^\s{0,3}>/.test(l)) {
      flush();
      const q: string[] = [];
      for (; i < lineas.length && /^\s{0,3}>/.test(lineas[i]); i++) q.push(lineas[i].replace(/^\s{0,3}>\s?/, ""));
      i--;
      const bs = bloques(q, notas, false, nivel + 1);
      if (bs.length) out.push({ h: false, t: bs.map((b) => b.t).join(" "), bloque: `<blockquote>${bs.map(comoHtml).join("")}</blockquote>` });
    } else if (item && (item[5] || ITEM.test(lineas[i + 1] ?? "")) && item[1].length < 4 && (dentro || !par.length)) {
      flush();
      const signo = item[2].slice(-1), orden = !!item[3], xs: string[][] = [];
      for (let m: RegExpExecArray | null = item; m; ) {
        const base = m[1].length, ancho = base + m[2].length + Math.min(4, m[4]?.length ?? 1), suyas = [m[5] ?? ""];
        for (m = null; i + 1 < lineas.length; i++) {
          const s = lineas[i + 1], vacia = !s.trim();
          if (vacia) {
            const sig = lineas.slice(i + 1).find((x) => x.trim()), otro = sig && ITEM.exec(sig);
            if (!sig || (margen(sig) < base + 2 && !(otro && otro[2].slice(-1) === signo && margen(sig) <= base + 1))) break;
            suyas.push("");
          } else if (margen(s) >= base + 2) suyas.push(s.slice(Math.min(margen(s), ancho)));
          else {
            const otro = REGLA.test(s) ? null : ITEM.exec(s);
            if (otro && otro[2].slice(-1) === signo) { m = otro; i++; }
            break;
          }
        }
        xs.push(suyas);
      }
      const dichos = xs.map((x) => bloques(x, notas, true, nivel + 1)), inicio = orden && Number(item[3]) !== 1 ? ` start="${Number(item[3])}"` : "", tag = orden ? "ol" : "ul";
      out.push({ h: false, t: dichos.flat().map((b) => b.t).join(" "), bloque: `<${tag}${inicio}>${dichos.map((bs) => `<li>${bs.map(comoHtml).join("") || "<p></p>"}</li>`).join("")}</${tag}>` });
    } else if (!par.length && FILA.test(l) && RAYA.test(lineas[i + 1] ?? "")) {
      const filas = [{ cab: true, celdas: celdas(l) }];
      for (i += 2; i < lineas.length && FILA.test(lineas[i]); i++) filas.push({ cab: false, celdas: celdas(lineas[i]) });
      i--;
      if (filas.length > 1 && filas[0].celdas.every((c) => !c)) filas.shift(); // an empty header: the table has none
      out.push({ h: false, t: filas.flatMap((f) => f.celdas).join(" "), bloque: tabla(filas.map((f) => ({ ...f, celdas: f.celdas.map((c) => c.split("<br><br>").map((x) => `<p>${con(x)}</p>`).join("")) }))) });
    } else par.push(l);
  }
  flush();
  return out;
}

export function mdBloques(texto: string): Bloque[] {
  const notas = new Map<string, string>();
  const lineas = texto.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n").split("\n").filter((l) => {
    const n = l.match(/^\[\^([^\]]+)\]:\s*(.+)$/);
    if (n) notas.set(n[1], n[2].trim());
    return !n;
  }).map((l) => l.replace(/^[ \t]+/, (x) => x.replace(/\t/g, "    ")));
  return bloques(lineas, notas);
}
