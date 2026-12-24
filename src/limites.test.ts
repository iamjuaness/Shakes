// node src/limites.test.ts
import assert from "node:assert/strict";
import { strToU8, unzipSync, zipSync } from "fflate";
import { crearCopiaCompleta, leerCopiaCompleta } from "./copiaCompleta.ts";
import { leerDocumento, mdBloques } from "./importar.ts";
import { LIMITES, Limite, cabe, enZip, hondo } from "./limites.ts";
import { newProject } from "./tree.ts";

const abrirZip = (z: Uint8Array, quiere: (n: string) => boolean) => unzipSync(z, { filter: enZip(quiere) });
const falla = (f: () => unknown, dice: RegExp) => assert.throws(f, (e: unknown) => e instanceof Limite && dice.test(e.message));
const x = strToU8("x"), vacios = (n: number) => Object.fromEntries(Array.from({ length: n }, (_, i) => [`a/${i}`, new Uint8Array()]));

// The size of the file
cabe(LIMITES.archivo);
falla(() => cabe(LIMITES.archivo + 1), /61 MB.*60 MB/);

// A .zip: the entries, their size after it opens, and their names
assert.deepEqual(Object.keys(abrirZip(zipSync({ "word/a.xml": x, "otro/b": x }), (n) => n.startsWith("word/"))), ["word/a.xml"]);
assert.ok(abrirZip(zipSync(vacios(LIMITES.entradas)), () => false));
falla(() => abrirZip(zipSync(vacios(LIMITES.entradas + 1)), () => false), /5000/);
// The .zip says that its one entry has `n` bytes. The reader never writes more than that.
// `ruido` does not compress: `n` is less than 1032 times its bytes, a size that is possible. `fflate` itself refuses more.
const ruido = new Uint8Array(600_000).map(() => Math.random() * 256);
const queDice = (nombre: string, n: number, dentro = ruido) => { const z = zipSync({ [nombre]: dentro }), v = new DataView(z.buffer, z.byteOffset); for (let i = 0; i < z.length - 28; i++) if (v.getUint32(i, true) === 0x02014b50) v.setUint32(i + 24, n, true); return z; };
const bomba = queDice("word/document.xml", LIMITES.abierto + 1);
falla(() => leerDocumento("bomba.docx", bomba), /200 MB/);
assert.throws(() => leerDocumento("imposible.docx", queDice("word/document.xml", LIMITES.abierto + 1, x)), "a size that its bytes cannot give");
falla(() => abrirZip(bomba, () => false), /200 MB/); // an entry that nobody reads counts too
for (const n of ["../x", "a/../../x", "/etc/x", "\\x", "C:\\x", "c:/x", "a\\..\\x", ".."]) falla(() => abrirZip(zipSync({ [n]: x }), () => false), /ruta/);
for (const n of ["a..b", "a/..b/c", "a/b..", "x:y/z"]) assert.ok(abrirZip(zipSync({ [n]: x }), () => true)[n], n);

// The depth of the lists, the quotes and the tables
const lista = (n: number) => Array.from({ length: n }, (_, k) => `${"  ".repeat(k)}- ${k}`).join("\n");
hondo(LIMITES.hondo);
assert.equal(mdBloques(lista(20)).length, 1);
falla(() => mdBloques(lista(21)), /20 niveles/);
falla(() => mdBloques(">".repeat(20_000) + " a"), /20 niveles/);
const tablas = (n: number) => zipSync({ "word/document.xml": strToU8(`<w:document><w:body>${"<w:tbl><w:tr><w:tc>".repeat(n)}<w:p><w:r><w:t>a</w:t></w:r></w:p>${"</w:tc></w:tr></w:tbl>".repeat(n)}</w:body></w:document>`) });
assert.equal(leerDocumento("a.docx", tablas(20)).bloques.length, 1);
falla(() => leerDocumento("a.docx", tablas(21)), /20 niveles/);

// A complete copy of Shakes must always open again: its PDFs can have more than 200 MB, because they do not grow when it opens
const pdf = new Uint8Array(LIMITES.abierto + 1), copia = await crearCopiaCompleta(newProject("book", "N"), {}, { a: pdf });
assert.equal((await leerCopiaCompleta(copia)).adjuntos.a.length, pdf.length);
await assert.rejects(leerCopiaCompleta(queDice("proyecto.shks", 600_000_000)), Limite);
await assert.rejects(leerCopiaCompleta(zipSync({ "adjuntos/../x.pdf": x })), Limite);
console.log("limites ok");
