// The citations and the bibliography in each format (INV-05). Run: node src/investigacion/exportar.test.ts
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { printHtml, toDocxFiles, toEpubFiles } from "../export.ts";
import { toLatex } from "../latex.ts";
import { ajustesDe } from "../maqueta/ajustes.ts";
import { PT, componer } from "../maqueta/componer.ts";
import { leerFuente, letraDe, type Familia } from "../maqueta/fuentes.ts";
import { type Node } from "../tree.ts";
import { toMarkdown } from "../markdown.ts";
import { validarDocx, validarEpub } from "../validar.ts";
import { resolverCitas } from "./citas.ts";

const cap = (id: string, content: string): Node => ({ id, kind: "chapter", title: id, content, children: [] });
const libro: Node = { id: "l", kind: "book", title: "L", meta: { author: "A" }, children: [cap("Uno", '<p>Dice algo<cite data-f="m" data-p="23"></cite>. Sigue.</p>'), cap("Dos", '<p>Otra vez <cite data-f="m"></cite>.</p>')] };
const fuentes = [{ id: "m", tipo: "libro", autores: [{ apellido: "Marín & Co", nombre: "" }], titulo: "Cartas del faro", editorial: "Muelle", fecha: "2019", url: "https://a.example/una-direccion-muy-larga/que-no-cabe-en-una-linea-del-libro/y-sigue-un-poco-mas?x=1&y=2" }];
const con = (estilo: string, lugar = "obra") => resolverCitas(libro, { fuentes, citas: { estilo, lugar } }, "es");
const todo = (x: Record<string, unknown>) => Object.entries(x).map(([k, v]) => (typeof v === "string" ? `\n[${k}]${v}` : "")).join("");

{ // The author and the date in the text, and the list at the end of the book
  const n = con("apa"), word = toDocxFiles(n), doc = word["word/document.xml"] as string, epub = todo(toEpubFiles(n)), tex = toLatex(n), md = toMarkdown(n);
  assert.ok(doc.includes("(Marín &amp; Co, 2019, p. 23)") && doc.includes('<w:pStyle w:val="Bibliography"/>') && (word["word/styles.xml"] as string).includes('w:left="720" w:hanging="720"') && /<w:i\/>.{0,60}Cartas del faro/.test(doc), "Word: text, italics and hanging indent");
  assert.ok(epub.includes('<p class="ref">Marín &amp; Co. (2019). <em>Cartas del faro</em>') && epub.includes("p.ref"));
  assert.ok(tex.includes("\\chapter*{Referencias}") && tex.includes("\\hangindent=2em") && tex.includes("\\emph{Cartas del faro}"));
  assert.ok(md.includes("## Referencias") && md.includes("*Cartas del faro*") && printHtml(n).includes('<p class="ref">'));
  assert.ok(![doc, epub, tex, md].some((x) => /<cite|data-f/.test(x)), "no mark of the app goes out");
}
{ // A style with notes: footnotes with their italics
  const n = con("chicago-notas"), word = toDocxFiles(n), notas = word["word/footnotes.xml"] as string;
  assert.ok(/<w:i\/>.{0,60}Cartas del faro/.test(notas) && !/[\u0002\u0003]/.test(todo(word) + todo(toEpubFiles(n)) + toLatex(n) + toMarkdown(n) + printHtml(n)));
  assert.ok(toLatex(n).includes("\\footnote{Marín \\& Co, \\emph{Cartas del faro}"));
  assert.ok(toMarkdown(n).includes("^[Marín & Co, *Cartas del faro*"));
}
{ // The PDF: the list has no number of chapter, and each line stays inside the box, also with a long address
  const fuente = (e: string) => leerFuente(...["latin", "latin-ext"].map((x) => new Uint8Array(readFileSync(`node_modules/@fontsource/eb-garamond/files/eb-garamond-${x}-${e}.woff`))));
  const fam: Familia = { r: fuente("400-normal"), i: fuente("400-italic"), b: fuente("700-normal"), bi: fuente("700-italic") }, a = ajustesDe({ ancho: 110, alto: 180 });
  for (const estilo of ["apa", "chicago-notas"]) {
    const m = componer(con(estilo), a, fam, "es"), der = m.w - Math.min(a.int, a.ext) * PT;
    const pagina = m.paginas.map((p) => p.textos.map((x) => x.s).join(" ")).filter((s) => /Referencias|Bibliografía/.test(s) && !s.includes("Índice"))[0];
    assert.ok(pagina && !/cap[ií]tulo/i.test(pagina), pagina);
    for (const p of m.paginas) for (const x of p.textos) assert.ok(x.x + letraDe(fam, x.f).ancho(x.s) * x.size <= der + 0.6, `«${x.s}» goes out of the page`);
    assert.ok(m.paginas.some((p) => p.textos.some((x) => x.f === "i" && x.s.includes("Cartas"))), "the title is in italics");
  }
}
{ // What goes out opens in its reader
  for (const estilo of ["mla", "chicago-notas"]) for (const lugar of ["obra", "capitulo"]) assert.deepEqual([validarEpub(toEpubFiles(con(estilo, lugar))), validarDocx(toDocxFiles(con(estilo, lugar)))], [[], []], estilo);
}
console.log("citas en cada formato: todas las comprobaciones pasan");
