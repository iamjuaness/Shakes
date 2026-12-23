// Ejecutar: node src/core/format/archivo.test.ts
import assert from "node:assert/strict";
import { newProject, snapshot } from "../../tree.ts";
import { claveVersiones, leerProyecto, serializar, type Almacen } from "./archivo.ts";

const almacen = (): Almacen & { m: Map<string, unknown> } => { const m = new Map<string, unknown>(); return { m, get: async (k) => m.get(k), set: async (k, v) => { m.set(k, v); } }; };
const p0 = snapshot(newProject("book", "Novela"), "copia");

// Archivo de trabajo: sin versiones, con identidad y revisión
const texto = await serializar(p0, 5);
const f = JSON.parse(texto);
assert.equal(f.format, "shakes-project");
assert.equal(f.revision, 5);
assert.equal(f.projectId, p0.file!.projectId);
assert.ok(!("versions" in f), "el archivo de trabajo no lleva versiones");

// Leer con el almacén: recupera las versiones por projectId
const revs = almacen();
revs.m.set(claveVersiones(p0.file!.projectId), p0.versions);
const r = await leerProyecto(texto, revs);
assert.ok(r.ok && r.value.previa === null);
assert.equal(r.value.project.versions.length, 1);
assert.equal(r.value.project.file!.revision, 5);
assert.equal(r.value.project.book.title, "Novela");

// Sin almacén o sin versiones guardadas: lista vacía, no error
assert.deepEqual((await leerProyecto(texto) as any).value.project.versions, []);

// Una copia con versiones dentro es autocontenida
const copia = await leerProyecto(await serializar(p0, 6, true));
assert.ok(copia.ok && copia.value.project.versions.length === 1);

// Un archivo 1.x se migra y avisa de que lo era
const viejo = await leerProyecto(JSON.stringify({ ...p0, file: undefined }));
assert.ok(viejo.ok && viejo.value.previa === "1.x" && viejo.value.project.versions.length === 1);

// La suma del libro: coincide si nadie lo tocó, avisa si cambió y no estorba si falta
assert.ok(r.value.alterado === false && !/"suma":"",/.test(texto));
const tocado = await leerProyecto(texto.replace('"title":"Novela"', '"title":"Otra"'));
assert.ok(tocado.ok && tocado.value.alterado);
const { suma: _, ...sinSuma } = f;
const sin = await leerProyecto(JSON.stringify(sinSuma));
assert.ok(sin.ok && !sin.value.alterado);

// Texto roto o ajeno: error, nunca un proyecto vacío
for (const malo of ["", "{no json", "[]", "5", '{"book":{"kind":"x"}}']) {
  const e = await leerProyecto(malo);
  assert.ok(!e.ok && e.error.code === "NOT_PROJECT", `NOT_PROJECT para ${malo}`);
}
console.log("archivo ok");
