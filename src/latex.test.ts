// Ejecutar: node src/latex.test.ts
import assert from "node:assert/strict";
import { toLatex } from "./latex.ts";
import type { Node } from "./tree.ts";

const de = (html: string, lang?: string) => {
  const t = toLatex({ id: "b", kind: "book", title: "L", children: [{ id: "c", kind: "chapter", title: "Uno", content: html, children: [] }] } as Node, lang);
  // Todo documento: llaves equilibradas y entornos bien anidados (fuera del código literal)
  const s = t.replace(/\\begin\{verbatim\}[\s\S]*?\\end\{verbatim\}/g, "").replace(/\\[\\{}]/g, "");
  let n = 0;
  for (const c of s) { if (c === "{") n++; else if (c === "}") n--; assert.ok(n >= 0, "llave de más: " + html); }
  assert.equal(n, 0, "llaves sin cerrar: " + html);
  const pila: string[] = [];
  for (const [, que, env] of t.matchAll(/\\(begin|end)\{(\w+)\}/g)) if (que === "begin") pila.push(env); else assert.equal(pila.pop(), env, "entorno cruzado: " + html);
  assert.deepEqual(pila, []);
  return t.split("\\chapter{Uno}")[1].replace("\\end{document}", "").trim();
};

assert.equal(de("<p>a <em>b <strong>c</strong></em> d</p>"), "a \\emph{b \\textbf{c}} d");
assert.equal(de("<p><em>a<strong>b</em>c</strong></p>"), "\\emph{a\\textbf{b}}\\textbf{c}", "etiquetas cruzadas");
assert.equal(de("<p>uno<br>[dos]<br></p><p>*x</p>"), "uno\\\\{}\n[dos]\n\n*x", "salto de verso; ninguno al final");
assert.equal(de("<p>50% &amp; $1 #2 a_b {c} ~ ^ \\ -- x</p>"), "50\\% \\& \\$1 \\#2 a\\_b \\{c\\} \\textasciitilde{} \\textasciicircum{} \\textbackslash{} -{}- x");
assert.equal(de('<ul><li><p>[a]</p><ol start="3"><li><p>b</p></li></ol></li></ul>').replace(/\n+/g, "|"), "\\begin{itemize}|\\item{} [a]|\\begin{enumerate}|\\setcounter{enumi}{2}|\\item{} b|\\end{enumerate}|\\end{itemize}");
assert.equal(de("<ul></ul><blockquote><p></p></blockquote><p>x</p>"), "x", "sin entornos vacíos");
de("<ul><li>1".repeat(9) + "</li></ul>".repeat(9)); // más niveles de los que admite LaTeX
assert.equal(de("<blockquote><p>Una.</p><p>Dos.</p></blockquote>").replace(/\n+/g, "|"), "\\begin{quote}|Una.|Dos.|\\end{quote}");
assert.equal(de("<pre><code>if (a &lt; b) {\n\n\n  100%\n}</code></pre>"), "\\begin{verbatim}\nif (a < b) {\n\n\n  100%\n}\n\\end{verbatim}", "código literal con sus líneas en blanco");
assert.equal(de("<h1>Un <em>título</em></h1><p>x</p>"), "\\section*{Un título}\n\nx");
assert.equal(de(`<p>a<span data-pie="${encodeURIComponent("50% de <x>")}"></span></p>`), "a\\footnote{50\\% de <x>}");
const tb = de("<table><tbody><tr><th><p>A</p></th><th><p>B</p></th></tr><tr><td><p>1 &amp; 2</p><p><em>3</em></p></td></tr></tbody></table>");
assert.ok(tb.includes("\\bfseries A & \\bfseries B \\tabularnewline\n\\hline\n1 \\& 2\\newline \\emph{3} &  \\tabularnewline"), tb);
assert.equal(de('<p data-sp="character">irene</p><p data-sp="dialogue">Hola.</p>').replace(/\n+/g, "|"), "\\begin{center}|IRENE|\\end{center}|\\begin{quote}|Hola.|\\end{quote}");
assert.ok(de('<img src="x" alt="Un faro">').includes("[Imagen: Un faro]"));
const doc = (l: string) => toLatex({ id: "b", kind: "book", title: "L", children: [] } as Node, l);
assert.ok(doc("es").includes("[spanish,es-noshorthands") && doc("en-US").includes("[english,") && !doc("ja").includes("{babel}"), "idioma de la obra");
console.log("latex ok");
