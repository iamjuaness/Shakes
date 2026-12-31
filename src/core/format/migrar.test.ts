// Ejecutar: node src/core/format/migrar.test.ts
import assert from "node:assert/strict";
import { setLang } from "../../i18n.ts";
import { newProject, normalize, sampleBook, snapshot } from "../../tree.ts";
import { aArchivo, aProyecto, FORMAT, migrar, sanearProyecto, SCHEMA_VERSION, validarArchivo } from "./migrar.ts";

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
const nuevo = migrar({ ...clon(file), schemaVersion: SCHEMA_VERSION + 1 }, ctx);
assert.ok(!nuevo.ok && nuevo.error.code === "TOO_NEW");
{ setLang("en"); const e = migrar({}, ctx); assert.ok(!e.ok && e.error.message === "The file has no work that Shakes can read."); setLang("es"); } // EXP-05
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
  // El proyecto de IndexedDB pasa por la misma reparación (F40: `name: null` dejaba la app en blanco en cada arranque).
  const cap = { id: "x", kind: "chapter", title: "A", content: "<p>uno</p>", summary: null, children: [] };
  const libro = { id: "b", kind: "book", title: "L", children: [cap] };
  const idb: any = { book: libro, cards: [{ id: "f", type: "character", name: null, alias: 3, age: null, notes: null, links: null }], versions: [{ book: libro, cards: [{ name: null }] }, null, { book: 1 }], log: { a: null, b: { start: 1, end: 2 } }, ext: "no", file: { projectId: "p1", revision: 4, extensions: {} } };
  const antes = JSON.stringify(idb);
  const p = sanearProyecto(idb, ctx.newId)!;
  assert.equal(JSON.stringify(idb), antes, "la entrada no se modifica");
  assert.deepEqual([p.cards[0].name, p.cards[0].alias, p.cards[0].age, p.cards[0].notes, p.cards[0].links], ["Sin nombre", "3", undefined, "", []]);
  assert.deepEqual([p.book.children[0].content, p.book.children[0].summary], ["<p>uno</p>", undefined]);
  assert.deepEqual([p.versions.length, p.versions[0].at, p.versions[0].cards[0].name], [1, "", "Sin nombre"]);
  assert.deepEqual([p.log, p.ext, p.file!.projectId], [{ b: { start: 1, end: 2 } }, {}, "p1"]);
  assert.equal(sanearProyecto({ book: { kind: "otro" } }, ctx.newId), null);
  assert.equal(sanearProyecto(sano, ctx.newId)!.book, sano.book, "un árbol sano no se copia");
  console.log("dañados ok");
}

