// Ejecutar: node src/locales.test.ts
import assert from "node:assert/strict";
import { crearLocales, type Kv } from "./locales.ts";
import { newProject, snapshot, update, type Project } from "./tree.ts";

function memoria() {
  const m = new Map<string, any>(), ls = new Map<string, string>();
  const copia = (v: any) => (v === undefined ? undefined : structuredClone(v));
  const kv: Kv = {
    get: async (k) => copia(m.get(k)), set: async (k, v) => { m.set(k, copia(v)); }, borrar: async (k) => { m.delete(k); },
    cambiar: async (k, f) => { m.set(k, copia(f(copia(m.get(k))))); }, claves: async () => [...m.keys()],
  };
  let reloj = 0;
  const ahora = () => new Date(Date.UTC(2026, 0, 1) + ++reloj * 1000).toISOString();
  return { m, ls, kv, l: crearLocales(kv, { getItem: (k) => ls.get(k) ?? null, setItem: (k, v) => { ls.set(k, v); }, removeItem: (k) => { ls.delete(k); } }, ahora) };
}
const con = (p: Project, html: string) => ({ ...p, book: update(p.book, p.book.children[0].id, (n) => ({ ...n, content: html })) });
const texto = (p: Project | null) => p!.book.children[0].content;
const a = con(snapshot(newProject("book", "A"), "copia"), "<p>uno dos</p>"), b = con(newProject("book", "B"), "<p>tres</p>");
const A = a.file!.projectId, B = b.file!.projectId;

{ // Cada proyecto en su clave: guardar o quitar uno no toca el otro
  const { m, l } = memoria();
  await l.guardar(a);
  await l.guardar(b, "b.shks");
  assert.equal(texto(await l.leer(A)), "<p>uno dos</p>");
  assert.equal((await l.leer(A))!.versions.length, 1, "las versiones van aparte y vuelven al leer");
  assert.ok(!("versions" in m.get(`proj:${A}`)));
  assert.deepEqual((await l.lista()).map((x) => [x.titulo, x.palabras, x.pendiente, x.archivo]), [["A", 2, true, undefined], ["B", 1, true, "b.shks"]]);
  await l.marcar(B, { pendiente: false });
  assert.deepEqual([await l.pendiente(A), await l.pendiente(B)], [true, false]);
  await l.quitar(B);
  assert.equal(await l.leer(B), null);
  assert.equal(texto(await l.leer(A)), "<p>uno dos</p>");
}
{ // El diario gana si es más nuevo que lo guardado, y se ignora si es más viejo
  const { l, ls } = memoria();
  await l.guardar(a);
  await l.marcar(A, { pendiente: false });
  assert.ok(l.escribirDiario(con(a, "<p>uno dos y lo último</p>")));
  assert.equal(await l.pendiente(A), true);
  assert.equal(texto(await l.leer(A)), "<p>uno dos y lo último</p>");
  assert.equal((await l.leer(A))!.versions.length, 1);
  await l.guardar(con(a, "<p>más nuevo</p>"));
  assert.equal(texto(await l.leer(A)), "<p>más nuevo</p>");
  ls.set(`shakes.diario:${A}`, "{roto");
  assert.equal(texto(await l.leer(A)), "<p>más nuevo</p>", "un diario roto no impide abrir");
}
{ // Dañado: error, nunca un proyecto vacío, y la clave no se toca
  const { m, l } = memoria();
  m.set("proj:x", { book: { kind: "nada" } });
  await assert.rejects(l.leer("x"));
  assert.deepEqual(m.get("proj:x"), { book: { kind: "nada" } });
  await l.apartar("x");
  assert.equal([...m.keys()].filter((k) => k.startsWith("rescate:")).length, 1);
}
{ // Migración de la 2.1: todo llega y lo antiguo se borra después
  const { m, l } = memoria();
  m.set("project", structuredClone(a)); m.set("handle", { name: "a.shks" }); m.set("visto", { name: "a.shks", m: 5 });
  assert.equal(await l.migrar(), A);
  assert.ok(!m.has("project") && !m.has("handle") && !m.has("visto"));
  assert.equal(texto(await l.leer(A)), "<p>uno dos</p>");
  assert.equal((await l.leer(A))!.versions.length, 1);
  assert.deepEqual(m.get(`handle:${A}`), { name: "a.shks" });
  assert.equal(m.get(`visto:${A}`).m, 5);
  assert.deepEqual((await l.lista()).map((x) => [x.archivo, x.abierto]), [["a.shks", true]]);
  assert.equal(await l.migrar(), null, "la segunda vez no hace nada");
}
{ // REN-04: the autosave writes the project, and the history only when it changes
  const { m, l } = memoria();
  await l.guardar(a);
  m.delete(`rev:${A}`);
  await l.guardar(con(a, "<p>otra letra</p>"));
  assert.ok(!m.has(`rev:${A}`));
  await l.guardar({ ...a, versions: [...a.versions] });
  assert.ok(m.has(`rev:${A}`));
}

{ // Si la escritura nueva falla, lo antiguo sigue ahí
  const { m, kv } = memoria();
  m.set("project", structuredClone(a));
  const roto = crearLocales({ ...kv, set: async (k, v) => { if (!k.startsWith("proj:")) await kv.set(k, v); } }, null);
  await assert.rejects(roto.migrar());
  assert.ok(m.has("project"));
}
{ // Volver a la 2.1 y regresar: el mismo id con otro texto no pisa el que ya había
  const { m, l } = memoria();
  await l.guardar(a);
  m.set("project", con(a, "<p>escrito en la 2.1</p>"));
  const id = (await l.migrar())!;
  assert.notEqual(id, A);
  assert.equal(texto(await l.leer(A)), "<p>uno dos</p>");
  assert.equal(texto(await l.leer(id)), "<p>escrito en la 2.1</p>");
}
{ // Un proyecto dañado también se migra, sin perder un byte
  const { m, l } = memoria();
  m.set("project", { book: 5, resto: "importante" });
  const id = (await l.migrar())!;
  assert.deepEqual(await l.bruto(id), { book: 5, resto: "importante" });
  await assert.rejects(l.leer(id));
}
{ // Sin nada que migrar y con el libro del formato más antiguo
  const { m, ls, l } = memoria();
  m.set("project", null);
  assert.equal(await l.migrar(), null);
  assert.ok(!m.has("project"));
  const x = memoria();
  x.ls.set("shakes.book", JSON.stringify(a.book));
  assert.equal(texto(await x.l.leer((await x.l.migrar())!)), "<p>uno dos</p>");
  assert.ok(!x.ls.has("shakes.book") && !ls.size);
}
{ // Un proyecto que se quedó fuera de la lista vuelve a verse
  const { m, l } = memoria();
  await l.guardar(a);
  m.set("locales", "roto");
  await l.repasar();
  assert.deepEqual((await l.lista()).map((x) => [x.projectId, x.palabras, x.pendiente]), [[A, 2, true]]);
}
{ // The PDFs of a project (INV-03) stay while its file can come back, and go when the user removes the project for good
  const { m, l } = memoria();
  await l.guardar(a);
  m.set(`pdf:${A}:1`, "x"); m.set("pdf:otro:1", "y");
  await l.quitar(A);
  assert.ok(m.has(`pdf:${A}:1`));
  await l.quitar(A, true);
  assert.deepEqual([...m.keys()].filter((k) => k.startsWith("pdf:")), ["pdf:otro:1"]);
}
console.log("locales ok");
