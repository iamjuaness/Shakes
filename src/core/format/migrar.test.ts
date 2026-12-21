// Ejecutar: node src/core/format/migrar.test.ts
import assert from "node:assert/strict";
import { newProject, normalize, sampleBook, snapshot } from "../../tree.ts";
import { aArchivo, aProyecto, FORMAT, migrar, SCHEMA_VERSION, validarArchivo } from "./migrar.ts";

let n = 0;
const ctx = { appVersion: "1.5.0", now: "2026-12-20T10:00:00.000Z", newId: () => `id-${++n}` };
const clon = <T>(x: T): T => JSON.parse(JSON.stringify(x));

// 1.x con versiones, fichas con tipo antiguo y un campo desconocido
const p1 = snapshot(newProject("book", "Novela"), "copia");
const raw: any = { ...clon(p1), file: undefined, cards: [{ id: "a", type: "Personaje", name: "Ana", notes: "" }], campoRaro: { x: 1 } };
const antes = JSON.stringify(raw);
const r = migrar(raw, ctx);
assert.ok(r.ok);
assert.equal(JSON.stringify(raw), antes, "la entrada no se modifica");
const { file, versions } = r.value;
assert.equal(file.format, FORMAT);
assert.equal(file.schemaVersion, SCHEMA_VERSION);
assert.equal(file.projectId, "id-1");
assert.equal(file.revision, 1);
assert.ok(!("versions" in file), "las versiones salen del archivo (D3)");
assert.equal(versions.length, p1.versions.length);
assert.equal(file.cards[0].type, "character", "tipo antiguo migrado");
assert.deepEqual(file.extensions, { legacy: { campoRaro: { x: 1 } } }, "campo desconocido conservado");
assert.ok(validarArchivo(file).ok);

// Ida y vuelta: Project -> archivo -> Project conserva todo menos lo que normalize ya cambia
const vuelta = aProyecto(file, versions);
const esperado = clon(normalize(clon(raw)));
assert.deepEqual(clon({ ...vuelta, file: undefined }), clon({ ...esperado, file: undefined }));
assert.equal(vuelta.file!.projectId, "id-1");

// Proyecto de la app 1.5 guardado en IndexedDB (con `file`, sin `format`): conserva su identidad
const conId = migrar({ ...clon(p1), file: { projectId: "fijo", revision: 7, extensions: { x: 1 } } }, ctx);
assert.ok(conId.ok && conId.value.file.projectId === "fijo" && conId.value.file.revision === 7);
assert.deepEqual(conId.ok && conId.value.file.extensions, { x: 1 });

// Formato 0 (solo el libro)
const v0 = migrar(clon(sampleBook()), ctx);
assert.ok(v0.ok && v0.value.file.book.kind === "book" && Object.keys(v0.value.file.extensions).length === 0);

// Entrada ilegible: error, nunca un proyecto vacío
for (const malo of [null, 5, "x", [], {}, { book: { kind: "otro" } }]) {
  const e = migrar(malo, ctx);
  assert.ok(!e.ok && e.error.code === "NOT_PROJECT", `NOT_PROJECT para ${JSON.stringify(malo)}`);
}

// Un archivo 2.x pasa tal cual; uno más nuevo se rechaza; uno roto da INVALID
const dos = migrar(clon(file), ctx);
assert.ok(dos.ok && dos.value.file.projectId === "id-1" && dos.value.versions.length === 0);
const nuevo = migrar({ ...clon(file), schemaVersion: 3 }, ctx);
assert.ok(!nuevo.ok && nuevo.error.code === "TOO_NEW");
const roto = migrar({ ...clon(file), cards: "no" }, ctx);
assert.ok(!roto.ok && roto.error.code === "INVALID");
const sinId = migrar({ ...clon(file), projectId: "" }, ctx);
assert.ok(!sinId.ok && sinId.error.code === "INVALID");

// Guardar: sube revision, conserva projectId y extensiones, no toca el archivo previo
const editado = { ...vuelta, goal: 999 };
const congelado = JSON.stringify(vuelta);
const f2 = aArchivo(editado, vuelta.file!.revision + 1, { appVersion: "1.5.1", now: "2026-12-21T00:00:00.000Z" });
assert.equal(f2.revision, 2);
assert.equal(f2.projectId, file.projectId);
assert.equal(f2.goal, 999);
assert.equal(f2.appVersion, "1.5.1");
assert.deepEqual(f2.extensions, file.extensions);
assert.equal(JSON.stringify(vuelta), congelado, "el proyecto previo no se modifica");

console.log("migrar ok");

// Archivos dañados: se abren sin perder texto y sin nodos que rompan la app.
{
  const ctx = (() => { let n = 0; return { appVersion: "t", now: "2026-01-01T00:00:00.000Z", newId: () => `nuevo${++n}` }; })();
  const base = { format: "shakes-project", schemaVersion: 2, appVersion: "t", projectId: "p", revision: 1, savedAt: "", goal: 0, dailyGoal: 0, log: {}, ext: {}, extensions: {} };
  const roto: any = { ...base, cards: [null, { name: 3 }], book: { id: "b", kind: "book", title: "L", children: [null, { id: "x", kind: "chapter", title: "A", content: "<p>uno</p>", children: [] }, { id: "x", kind: "marciano", content: "<p>dos</p>" }] } };
  const r = migrar(roto, ctx);
  assert.ok(r.ok);
  assert.deepEqual(r.value.file.book.children.map((c) => [c.kind, c.content]), [["chapter", "<p>uno</p>"], ["chapter", "<p>dos</p>"]]);
  assert.equal(new Set(r.value.file.book.children.map((c) => c.id)).size, 2, "ids únicos");
  assert.equal(r.value.file.cards[0].name, "3");
  const sano: any = { ...base, cards: [], book: { id: "b", kind: "book", title: "L", children: [{ id: "x", kind: "chapter", title: "A", content: "", children: [] }] } };
  const s = migrar(sano, ctx);
  assert.ok(s.ok && s.value.file.book === sano.book, "un árbol sano no se copia");
  assert.ok(migrar({ book: { id: "a", kind: "book", title: "x" }, cards: [] }, ctx).ok, "1.x sin hijos");
  console.log("dañados ok");
}
