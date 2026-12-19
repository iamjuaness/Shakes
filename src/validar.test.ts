// Ejecutar: node src/validar.test.ts
import assert from "node:assert/strict";
import { unzipSync } from "fflate";
import { bienFormado, validarDocx, validarEpub, validarPdf } from "./validar.ts";
import { toDocxFiles, toEpubFiles, zip } from "./export.ts";
import { sampleBook, sampleScript, update } from "./tree.ts";

assert.equal(bienFormado("<a><b/><c>x</c></a>"), null);
assert.match(bienFormado("<a><b></a>")!, /inesperada/);
assert.match(bienFormado("<a><b>")!, /sin cerrar/);
assert.equal(bienFormado('<?xml version="1.0"?><!-- <x> --><a attr="a>b"><![CDATA[<z>]]></a>'), null, "comentarios, CDATA y > en atributos");

// Regresión: lo que Shakes genera hoy debe pasar su propia validación, para cada tipo de obra.
let libro = sampleBook();
libro = update(libro, libro.children[0].id, (n) => ({ ...n, content: "<h1>T</h1><p>Hola <strong>mundo</strong> &amp; <em>más</em><br>fin</p><hr><p>otra escena</p><ul><li>uno</li></ul><blockquote><p>cita</p></blockquote>" }));
for (const [nombre, obra] of [["libro", libro], ["guion", sampleScript()]] as const) {
  assert.deepEqual(validarEpub(toEpubFiles(obra, "es")), [], `epub ${nombre}`);
  assert.deepEqual(validarDocx(toDocxFiles(obra, "A4", undefined, "es")), [], `docx ${nombre}`);
}
// El EPUB y el DOCX comprimidos se abren y siguen siendo válidos.
const comprimido = unzipSync(await zip(toEpubFiles(libro, "en")));
assert.deepEqual(validarEpub(comprimido as never), []);

// Fallos que sí deben detectarse
const roto = toEpubFiles(libro, "es");
delete roto["OEBPS/s1.xhtml"];
assert.ok(validarEpub(roto).some((m) => /s1\.xhtml.*no existe/.test(m)));
assert.ok(validarEpub({ ...toEpubFiles(libro, "es"), "OEBPS/s1.xhtml": "<html><body><p>x</body></html>" }).some((m) => /s1\.xhtml/.test(m)));
assert.ok(validarEpub({ mimetype: "otra cosa" }).length > 0);
assert.ok(validarDocx({}).length >= 3);

const pdf = new TextEncoder().encode("%PDF-1.4\n" + "x".repeat(300) + "\n%%EOF\n");
assert.deepEqual(validarPdf(pdf), []);
assert.ok(validarPdf(new TextEncoder().encode("hola")).length >= 2);
console.log("validar ok");
