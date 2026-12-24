// Ejecutar: node src/copiaCompleta.test.ts
import assert from "node:assert/strict";
import { strToU8, unzipSync, zipSync } from "fflate";
import { crearCopiaCompleta, leerCopiaCompleta } from "./copiaCompleta.ts";
import { newProject, snapshot } from "./tree.ts";

const p = snapshot(newProject("book", "Novela"), "copia");
const r = await leerCopiaCompleta(await crearCopiaCompleta(p, { es: ["shakes", "kael"] }));
assert.deepEqual(JSON.parse(JSON.stringify([r.project.book, r.project.versions, r.project.file!.projectId])), JSON.parse(JSON.stringify([p.book, p.versions, p.file!.projectId])));
assert.deepEqual(r.diccionario, { es: ["shakes", "kael"] });
await assert.rejects(leerCopiaCompleta(zipSync({ "word/document.xml": strToU8("<x/>") })), /no es una copia/);
await assert.rejects(leerCopiaCompleta(new Uint8Array([1, 2, 3])));
await assert.rejects(leerCopiaCompleta(zipSync({ "proyecto.shks": strToU8("{}") })));
{ // The PDFs of the sources go in the copy (INV-03), and nothing else that a .zip has
  const pdf = new Uint8Array([37, 80, 68, 70, 45]), z = await crearCopiaCompleta(p, {}, { "a-1": pdf });
  assert.deepEqual((await leerCopiaCompleta(z)).adjuntos, { "a-1": pdf });
  const { "proyecto.shks": libro } = unzipSync(z);
  assert.deepEqual((await leerCopiaCompleta(zipSync({ "proyecto.shks": libro, "adjuntos/b.exe": pdf }))).adjuntos, {});
}
console.log("copiaCompleta ok");
