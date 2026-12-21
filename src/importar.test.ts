// node src/importar.test.ts
import assert from "node:assert/strict";
import { strToU8, zipSync } from "fflate";
import { docxBloques, estructura, leerDocumento, mdBloques, textoDe } from "./importar.ts";

assert.deepEqual(mdBloques("# Uno\n## Dos\n###\tTres").map((b) => [b.t, b.n]), [["Uno", 1], ["Dos", 2], ["Tres", 3]], "nivel = nº de #");

// Markdown: nada se pierde ni se interpreta de más
const html = (md: string) => estructura(mdBloques(md), "x").map((e) => e.html).join("|");
assert.equal(html("> a\n> b"), "<blockquote><p>a b</p></blockquote>");
assert.equal(html("- uno\n- *dos*"), "<ul><li><p>uno</p></li><li><p><em>dos</em></p></li></ul>");
assert.equal(html("1. uno\n2. dos"), "<ol><li><p>uno</p></li><li><p>dos</p></li></ol>");
assert.equal(html("```\n# no es título\n```"), "<pre><code># no es título</code></pre>");
assert.equal(html("a ^[nota & más] b[^1]\n\n[^1]: otra"), `<p>a <span data-pie="${encodeURIComponent("nota & más")}"></span> b<span data-pie="otra"></span></p>`);
assert.equal(html("2 * 3 * 4 y snake_case_x y \\*no\\*"), "<p>2 * 3 * 4 y snake_case_x y *no*</p>");
assert.equal(html("[x](javascript:alert(1)) <img src=x onerror=1>"), "<p>[x](javascript:alert(1)) &lt;img src=x onerror=1&gt;</p>", "sin HTML ni enlaces peligrosos");
assert.ok(html("| a | b |\n| - | - |\n| 1 | 2 |").includes("<td colspan=\"1\" rowspan=\"1\"><p>2</p></td>"));
assert.deepEqual(mdBloques("\ufeffTítulo\r\n===\r\n\r\ntexto").map((b) => [b.h, b.t]), [[true, "Título"], [false, "texto"]], "BOM, CRLF y títulos subrayados");

// El título de la obra no es un capítulo, y no se pierden nombres
const e = estructura(mdBloques("# Obra\n\n## Primera\n\n### Uno\n\na\n\n### Dos\n\nb"), "x");
assert.deepEqual(e.map((p) => [p.tipo, p.titulo, p.hijos.map((c) => c.titulo)]), [["part", "Primera", ["Uno", "Dos"]]]);

// Word: estilos por nombre interno, tabuladores, listas, tablas y párrafos vacíos
const p = (t: string, pr = "") => `<w:p><w:pPr>${pr}</w:pPr><w:r><w:t>${t}</w:t></w:r></w:p>`;
const estilos = '<w:style w:type="paragraph" w:styleId="berschrift1"><w:name w:val="heading 1"/></w:style>';
assert.deepEqual(docxBloques(p("Kapitel", '<w:pStyle w:val="berschrift1"/>'), undefined, { estilos }), [{ h: true, n: 1, t: "Kapitel" }]);
assert.equal(docxBloques('<w:p w:rsidR="1"/><w:p><w:r><w:t>a</w:t><w:tab/><w:t>b</w:t></w:r></w:p>')[0].html, "a b");
assert.equal(docxBloques(p("• uno") + p("• dos"))[0].bloque, "<ul><li><p>uno</p></li><li><p>dos</p></li></ul>");
assert.equal(docxBloques(`<w:tbl><w:tr><w:tc>${p("A")}</w:tc></w:tr></w:tbl>`)[0].bloque, '<table><tbody><tr><td colspan="1" rowspan="1"><p>A</p></td></tr></tbody></table>');

// Codificación antigua y documentos que no lo son
assert.deepEqual(textoDe(Uint8Array.from([0x61, 0xf1, 0x6f])), { texto: "año", antiguo: true });
assert.throws(() => leerDocumento("x.docx", new Uint8Array([1, 2, 3])));
assert.throws(() => leerDocumento("x.docx", zipSync({ "word/otra.xml": strToU8("<a/>") })), /sin documento/);
assert.throws(() => leerDocumento("bomba.docx", zipSync({ "word/document.xml": new Uint8Array(61_000_000) }, { level: 1 })), /demasiado grande/);
assert.deepEqual(leerDocumento("a.md", strToU8("# A\n\n## La cena\n\nx\n\n# B\n\ny")).avisos, [{ que: "escenas", n: 1 }], "avisa de los nombres de escena que no se conservan");
console.log("importar ok");
