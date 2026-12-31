// Ejecutar: node src/locales.test.ts
import assert from "node:assert/strict";
import { crearLocales, type Kv } from "./locales.ts";
import { newProject, snapshot, update, type Project } from "./tree.ts";
import { guardarVersiones, leerProyecto, serializar } from "./core/format/archivo.ts";

function memoria() {
  const m = new Map<string, any>(), ls = new Map<string, string>();
  const copia = (v: any) => (v === undefined ? undefined : structuredClone(v));
  const kv: Kv = {
    get: async (k) => copia(m.get(k)), set: async (k, v) => { m.set(k, copia(v)); }, borrar: async (k) => { m.delete(k); },
    cambiar: async (k, f) => { m.set(k, copia(f(copia(m.get(k))))); }, claves: async () => [...m.keys()],
  };
  let reloj = 0;
  const ahora = () => new Date(Date.UTC(2026, 0, 1) + ++reloj * 1000).toISOString();
  const abrir = () => crearLocales(kv, { getItem: (k) => ls.get(k) ?? null, setItem: (k, v) => { ls.set(k, v); }, removeItem: (k) => { ls.delete(k); } }, ahora);
  return { m, ls, kv, l: abrir(), abrir, mover: (s: number) => { reloj += s; } }; // abrir: the app starts again. mover: the clock of the computer changes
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
{ // D1: the clock of the computer goes back. The old journal does not win over a newer save, and it does not stay after the save.
  const { ls, l, abrir, mover } = memoria(), diario = `shakes.diario:${A}`;
  await l.guardar(a);
  mover(86_400);
  l.escribirDiario(con(a, "<p>ayer</p>"));
  mover(-86_400);
  const dos = abrir();
  assert.equal(texto(await dos.leer(A)), "<p>ayer</p>");
  const viejo = ls.get(diario)!;
  await dos.guardar(con(a, "<p>hoy</p>"));
  assert.ok(!ls.has(diario), "a correct save removes the journal");
  ls.set(diario, viejo); // the app stopped between the save and the removal
  assert.equal(texto(await abrir().leer(A)), "<p>hoy</p>");
  ls.delete(diario);
  const tres = abrir();
  await tres.leer(A);
  const guardando = tres.guardar(con(a, "<p>hoy y más</p>"));
  tres.escribirDiario(con(a, "<p>la última letra</p>"));
  await guardando;
  assert.equal(texto(await abrir().leer(A)), "<p>la última letra</p>", "a journal that is newer than the save stays");
}
{ // D3: an old copy of the project does not remove the versions of this computer
  const { l } = memoria(), base = newProject("book", "A"), vieja = snapshot(con(base, "<p>1</p>"), "v1");
  let p = vieja;
  for (const v of ["v2", "v3"]) p = snapshot(con(p, `<p>${v}</p>`), v);
  await l.guardar(p);
  await l.marcar(base.file!.projectId, { pendiente: false });
  const abierto = await l.adoptar(vieja, { name: "copia.shks" });
  assert.equal(texto(abierto), "<p>1</p>");
  assert.deepEqual(new Set((await l.leer(base.file!.projectId))!.versions.map((v) => v.label)), new Set(["v1", "v2", "v3"]));
}
{ // D4: ideas, goals and the daily log are also text of the user
  const cambios: Partial<Project>[] = [{ ext: { ideas: [{ id: "i", text: "el farero" }] } }, { goal: 90_000 }, { log: { "2026-01-01": { start: 1, end: 9 } } }];
  for (const cambio of cambios) {
    const { l } = memoria();
    await l.guardar({ ...a, ...cambio }, "a.shks");
    const p = await l.adoptar(a, { name: "a.shks" });
    for (const [k, v] of Object.entries(cambio)) assert.deepEqual((p as any)[k], v, "what is not in the file stays");
  }
  // The same data in another order is not a change
  const { m, l } = memoria();
  await l.guardar({ ...a, ext: { uno: 1, dos: 2 } });
  await l.adoptar({ ...a, ext: { dos: 2, uno: 1 } }, null);
  assert.ok(![...m.keys()].some((k) => k.startsWith("rescate:")));
  // With no file, the opened copy wins. The project that was here goes complete to «Copias apartadas».
  const x = memoria(), previo = { ...con(a, "<p>de aquí</p>"), ext: { ideas: [{ id: "i", text: "el farero" }], papelera: [{ id: "x" }] } };
  await x.l.guardar(previo);
  const q = await x.l.adoptar({ ...a, versions: [] }, null), copia = x.m.get([...x.m.keys()].find((k) => k.startsWith("rescate:"))!);
  assert.equal(texto(q), "<p>uno dos</p>");
  assert.ok(q.versions.some((v) => v.label === "copia") && q.versions.some((v) => v.book.children[0].content === "<p>de aquí</p>"));
  assert.deepEqual([copia.ext, texto(copia)], [previo.ext, "<p>de aquí</p>"]);
}
{ // D9: a damaged history does not stop the project. It goes apart as it is, and the user gets a notice.
  for (const roto of [{ formato: 9, textos: ["único"] }, { formato: 1, textos: [], versiones: [{ id: "v", book: null }] }]) {
    const { m, kv, l } = memoria(), aparte = () => [...m.keys()].filter((k) => k.startsWith("rescate:")).map((k) => m.get(k));
    await l.guardar(a);
    m.set(`rev:${A}`, roto);
    const p = await l.leer(A);
    assert.deepEqual([texto(p), p!.versions, p!.ext!.migracion.historial], ["<p>uno dos</p>", [], true]);
    assert.deepEqual(aparte(), [roto]);
    assert.equal((await l.leer(A))!.ext?.migracion, undefined, "one notice");
    m.set(`rev:${A}`, roto);
    const r = await leerProyecto(await serializar(a, 1), kv);
    assert.ok(r.ok && r.value.project.ext!.migracion.historial);
    assert.deepEqual(aparte(), [roto, roto]);
    await guardarVersiones(kv, A, a.versions);
    assert.equal((await l.leer(A))!.versions.length, 1);
  }
}
console.log("locales ok");
