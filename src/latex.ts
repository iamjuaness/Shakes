// Puro: LaTeX a partir del libro, la saga o el universo. El documento compila con XeLaTeX, LuaLaTeX y pdfLaTeX.
// Conserva cursivas, negritas, listas (anidadas y numeradas), citas, código, tablas, notas al pie y elementos de guion.
// Las imágenes no caben en un .tex: queda su descripción. Test: node src/latex.test.ts
import { esBibliografia } from "./investigacion/citas.ts";
import { conTexto, level, lineaMeta, textoNota, trozosNota } from "./tree.ts";
import type { Node } from "./tree.ts";
import { atributo, sinUnir } from "./leerHtml.ts";

const ESPECIAL: Record<string, string> = { "\\": "\\textbackslash{}", "~": "\\textasciitilde{}", "^": "\\textasciicircum{}" };
const limpio = (s: string) => s.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]|[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]/g, "");
// «--», «''», «,,», «``», «<<», «>>», «?`» y «!`» son ligaduras de TeX: se separan para que salga lo que se escribió.
const tex = (s: string) => limpio(s).replace(/[\\&%$#_{}~^]/g, (c) => ESPECIAL[c] ?? "\\" + c).replace(/--+|''+|,,+|``+|<<+|>>+|[?!]`/g, (m) => [...m].join("{}")).replace(/\u00a0/g, "~");
const dec = (s: string) => s.replace(/&nbsp;/g, "\u00a0").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&");
const SEC = ["part", "part", "chapter", "section", "subsection", "subsubsection"]; // índice = nivel relativo a la raíz

const MARCA: Record<string, string> = { strong: "\\textbf{", b: "\\textbf{", em: "\\emph{", i: "\\emph{", code: "\\texttt{" };
// Elemento de guion -> lo que va antes y después del párrafo.
const GUION: Record<string, [string, string]> = {
  heading: ["\\noindent\\textbf{", "}"], character: ["\\begin{center}\n", "\n\\end{center}"], paren: ["\\begin{center}\n\\emph{", "}\n\\end{center}"],
  dialogue: ["\\begin{quote}\n", "\n\\end{quote}"], transition: ["\\begin{flushright}\n", "\n\\end{flushright}"],
};
const MAYUS = new Set(["heading", "character", "transition"]);

// `nivel`: nivel del capítulo en SEC; los encabezados de dentro bajan desde ahí. `celda`: dentro de una tabla no hay párrafos ni entornos.
function cuerpo(html: string, nivel: number, celda = false): string {
  let out = "", mayus = false, titulo = false, cierre = "";
  const marcas: string[] = [], listas: { tipo: string; n: number; abierta: boolean }[] = []; // LaTeX admite 4 niveles de lista de cada tipo
  const cerrarMarcas = () => { out += "}".repeat(marcas.length); marcas.length = 0; };
  const salto = () => { out = out.replace(/(?:\\\\\{\}\s*)+$/, ""); }; // un salto al final del párrafo no vale en LaTeX
  // Tablas y código salen enteros; el resto, etiqueta a etiqueta.
  for (const tok of html.split(/(<table\b[^>]*>[\s\S]*?<\/table>|<pre\b[^>]*>[\s\S]*?<\/pre>|<[^>]+>)/i)) {
    if (!tok) continue;
    const m = tok.match(/^<(\/?)(\w+)/);
    if (!m) { const s = dec(tok); out += titulo ? tex(s.replace(/\s+/g, " ")) : tex(mayus ? s.toUpperCase() : s); continue; }
    const cierra = !!m[1], tag = m[2].toLowerCase();
    if (tag === "table") { out += tabla(tok, nivel); continue; }
    if (tag === "pre") {
      const codigo = limpio(dec(tok.replace(/<br\s*\/?>/gi, "\n").replace(/<[^>]+>/g, ""))).replace(/\n$/, "");
      out += celda ? `\\texttt{${tex(codigo).replace(/\n/g, "}\\newline \\texttt{")}}` : `\n\n\\begin{verbatim}\n${codigo.replace(/\\end\{verbatim\}/g, "\\end {verbatim}")}\n\\end{verbatim}\n\n`;
      continue;
    }
    if (MARCA[tag]) {
      if (titulo) continue; // el título ya lleva su propio estilo
      if (!cierra) { marcas.push(tag); out += MARCA[tag]; }
      else if (marcas.includes(tag)) { // etiquetas cruzadas: se cierra hasta la suya y se reabren las demás
        const reabrir = marcas.splice(marcas.lastIndexOf(tag)).slice(1);
        out += "}".repeat(reabrir.length + 1) + reabrir.map((x) => MARCA[x]).join("");
        marcas.push(...reabrir);
      }
    } else if (tag === "br") out += celda ? "\\newline " : titulo ? " " : "\\\\{}\n";
    else if (tag === "span") { const n = tok.match(/data-pie="([^"]*)"/)?.[1]; if (n) out += `\\footnote{${trozosNota(textoNota(dec(n)).replace(/\s+/g, " ")).map((x) => (x.i ? `\\emph{${tex(x.t)}}` : tex(x.t))).join("")}}`; }
    else if (tag === "img") out += `${celda ? "" : "\n\n\\begin{center}\n"}[Imagen: ${tex(dec(tok.match(/alt="([^"]*)"/)?.[1] || "sin descripción"))}]${tok.includes("data-leyenda=") ? `${celda ? " " : "\\\\\n"}\\emph{${tex(atributo(tok, "data-leyenda"))}}` : ""}${celda ? "" : "\n\\end{center}\n\n"}`;
    else if (tag === "hr" && tok.includes("data-salto")) out += "\n\n\\newpage\n\n";
    else if (tag === "hr") out += "\n\n\\begin{center}* * *\\end{center}\n\n";
    else if (tag === "p") {
      cerrarMarcas();
      if (celda) { if (cierra) out += "\\newline "; continue; }
      if (cierra) { salto(); out += cierre + "\n\n"; cierre = ""; mayus = false; continue; }
      const sp = tok.match(/data-sp="([a-z]+)"/)?.[1] ?? "", g = GUION[sp];
      if (g) { out += g[0]; cierre = g[1]; mayus = MAYUS.has(sp); }
      if (tok.includes("data-ref")) out += "\\noindent\\hangindent=2em\\hangafter=1 ";
    } else if (celda) continue;
    else if (/^h\d$/.test(tag)) {
      cerrarMarcas();
      titulo = !cierra;
      out += cierra ? "}\n\n" : `\n\n\\${SEC[Math.min(5, nivel + (tag === "h1" ? 1 : 2))]}*{`;
    } else if (tag === "blockquote") { cerrarMarcas(); out += cierra ? "\n\\end{quote}\n\n" : "\n\n\\begin{quote}\n"; }
    else if (tag === "ul" || tag === "ol") {
      cerrarMarcas();
      const env = tag === "ul" ? "itemize" : "enumerate";
      if (cierra) { const l = listas.pop(); if (l?.abierta) out += `\n\\end{${l.tipo}}\n\n`; continue; }
      const n = listas.filter((l) => l.tipo === env).length;
      const abierta = n < 4 && listas.length < 6;
      listas.push({ tipo: env, n: 0, abierta });
      if (!abierta) continue;
      const inicio = Number(tok.match(/start="(\d+)"/)?.[1]) || 1;
      out += `\n\\begin{${env}}\n${env === "enumerate" && inicio !== 1 ? `\\setcounter{enum${["i", "ii", "iii", "iv"][n]}}{${inicio - 1}}\n` : ""}`;
    } else if (tag === "li") { cerrarMarcas(); out += cierra ? "\n" : "\\item{} "; }
  }
  cerrarMarcas();
  return out
    .replace(/\\begin\{(itemize|enumerate|quote|center|flushright)\}\s*(?:\\emph\{\}\s*)?\\end\{\1\}/g, "") // entornos vacíos: LaTeX los rechaza
    .replace(/(?:\\newline )+$/, "").replace(/\\(?:textbf|emph|texttt)\{\}/g, "");
}

// `longtable` admite notas al pie y pasa de página. Columnas iguales, como en el PDF.
function tabla(html: string, nivel: number): string {
  const une = (attrs: string, k: string) => Math.max(1, Math.min(100, Math.floor(Number(atributo(attrs, k))) || 1));
  const filas = sinUnir([...html.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)].map((f) => [...f[1].matchAll(/<(t[dh])\b([^>]*)>([\s\S]*?)<\/\1>/gi)]).filter((f) => f.length).map((f) => ({
    cab: false, celdas: f.map((c) => (/th/i.test(c[1]) ? "\\bfseries " : "") + cuerpo(c[3], nivel, true).trim()), une: f.map((c): [number, number] => [une(c[2], "colspan"), une(c[2], "rowspan")]),
  })));
  if (!filas.length) return "";
  const n = filas[0].length;
  const linea = (f: (string | undefined)[]) => f.map((x) => x ?? "").join(" & ") + " \\tabularnewline";
  return `\n\n\\begin{longtable}{*{${n}}{p{\\dimexpr(\\linewidth-2\\tabcolsep*${n})/${n}\\relax}}}\n\\hline\n${filas.map((f, i) => linea(f) + (i === 0 && filas.length > 1 && f[0]?.startsWith("\\bfseries") ? "\n\\hline" : "")).join("\n")}\n\\hline\n\\end{longtable}\n\n`;
}

const BABEL: Record<string, string> = { es: "spanish", en: "english", fr: "french", de: "ngerman", it: "italian", pt: "portuguese", ca: "catalan", gl: "galician", eu: "basque", nl: "dutch", da: "danish", sv: "swedish", nb: "norsk", no: "norsk", pl: "polish", cs: "czech", ro: "romanian" };

export function toLatex(root: Node, lang = "es"): string {
  const rel = (n: Node) => Math.min(Math.max(level[n.kind] - level[root.kind], 1), 5);
  const walk = (n: Node): string[] =>
    conTexto(n.kind) ? [`\\${SEC[rel(n)]}${n.kind === "scene" || esBibliografia(n) ? "*" : ""}{${tex(n.title)}}`, cuerpo(n.content ?? "", rel(n))]
      : [`\\${SEC[rel(n)]}{${tex(n.title)}}`, ...(n.meta && (lineaMeta(n.meta) || n.meta.blurb) ? [`\\begin{quote}\n${[lineaMeta(n.meta) && `\\emph{${tex(lineaMeta(n.meta))}}`, n.meta.blurb && tex(n.meta.blurb)].filter(Boolean).join("\n\n")}\n\\end{quote}`] : []), ...n.children.flatMap(walk)];
  const m = root.meta ?? {}, idioma = BABEL[lang.toLowerCase().split("-")[0]];
  return [
    "\\documentclass[12pt]{book}",
    // pdfLaTeX necesita codificaciones; XeLaTeX y LuaLaTeX leen Unicode (cirílico, griego…) directamente.
    "\\usepackage{iftex}\n\\ifPDFTeX\n  \\usepackage[utf8]{inputenc}\n  \\usepackage[T1]{fontenc}\n  \\usepackage{lmodern}\n\\else\n  \\usepackage{fontspec}\n\\fi",
    // Sin abreviaturas: en español «"» es un carácter activo y se comería la letra siguiente.
    ...(idioma ? [`\\usepackage[${idioma === "spanish" ? "spanish,es-noshorthands,es-tabla" : `${idioma},shorthands=off`}]{babel}`] : []),
    "\\usepackage{longtable}",
    `\\title{${tex(root.title)}}`, `\\author{${tex(m.author ?? "")}}`, `\\date{${tex(m.year ?? "")}}`,
    "\\begin{document}", "\\maketitle",
    ...(m.blurb ? [`\\begin{quote}\n${tex(m.blurb)}\n\\end{quote}`] : []),
    ...root.children.flatMap(walk), "\\end{document}", "",
  ].join("\n\n").replace(/(\\begin\{verbatim\}[\s\S]*?\\end\{verbatim\})|\n{3,}/g, (_, v) => v ?? "\n\n");
}
