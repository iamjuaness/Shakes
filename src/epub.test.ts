// The EPUB for a shop and for a screen reader, and the same parts in Word and HTML (MAQ-01, MAQ-05, MAQ-09, MAQ-10). Run: node src/epub.test.ts
// With EPUB_SALIDA=folder it writes the files of the example projects, to check them with EPUBCheck (QA-05).
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { leerProyecto } from "./core/format/archivo.ts";
import { printHtml, toDocxFiles, toEpubFiles, zip } from "./export.ts";
import { leerDocumento } from "./importar.ts";
import { ajustesDe, type Ajustes } from "./maqueta/ajustes.ts";
import type { Node } from "./tree.ts";
import { validarDocx, validarEpub } from "./validar.ts";

const JPG = "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=";
const cap = (id: string, title: string, content: string, mas: Partial<Node> = {}): Node => ({ id, kind: "chapter", title, content, children: [], ...mas });
const pie = (s: string) => `<span data-pie="${encodeURIComponent(s)}"></span>`, idx = (e: string, s: string) => `<span data-idx="${e}">${s}</span>`;
const tabla = '<table><tbody><tr><th colspan="2"><p>Años</p></th><th><p>Hecho</p></th></tr><tr><td rowspan="2"><p>1901</p></td><td><p>Enero</p></td><td><p>Luz</p></td></tr><tr><td><p>Mayo</p></td><td><p>Niebla</p></td></tr></tbody></table>';
const libro: Node = { id: "2f1c1f0e-0a53-4a77-9f4e-0d5b7ad6d0a1", kind: "book", title: "El faro & la isla", meta: { author: "Ana Pérez", year: "2026", blurb: "Una isla <sola>.", isbn: "978-84-376-0494-7", editorial: "Norte", materias: "mar, faros", coleccion: "Islas", numero: "2", derechos: "© 2026 Ana Pérez", colaboradores: "Luis Gil, traducción\nEva Sol, ilustraciones\nAna Ros", cover: JPG, cw: 6, ch: 9 }, children: [
  cap("pr", "Prólogo", `<p>Antes de todo${pie("Nota del prólogo.")}.</p>`),
  { id: "p1", kind: "part", title: "Primera parte", children: [
    cap("a", "Uno", `<p>El ${idx("faro", "faro")} y el ${idx("faro", "faro")}${pie("Una nota.")}. <span lang="fr">Bonjour <em>à tous</em></span>.</p><hr data-escena="e2"><p>Otra.</p><img src="${JPG}" alt="Mapa" data-w="60" data-h="40" data-leyenda="El faro &amp; 1901" data-tam="ancho"><hr data-salto=""><p>Página nueva.</p>${tabla}`, { escenas: { a: { titulo: "La llegada" }, e2: { titulo: "La noche" } } }),
    cap("b", "", `<p>${idx("faro!historia", "Se hizo")} en 1901. ${idx("Isla", "La isla")}${pie("Otra nota.")}.</p>`),
  ] },
  cap("ap", "Apéndice A", "<p>Fin.</p>"),
] };
const a = (x: Partial<Ajustes> = {}) => ajustesDe({ glosario: true, glosa: [["quinqué", "Una lámpara."], ["babor", "El lado izquierdo."]], agradecimientos: "A todos.", dedicatoria: "A Eva", ...x });
const archivos = (x: Partial<Ajustes> = {}, lang = "es") => { const f = toEpubFiles(libro, lang, a(x)); assert.deepEqual(validarEpub(f), []); return Object.fromEntries(Object.entries(f).map(([k, v]) => [k.replace("OEBPS/", ""), typeof v === "string" ? v : ""])); };
const donde = (f: Record<string, string>, s: string) => Object.keys(f).filter((k) => f[k].includes(s));

