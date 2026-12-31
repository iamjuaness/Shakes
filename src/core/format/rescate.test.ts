// Ejecutar: node src/core/format/rescate.test.ts
import assert from "node:assert/strict";
import { newProject, scenes, snapshot, totalWords, type Node } from "../../tree.ts";
import { serializar } from "./archivo.ts";
import { rescatar } from "./rescate.ts";

const cap = (i: number): Node => ({ id: "c" + i, kind: "chapter", title: "Capítulo " + i, content: `<p>Texto «${i}» con "comillas", \\barra y {"llaves"}: ${"palabra ".repeat(40)}</p>`, children: [] });
const parte = (i: number): Node => ({ id: "p" + i, kind: "part", title: "Parte " + i, children: Array.from({ length: 10 }, (_, k) => cap(i * 10 + k)) });
const book: Node = { id: "b", kind: "book", title: "La novela", meta: { author: "Ana" }, children: [0, 1, 2, 3].map(parte) };
const p = { ...newProject("book", "x"), book, cards: [{ id: "f1", type: "character" as const, name: "Ana", notes: "nota" }], ext: { papelera: [{ id: "x", borrado: "2026", indice: 0, nodo: cap(99) }] } };
const entero = await serializar(snapshot(p, "copia"), 1, true);

// Cortado por cualquier sitio: todos los capítulos completos anteriores al corte, en su parte
for (const donde of [0.1, 0.25, 0.5, 0.75, 0.95]) {
  const corte = entero.slice(0, Math.floor(entero.length * donde)), completos = scenes(book).filter((s) => corte.includes(JSON.stringify(s.scene)));
  const r = rescatar(corte);
  assert.ok(r, "hay algo que rescatar al " + donde);
  const vistos = scenes(r.project.book);
  for (const c of completos) assert.equal(vistos.find((s) => s.scene.id === c.scene.id)?.scene.content, c.scene.content, `${c.scene.title} al ${donde}`);
  assert.ok(vistos.length <= completos.length + 1, "solo se añade el capítulo del corte");
  assert.equal(r.project.book.title, "La novela");
  assert.equal(r.capitulos, vistos.length);
  assert.equal(r.palabras, totalWords(r.project.book));
  assert.deepEqual(vistos.map((s) => s.path), scenes(book).slice(0, vistos.length).map((s) => s.path), "cada capítulo sigue en su parte");
}
// Dañado por el medio: lo de antes y lo de después del daño
const medio = entero.indexOf('"id":"c15"');
const roto = entero.slice(0, medio) + "\u0000\u0000basura" + entero.slice(medio + 40);
const ids = scenes(rescatar(roto)!.project.book).map((s) => s.scene.id);
assert.ok(ids.includes("c14") && ids.includes("c16") && ids.includes("c39") && !ids.includes("c99"));
assert.equal(ids.length, new Set(ids).size, "las versiones no duplican capítulos");
assert.equal(rescatar(roto)!.project.cards.length, 1);
// Entero pero no válido (falta el identificador): el libro completo
const { projectId: _, ...sin } = JSON.parse(entero);
assert.equal(scenes(rescatar(JSON.stringify(sin))!.project.book).length, 40);
{ // D11: the file ends after the text of a chapter, in the data that follow it. The text is complete.
  const sinHijos = { ...cap(1), id: "z", children: undefined }, uno = { ...cap(2), escenas: { "c2~1": { titulo: "x", fecha: { año: 1 } } } }, orden = ({ content, children, ...n }: any) => ({ ...n, content, resumen: "largo", children });
  const s = await serializar({ ...p, ext: {}, book: { ...book, children: [orden(cap(0)), orden(uno)] } }, 1), desde = s.lastIndexOf('"content":"'), tras = s.indexOf('","resumen"', desde);
  for (const donde of [tras, tras + 1, tras + 4, s.indexOf('"children"', tras) + 3]) {
    const r = rescatar(s.slice(0, donde));
    assert.deepEqual(r && scenes(r.project.book).map((x) => x.scene.content), [cap(0).content, uno.content], `cut at ${donde}`);
  }
  // Nodes with no list of children
  const r = rescatar(`{"book":{"id":"b","kind":"book","title":"L","children":[${JSON.stringify(sinHijos)},${JSON.stringify({ ...sinHijos, id: "y" })},{"id":"q","kind":"part","title":"P"},`);
  assert.equal(r?.capitulos, 2);
  assert.equal(rescatar(`{"book":${JSON.stringify({ id: "b", kind: "book", title: "L", children: [{ ...cap(3), children: { malo: 1 } }, null] })},"cards":[],x`)?.capitulos, 1);
}
// Nada que rescatar
for (const x of ["", "{", "hola", '{"a":1}', "[]"]) assert.equal(rescatar(x), null);
console.log("rescate ok");