// Format 2 to 3 (section 17 of the specification)
{
  let n = 0;
  const ctx = { appVersion: "t", now: "2026-01-01T00:00:00.000Z", newId: () => `nuevo${++n}` };
  const cap = (id: string, mas: object) => ({ id, kind: "chapter", title: id.toUpperCase(), children: [], ...mas });
  const dos: any = {
    format: "shakes-project", schemaVersion: 2, appVersion: "t", projectId: "p", revision: 1, savedAt: "", goal: 0, dailyGoal: 0, log: {}, extensions: {}, cards: [],
    book: { id: "b", kind: "book", title: "L", children: [
      cap("c1", { content: "<p>Uno.</p><hr><p>El <em>cuchillo</em> brilla.</p><hr><p>Tres.</p>", date: "1810-05-25", escena: { pov: "ana", presentes: ["ana"] } }),
      cap("c2", { content: "<p>Otro</p>", date: "en primavera", escena: { notas: "Ya había." } }),
      cap("c3", { content: "<p>Nada</p>", date: "" }),
    ] },
    ext: { comentarios: [{ id: "k1", cap: "c1", cita: "El cuchillo", texto: "?" }, { id: "k2", cap: "c1", cita: "no está", texto: "?" }, { id: "k3", cap: "c2", cita: "", texto: "?" }],
      historia: { eventos: [{ id: "e", titulo: "Llega", fecha: "1810-05-26", escenaId: "c1", fichas: [] }, { id: "f", titulo: "Sale", fecha: "luego", fichas: [] }] } },
  };
  const antes = JSON.stringify(dos), r = migrar(dos, ctx);
  assert.ok(r.ok);
  assert.equal(JSON.stringify(dos), antes, "la entrada no se modifica");
  const { book, ext, schemaVersion } = r.value.file, [c1, c2, c3] = book.children;
  assert.equal(schemaVersion, 3);
  assert.equal(c1.content, '<p>Uno.</p><hr data-escena="c1~1"><p><span data-c="k1">El </span><em><span data-c="k1">cuchillo</span></em> brilla.</p><hr data-escena="c1~2"><p>Tres.</p>');
  assert.deepEqual(c1.escenas, { c1: { pov: "ana", presentes: ["ana"], fecha: { año: 1810, mes: 5, dia: 25 } } });
  assert.deepEqual(c2.escenas, { c2: { notas: "Ya había.\nFecha: en primavera" } });
  assert.ok(!("escenas" in c3) && !("date" in c3) && !("date" in c1) && !("escena" in c1));
  assert.deepEqual([ext.historia.eventos[0].fecha, ext.historia.eventos[1]], [{ año: 1810, mes: 5, dia: 26 }, { id: "f", titulo: "Sale (luego)", fichas: [] }]);
  assert.deepEqual(ext.migracion, { fechas: ["C2: en primavera", "Sale: luego"] });
  // The second time nothing changes, in a file and in IndexedDB.
  const otra = migrar(clon(r.value.file), ctx);
  assert.ok(otra.ok);
  assert.equal(JSON.stringify(otra.value.file), JSON.stringify(r.value.file));
  const p = sanearProyecto({ ...clon(dos), format: undefined, file: { projectId: "p", revision: 1, extensions: {} } }, ctx.newId)!;
  assert.deepEqual([p.book, p.ext, p.file!.esquema], [book, ext, 3]);
  const sinMarca = clon(p);
  sinMarca.book.children[0].content = "<p>El cuchillo</p>"; // the user deleted the anchor
  assert.equal(sanearProyecto(sinMarca, ctx.newId)!.book.children[0].content, "<p>El cuchillo</p>", "un comentario sin ancla no la recupera en cada apertura");
  // The data of a deleted cut go away when the project opens.
  const quitado = clon(r.value.file);
  quitado.book.children[0].escenas = { ...c1.escenas, "c1~1": { titulo: "Se queda" }, "c1~9": { titulo: "Sobra" } };
  const q = migrar(quitado, ctx);
  assert.deepEqual(q.ok && Object.keys(q.value.file.book.children[0].escenas!), ["c1", "c1~1"]);
  // 1.x: the scenes of a chapter become scenes of its text, with their id and their title.
  const uno = migrar({ book: { id: "b", kind: "book", title: "L", children: [{ id: "c", kind: "chapter", title: "C", children: [
    { id: "s1", kind: "scene", title: "Llegada", content: "<p>a</p>", date: "2020-01-01", summary: "Llega", children: [] }, { id: "s2", kind: "scene", title: "Sin texto", content: "", children: [] }, { id: "s3", kind: "scene", title: "Fuga", content: "<p>b</p>", goal: 50, children: [] }] }] }, cards: [] }, ctx);
  assert.ok(uno.ok);
  const c = uno.value.file.book.children[0];
  assert.deepEqual([c.content, c.inicial, c.goal, c.summary], ['<p>a</p><hr data-escena="s3"><p>b</p>', "s1", 50, "Llega"]);
  assert.deepEqual(c.escenas, { s1: { titulo: "Llegada", resumen: "Llega", fecha: { año: 2020, mes: 1, dia: 1 } }, s3: { titulo: "Fuga", meta: 50 } });
  { // D13: comments that another program damaged. What is not a list goes to `ext.legado`.
    const con = (comentarios: unknown) => sanearProyecto({ ...clon(p), ext: { comentarios } }, ctx.newId)!.ext!;
    const bueno = { id: "k", cap: "c", cita: "El", texto: "t", autor: "Ana", fecha: "2026" };
    assert.deepEqual(con([null, 5, bueno]).comentarios, [bueno]);
    assert.deepEqual({ ...con([{ id: "k", cap: "c", texto: 5 }]).comentarios[0] }, { id: "k", cap: "c", cita: "", texto: "5", autor: "", fecha: "" });
    assert.deepEqual([con({ a: 1 }).comentarios, con({ a: 1 }).legado], [undefined, { comentarios: { a: 1 } }]);
    const f = migrar({ ...clon(r.value.file), ext: { comentarios: [null] } }, ctx);
    assert.deepEqual(f.ok && f.value.file.ext.comentarios, []);
  }
  console.log("migrar 2 a 3 ok");
}