{ // the index: a chapter is inside its part, and a chapter without a title has a name
  let nav = archivos()["nav.xhtml"];
  assert.match(nav, /<li><a href="s\d\.xhtml">Primera parte<\/a><ol><li><a href="s\d\.xhtml">Uno<\/a><\/li><li><a href="s\d\.xhtml">Capítulo 3<\/a><\/li><\/ol><\/li><li><a href="s\d\.xhtml">Apéndice A/);
  assert.ok(!nav.includes("La noche"), "the title of a scene is private, unless the user says it");
  for (const x of ["cover", "titlepage", "bodymatter", "glossary", "index"]) assert.ok(nav.includes(`<li><a epub:type="${x}"`), x);
  const f = archivos({ escenas: true }), [, archivo] = /<li><a href="(s\d\.xhtml)">Uno<\/a><ol><li><a href="s\d\.xhtml#e0">La llegada<\/a><\/li><li><a href="s\d\.xhtml#e1">La noche/.exec((nav = f["nav.xhtml"]))!;
  assert.ok(f[archivo].includes('<p id="e1" style="text-align:center'));
}
{ // what each part is
  const f = archivos(), tipo = (s: string) => /<body[^>]*><section epub:type="([\w-]+)"(?: role="([\w-]+)")?/.exec(f[donde(f, s)[0]])!.slice(1);
  assert.deepEqual([tipo("Antes de todo"), tipo("Bonjour"), tipo(">Primera parte</h2>"), tipo("A Eva"), tipo(">Apéndice A"), tipo("ISBN: 978").slice(0, 1), tipo("Una lámpara")].map((x) => x.join()), ["prologue,doc-prologue", "chapter,doc-chapter", "part,doc-part", "dedication,doc-dedication", "appendix,doc-appendix", "copyright-page", "glossary,doc-glossary"]);
  assert.match(f[donde(f, "Una lámpara")[0]], /<dt>babor<\/dt><dd>El lado izquierdo\.<\/dd><dt>quinqué<\/dt>/);
  assert.ok(f["cover.xhtml"].includes('role="doc-cover"') && f["cover.xhtml"].includes('alt="Cubierta: El faro &amp; la isla"') && archivos({}, "en")["cover.xhtml"].includes('alt="Cover: El faro'));
  const uno = f[donde(f, "Bonjour")[0]];
  assert.ok(uno.includes('<span lang="fr" xml:lang="fr">Bonjour </span><span lang="fr" xml:lang="fr"><em>à tous</em></span>'));
  assert.match(uno, /<figure class="imagen"><img src="img1\.jpg" alt="Mapa" style="width:100%"\/><figcaption>El faro &amp; 1901<\/figcaption><\/figure><hr class="salto"\/>/);
  assert.ok(uno.includes('<th colspan="2">Años</th>') && uno.includes('<td rowspan="2">1901</td>'));
}
{ // the package
  const opf = archivos({ editorial: "" })["content.opf"];
  for (const x of ['<dc:identifier id="id">urn:uuid:2f1c1f0e-', "urn:isbn:9788437604947", "<dc:publisher>Norte</dc:publisher>", "<dc:subject>mar</dc:subject><dc:subject>faros</dc:subject>", "<dc:rights>© 2026 Ana Pérez</dc:rights>", '<dc:contributor id="col1">Luis Gil</dc:contributor><meta property="role" refines="#col1" scheme="marc:relators">trl</meta>', '<dc:contributor id="col3">Ana Ros</dc:contributor><dc:publisher>',
    '<meta property="belongs-to-collection" id="serie">Islas</meta>', '<meta property="group-position" refines="#serie">2</meta>', "schema:accessMode\">visual", 'schema:accessibilityFeature">alternativeText', 'schema:accessibilityHazard">none', 'schema:accessibilitySummary">El texto']) assert.ok(opf.includes(x), x);
}
{ // the three places of the notes
  let f = archivos();
  assert.match(f[donde(f, "Una nota.")[0]], /<a epub:type="noteref" role="doc-noteref" id="r2" href="#n2">2<\/a>[\s\S]*<aside epub:type="footnote" role="doc-footnote" id="n2"><p>2\. Una nota\.<\/p><\/aside>/);
  f = archivos({ notas: "capitulo" });
  assert.match(f[donde(f, "Una nota.")[0]], /<section epub:type="endnotes" role="doc-endnotes" class="notas"><h4>Notas<\/h4><p id="n2"><a role="doc-backlink" href="#r2">2<\/a>\. Una nota/);
  f = archivos({ notas: "final" });
  assert.deepEqual(donde(f, "Una nota."), ["notas.xhtml"]);
  assert.match(f["notas.xhtml"], /<h3>Prólogo<\/h3><p id="n1"><a role="doc-backlink" href="s\d\.xhtml#r1">1<\/a>\. Nota del prólogo\.<\/p><h3>Uno<\/h3><p id="n2">/);
}
{ // the index of names and subjects: one link for each chapter
  const f = archivos(), x = f[donde(f, 'epub:type="index"').find((k) => k !== "nav.xhtml")!];
  assert.match(x, /<ul><li>faro: <a href="s\d\.xhtml#x1">Uno<\/a><ul><li>historia: <a href="s\d\.xhtml#x2">Capítulo 3<\/a><\/li><\/ul><\/li><li>Isla: <a href="s\d\.xhtml#x3">/);
  assert.ok(!donde(archivos({ analitico: false }), 'epub:type="index"').length);
}
// A work without a title: each page has one, or EPUBCheck gives an error.
assert.deepEqual(validarEpub(toEpubFiles({ ...libro, title: " " }, "es", a({}))), []);
{ // Word
  const word = (x: Partial<Ajustes>) => { const f = toDocxFiles(libro, "A4", a(x), "es", { diseno: true }); assert.deepEqual(validarDocx(f), []); return f as Record<string, string>; };
  let f = word({}), doc = f["word/document.xml"];
  for (const x of ['<w:gridSpan w:val="2"/>', '<w:vMerge w:val="restart"/>', "<w:vMerge/>", '<w:pStyle w:val="Caption"/></w:pPr><w:r><w:t xml:space="preserve">El faro &amp; 1901', '<w:br w:type="page"/>', ' XE "faro:historia" ', ' INDEX \\e ", " \\c "1" ', '<w:lang w:val="fr"/>', 'descr="Cubierta: El faro &amp; la isla"']) assert.ok(doc.includes(x), x);
  assert.ok(f["docProps/core.xml"].includes("<cp:keywords>mar, faros</cp:keywords>") && f["docProps/core.xml"].includes("ISBN 978-84-376-0494-7") && !f["word/settings.xml"].includes("endnotePr"));
  assert.ok(doc.includes(" XE &quot;") === false && (doc.match(/<w:sectPr>/g) ?? []).length === 2);
  f = word({ notas: "capitulo" }); doc = f["word/document.xml"];
  assert.ok(f["word/settings.xml"].includes('<w:pos w:val="sectEnd"/><w:numFmt w:val="decimal"/>') && (doc.match(/<w:sectPr>/g) ?? []).length === 5 && !doc.includes("\u0001"));
  assert.ok(word({ notas: "final" })["word/settings.xml"].includes('<w:endnotePr><w:numFmt w:val="decimal"/>'));
  // The file comes back with the same table, caption and page break.
  const html = JSON.stringify(leerDocumento("x.docx", await zip(word({ notas: "pie" }))).bloques);
  for (const x of ['data-leyenda=\\"El faro &amp; 1901\\"', '<hr data-salto=\\"\\">', '<th colspan=\\"2\\" rowspan=\\"1\\"><p>Años</p>', '<td colspan=\\"1\\" rowspan=\\"2\\"><p>1901</p>']) assert.ok(html.includes(x), `${x}\n${html.slice(0, 3000)}`);
  assert.ok(!html.includes("Índice analítico") && !html.includes("quinqué"));
}
{ // HTML
  const h = printHtml(libro, "es");
  for (const x of ['<meta name="keywords" content="mar, faros"/>', '<meta name="dcterms.publisher" content="Norte"/>', '<figcaption>El faro &amp; 1901</figcaption>', 'data-tam="ancho"', '<hr class="salto"/>', 'alt="Cubierta: El faro &amp; la isla"']) assert.ok(h.includes(x), x);
}
{ // the example projects, with each place of the notes
  const leido = await leerProyecto(readFileSync("ejemplos/La_ultima_farola.shks", "utf8"));
  assert.ok(leido.ok);
  const farola = leido.value.project;
  for (const [nombre, obra, lang, x] of [
    ["farola", farola.book, farola.lang ?? "es", {}], ["elementos", libro, "es", {}], ["elementos-capitulo", libro, "es", { notas: "capitulo", escenas: true }], ["elementos-final", libro, "en", { notas: "final" }],
  ] as [string, Node, string, Partial<Ajustes>][]) {
    const f = toEpubFiles(obra, lang, a(x));
    assert.deepEqual(validarEpub(f), [], nombre);
    if (process.env.EPUB_SALIDA) writeFileSync(`${process.env.EPUB_SALIDA}/${nombre}.epub`, await zip(f));
  }
}
console.log("epub ok");
