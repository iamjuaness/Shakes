// Word: what the file has, and what comes back from it (EXP-03, EXP-04, EXP-07 and REV-04). The round trip of each element of the text is in
// scripts/ida-vuelta.mjs. Run: node src/word.test.ts
import assert from "node:assert/strict";
import { strToU8, zipSync } from "fflate";
import { toDocxFiles, zip } from "./export.ts";
import { estructura, leerDocumento } from "./importar.ts";
import { leerWord } from "./leerWord.ts";
import { ajustesDe, preajuste } from "./maqueta/ajustes.ts";
import type { Cambio } from "./registro.ts";
import type { Comentario } from "./revision.ts";
import { obraFinal, type Node } from "./tree.ts";
import { validarDocx } from "./validar.ts";

const cap = (id: string, title: string, content: string): Node => ({ id, kind: "chapter", title, content, children: [] });
const libro = (...caps: Node[]): Node => ({ id: "l", kind: "book", title: "La luz & el mar", meta: { author: "Ana Mar", blurb: "Un faro.", year: "2026" }, children: caps });
type Archivos = Record<string, string | Uint8Array>;
const x = (f: Archivos, n: string) => f[`word/${n}.xml`] as string;
const bien = (f: Archivos) => {
  assert.deepEqual(validarDocx(f), []);
  // Each part has its type and its relation, and each relation has its part.
  const tipos = f["[Content_Types].xml"] as string, rel = f["word/_rels/document.xml.rels"] as string;
  for (const n of Object.keys(f)) if (/^word\/\w+\.xml$/.test(n)) assert.ok(tipos.includes(`PartName="/${n}"`) && (n === "word/document.xml" || rel.includes(`Target="${n.slice(5)}"`)), n);
  for (const [, id] of x(f, "document").matchAll(/r:(?:id|embed)="([^"]+)"/g)) assert.ok(rel.includes(`Id="${id}"`), id);
  return f;
};
const orden = (xml: string, etiquetas: string[]) => { const v = [...xml.matchAll(/<w:(\w+)/g)].map((m) => etiquetas.indexOf(m[1])).filter((i) => i >= 0); assert.deepEqual(v, [...v].sort((a, b) => a - b), xml); };

const nota = `<span data-pie="${encodeURIComponent("Una nota.")}"></span>`, uno = cap("a", "Uno", `<p>Era de noche${nota}.</p><hr><p>Luego.</p>`), dos = cap("b", "Dos", "<p>Fin.</p>");

{ // The properties, and what the import gets from them
  const f = bien(toDocxFiles(libro(uno, dos), "A4", undefined, "es")), core = f["docProps/core.xml"] as string;
  assert.ok(["<dc:title>La luz &amp; el mar</dc:title>", "<dc:creator>Ana Mar</dc:creator>", "<dc:language>es</dc:language>", "<dc:description>Un faro.</dc:description>", "<dc:subject>Libro</dc:subject>"].every((s) => core.includes(s)), core);
  const d = leerDocumento("otro nombre.docx", await zip(f));
  assert.deepEqual([d.titulo, d.autor, d.idioma, d.descripcion, d.capitulo], ["La luz & el mar", "Ana Mar", "es", "Un faro.", 3]);
  assert.ok(!x(f, "document").includes("sectPr") && x(f, "styles").includes("Georgia") && !x(f, "settings").includes("updateFields"), "without a design, a book is as before");
}
{ // A design (EXP-03): paper, margins, font, line, indent, headers and page numbers
  const a = ajustesDe({ ancho: 148, alto: 210, dedicatoria: "Para Eva.", agradecimientos: "Gracias a todos.", separador: "⁂" }), f = bien(toDocxFiles(libro(uno, dos), "A4", a, "es", { diseno: true })), doc = x(f, "document"), est = x(f, "styles");
  assert.ok(doc.includes('<w:pgSz w:w="8391" w:h="11906"/>') && doc.includes('w:left="1077"') && doc.includes('<w:pgNumType w:start="1"/>') && doc.includes('<w:type w:val="oddPage"/>'));
  assert.ok(est.includes('w:ascii="EB Garamond"') && est.includes('<w:sz w:val="23"/>') && est.includes('w:line="290" w:lineRule="exact"') && est.includes('w:firstLine="322"') && est.includes('<w:jc w:val="both"/>'));
  assert.ok(x(f, "settings").includes("<w:mirrorMargins/><w:autoHyphenation/><w:evenAndOddHeaders/><w:updateFields") && x(f, "header1").includes("La luz &amp; el mar") && x(f, "header2").includes("Ana Mar") && x(f, "footer1").includes(" PAGE "));
  assert.ok(doc.includes("⁂") && /<w:pStyle w:val="BodyText"\/><w:ind w:firstLine="0"\/>/.test(doc), "the first paragraph has no indent");
  // The index is a field with the titles, and the file asks to update it (EXP-07)
  assert.ok(/<w:instrText[^>]*> TOC \\o "1-3"/.test(doc) && doc.includes('<w:hyperlink w:anchor="_Toc1">') && doc.includes('w:name="_Toc1"') && est.includes('w:val="toc 3"'));
  // The pages before the text and the end pages are not chapters
  const d = leerDocumento("x.docx", await zip(f));
  assert.deepEqual(estructura(d.bloques, "x", d.capitulo).map((e) => [e.titulo, e.html]), [["Uno", `<p>Era de noche${nota}.</p><hr><p>Luego.</p>`], ["Dos", "<p>Fin.</p>"]]);
  for (const [ppr] of doc.matchAll(/<w:pPr>[\s\S]*?<\/w:pPr>/g)) orden(ppr, ["pStyle", "keepNext", "pageBreakBefore", "numPr", "spacing", "ind", "jc", "outlineLvl", "rPr", "sectPr"]);
  assert.ok(!bien(toDocxFiles(libro(uno, dos), "A4", a, "es"))["word/header1.xml"], "the pages before the text go out without a design too");
  const m = preajuste(ajustesDe(), "manuscrito-a4"), g = bien(toDocxFiles(libro(uno, dos), "A4", m, "es", { diseno: true }));
  assert.ok(x(g, "styles").includes("Courier New") && x(g, "styles").includes('<w:sz w:val="24"/>') && x(g, "styles").includes('w:line="480" w:lineRule="auto"') && /Mar \/ LA LUZ &amp; EL MAR \/ /.test(x(g, "header1")) && !x(g, "settings").includes("evenAndOdd"), "the manuscript of a publisher");
}
{ // The notes at the end of the document, and the header of a table on each page
  const t = cap("t", "T", `<p>a${nota}</p><table><tbody><tr><th><p>Día</p></th></tr><tr><td><p>lunes</p></td></tr></tbody></table>`), f = bien(toDocxFiles(libro(t), "A4", ajustesDe({ notas: "final" }), "es", { diseno: true }));
  assert.ok(x(f, "endnotes").includes("Una nota.") && x(f, "document").includes('<w:endnoteReference w:id="1"/>') && !f["word/footnotes.xml"] && x(f, "document").includes("<w:trPr><w:tblHeader/></w:trPr>"));
  assert.ok(leerDocumento("x.docx", await zip(f)).bloques[1].html === `a${nota}`);
}
{ // Recorded changes and comments (REV-04): the same ones come back
  const fecha = "2026-12-01T10:00:00.000Z", c = (id: string, tipo: Cambio["tipo"], autor = "Ana Mar", antes?: string[]): Cambio => ({ id, tipo, autor, fecha, ...(antes ? { antes } : {}) });
  const cambios = [c("i1", "ins"), c("d1", "del", "Eva"), c("f1", "formato", "Eva", ["italic"]), c("p1", "parrafo"), c("i2", "ins", "Eva"), c("h1", "del", "Eva"), c("t1", "parrafo", "Eva")];
  const comentarios: Comentario[] = [{ id: "k1", cap: "a", cita: "noche cerrada", texto: "¿Seguro?\nMira.", autor: "Eva", fecha }, { id: "k2", cap: "a", cita: "noche cerrada", texto: "Sí.", autor: "Ana Mar", fecha }, { id: "k3", cap: "a", cita: "", texto: "Del capítulo.", autor: "Eva", fecha }, { id: "k4", cap: "a", cita: "x", texto: "Ya hecho.", autor: "Eva", fecha, hecho: true }];
  const html = `<p>Era de <span data-c="k1"><span data-c="k2">noche </span></span><ins data-r="i1"><span data-c="k1"><span data-c="k2">cerrada</span></span></ins><del data-r="d1"> y <strong>fría</strong></del>, <span data-rf="f1"><strong>muy</strong></span>.</p><p data-rp="ins:p1">Otra.</p><p data-rp="ins:i2"><ins data-r="i2">Nueva.</ins></p><hr data-rp="del:h1"><p>Fin.</p><table data-rp="ins:t1"><tbody><tr><td><p>a</p></td></tr></tbody></table><p>b</p>`;
  const f = bien(toDocxFiles(libro(cap("a", "Uno", html)), "A4", undefined, "es", { revisiones: { cambios, comentarios } })), doc = x(f, "document");
  assert.ok(/<w:ins w:id="\d+" w:author="Ana Mar" w:date="2026-12-01T10:00:00Z"><w:r>/.test(doc) && doc.includes("<w:delText") && /<w:rPrChange [^>]*w:author="Eva"[^>]*><w:rPr><w:i\/><\/w:rPr>/.test(doc) && !/>(?:Ya hecho|x)\./.test(x(f, "comments")));
  for (const [r] of doc.matchAll(/<w:rPr>[\s\S]*?<\/w:rPr>/g)) orden(r.replace(/<w:rPrChange[\s\S]*/, ""), ["rStyle", "b", "i", "strike", "sz", "u"]);
  const d = leerDocumento("x.docx", await zip(f)), [e] = estructura(d.bloques, "x", d.capitulo), id = new Map(d.cambios.map((q, i) => [q.id, `n${i}`])), com = new Map(d.comentarios.map((q, i) => [q.id, `k${i}`]));
  const vuelta = e.html.replace(/data-r[fp]?="([^"]*)"/g, (m) => m.replace(/[0-9a-f]{8}/g, (q) => id.get(q)!)).replace(/data-c="([^"]*)"/g, (_, q) => `data-c="${com.get(q)}"`);
  assert.equal(vuelta, '<p>Era de <span data-c="k2"><span data-c="k1">noche </span></span><span data-c="k2"><span data-c="k1"><ins data-r="n0">cerrada</ins></span></span><del data-r="n1"> y </del><del data-r="n1"><strong>fría</strong></del>, <span data-rf="n2"><strong>muy</strong></span>.</p><p data-rp="ins:n3">Otra.</p><p data-rp="ins:n4"><ins data-r="n4">Nueva.</ins></p><hr data-rp="del:n5"><p>Fin.</p><table data-rp="ins:n6"><tbody><tr><td colspan="1" rowspan="1"><p>a</p></td></tr></tbody></table><p>b</p>');
  assert.deepEqual(d.cambios.map(({ id: _, ...q }) => q), cambios.map(({ id: _, ...q }) => q), "the same type, author, date and format");
  assert.deepEqual(d.comentarios.map((q) => [q.cita, q.texto, q.autor, q.fecha, q.capitulo]), [["", "Del capítulo.", "Eva", fecha, "Uno"], ["noche cerrada", "¿Seguro?\nMira.", "Eva", fecha, "Uno"], ["noche cerrada", "Sí.", "Ana Mar", fecha, "Uno"]]);
  assert.deepEqual(e.coms, [d.comentarios[0].id]);
  // Without a name, Word says «Shakes», and the change comes back without a name
  const anonimo = { ...libro(cap("a", "Uno", html)), meta: {} }, sinNombre = bien(toDocxFiles(anonimo, "A4", undefined, "es", { revisiones: { cambios: [c("i1", "ins", "")], comentarios: [{ ...comentarios[0], autor: "" }] } }));
  const vuelve = leerDocumento("x.docx", await zip(sinNombre));
  assert.ok(x(sinNombre, "document").includes('w:author="Shakes"') && x(sinNombre, "comments").includes('w:author="Shakes"'));
  assert.ok(vuelve.cambios.length && vuelve.comentarios.length && [...vuelve.cambios, ...vuelve.comentarios].every((q) => q.autor === ""));
  const final = toDocxFiles(obraFinal(libro(cap("a", "Uno", html))));
  assert.ok(!/<w:(?:ins|del|rPrChange|comment\w*)[ >]/.test(x(final, "document")) && x(final, "document").includes("cerrada") && !x(final, "document").includes("fría"), "without `revisiones`, the final text");
}
{ // A file from Word: revisions, a movement (F44), links and lists that Shakes does not write
  const r = (t: string, pr = "") => `<w:r>${pr ? `<w:rPr>${pr}</w:rPr>` : ""}<w:t xml:space="preserve">${t}</w:t></w:r>`, quien = 'w:id="1" w:author="Eva" w:date="2026-12-01T10:00:00Z"', p = (s: string, pr = "") => `<w:p>${pr ? `<w:pPr>${pr}</w:pPr>` : ""}${s}</w:p>`;
  const sin = (h?: string) => h?.replace(/[0-9a-f]{8}/g, "·");
  const mueve = leerWord(p(r("Uno.")) + p(`<w:moveFrom ${quien}>${r("Se mueve.")}</w:moveFrom>`, `<w:rPr><w:moveFrom ${quien}/></w:rPr>`) + p(r("Dos.")) + p(`<w:moveTo ${quien}>${r("Se mueve.")}</w:moveTo>`, `<w:rPr><w:moveTo ${quien}/></w:rPr>`) + p(r("Tres.")));
  assert.deepEqual(mueve.bloques.map((b) => sin(b.bloque ?? b.html)), ["Uno.", '<del data-r="·">Se mueve.</del>', '<p data-rp="del:·">Dos.</p>', '<ins data-r="·">Se mueve.</ins>', '<p data-rp="ins:·">Tres.</p>']);
  assert.deepEqual(mueve.cambios.map((c) => c.tipo), ["del", "ins"], "F44: the paragraph is not two times in the final text");
  const h = leerWord(p(`<w:del ${quien}>${r("Viejo").replace(/w:t\b/g, "w:delText")}</w:del><w:ins ${quien}>${r("Nuevo")}</w:ins>`, '<w:pStyle w:val="Heading1"/>'));
  assert.deepEqual(h.bloques, [{ h: true, n: 1, t: "Nuevo", original: "Viejo" }], "a title has no marks: the file says its two texts");
  assert.equal(leerWord(p(r("negrita", `<w:rPrChange ${quien}><w:rPr><w:b/></w:rPr></w:rPrChange>`))).bloques[0].html?.includes("<strong>"), false, "the old format is not the format");
  // D8: the old format had nothing. Word writes it as an empty element, and more changes can follow.
  for (const viejo of ["<w:rPr/>", "<w:rPr></w:rPr>"]) assert.equal(leerWord(p(r("negrita", `<w:b/><w:rPrChange ${quien}>${viejo}</w:rPrChange>`) + r("cursiva", `<w:i/><w:rPrChange ${quien}><w:rPr/></w:rPrChange>`))).bloques[0].html?.replace(/<\/?span[^>]*>/g, ""), "<strong>negrita</strong><em>cursiva</em>");
  const enlace = p('<w:r><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:instrText> HYPERLINK "https://faro.example/" </w:instrText></w:r><w:r><w:fldChar w:fldCharType="separate"/></w:r>' + r("faro", '<w:u w:val="single"/>') + '<w:r><w:fldChar w:fldCharType="end"/></w:r>' + r("."));
  assert.equal(leerWord(enlace).bloques[0].html, '<a href="https://faro.example/">faro</a>.');
  assert.equal(leerWord(p(`<w:hyperlink r:id="r1">${r("malo")}</w:hyperlink>`), { relaciones: '<Relationship Id="r1" Target="javascript:alert(1)"/>' }).bloques[0].html, "malo");
  const numeracion = '<w:abstractNum w:abstractNumId="7"><w:lvl w:ilvl="0"><w:start w:val="1"/><w:numFmt w:val="decimal"/></w:lvl><w:lvl w:ilvl="1"><w:numFmt w:val="bullet"/></w:lvl></w:abstractNum><w:num w:numId="3"><w:abstractNumId w:val="7"/></w:num>', li = (t: string, l = 0) => p(r(t), `<w:numPr><w:ilvl w:val="${l}"/><w:numId w:val="3"/></w:numPr>`);
  assert.equal(leerWord(li("a") + li("b", 1) + li("c") + p(r("x")) + li("d"), { numeracion }).bloques.map((b) => b.bloque ?? b.html).join("|"), '<ol><li><p>a</p><ul><li><p>b</p></li></ul></li><li><p>c</p></li></ol>|x|<ol start="3"><li><p>d</p></li></ol>', "the count goes on after a paragraph");
  assert.equal(leerWord(p(r("a"), '<w:pStyle w:val="B2"/>'), { estilos: '<w:style w:styleId="B2"><w:name w:val="List Bullet 2"/><w:pPr><w:numPr><w:numId w:val="5"/></w:numPr></w:pPr></w:style>' }).bloques[0].bloque, "<ul><li><p>a</p></li></ul>");
  assert.deepEqual(leerWord(p(r("Índice"), '<w:pStyle w:val="I"/>') + p(r("Uno 3"), '<w:pStyle w:val="T"/>') + p(r("Texto.")), { estilos: '<w:style w:styleId="I"><w:name w:val="TOC Heading"/></w:style><w:style w:styleId="T"><w:name w:val="toc 1"/></w:style>' }).bloques.map((b) => b.t), ["Texto."]);
  const rara = leerDocumento("x.docx", zipSync({ "word/document.xml": strToU8(`<w:tbl><w:tr><w:tc>${p(r("a"))}</w:tc></w:tr><w:tr><w:trPr><w:del ${quien}/></w:trPr><w:tc>${p(r("b"))}</w:tc></w:tr></w:tbl>`) }));
  assert.ok(!rara.bloques[0].bloque!.includes(">b<") && rara.avisos.some((a) => a.que === "filas" && a.n === 1), "one row of a table: the final text, and a warning");
}
console.log("word ok");
