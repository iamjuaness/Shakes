// Run: node src/esqueleto.test.ts
import assert from "node:assert/strict";
import { PLANTILLAS, PREGUNTAS, absorberBorrador, escenaDe, leerEsqueleto, moverMomento, nuevoMomento, ponerEsqueleto } from "./esqueleto.ts";
import { newProject, scenes, type Node, type Project } from "./tree.ts";

assert.deepEqual([leerEsqueleto(undefined), leerEsqueleto({ estructura: { premisa: 3, beats: [null, { nombre: "x" }, { id: "a", nombre: 1 }] } })], [{ premisa: "", tema: "", final: "", beats: [] }, { premisa: "", tema: "", final: "", beats: [{ id: "a", nombre: "", texto: "" }] }]);
for (const p of PLANTILLAS) assert.equal(p.beats.es.length, p.beats.en.length, p.nombre.es);
assert.equal(PREGUNTAS.es.length, PREGUNTAS.en.length);
const tres = ["a", "b", "c"].map((id) => ({ ...nuevoMomento(id), id }));
assert.deepEqual([moverMomento(tres, "a", 1).map((b) => b.id).join(""), moverMomento(tres, "c", -1).map((b) => b.id).join(""), moverMomento(tres, "a", -1) === tres], ["bac", "acb", true]);

const cap = (id: string): Node => ({ id, kind: "chapter", title: id, content: "<p>x</p>", children: [] });
const libro = (id: string, children: Node[]): Node => ({ id, kind: "book", title: id, children });
const con = (book: Node, ext: Project["ext"], last?: string): Project => ({ ...newProject("book", "x"), book, ext, ...(last ? { last } : {}) });

// A beat becomes a scene at the end of the work, in its last part
let p = con(libro("B", [cap("c1"), { id: "P", kind: "part", title: "P", children: [cap("c2")] }]), { estructura: { premisa: "Alguien quiere X", nuevo: 1, beats: [{ id: "a", nombre: "Clímax", texto: "Se enfrentan." }] } });
const [q, n] = escenaDe(p, "B", "a");
assert.deepEqual([q.book.children[1].children.map((c) => [c.title, c.summary]), leerEsqueleto(q.ext).beats[0].escenaId === n!.id, q.ext!.estructura.nuevo], [[["c2", undefined], ["Clímax", "Se enfrentan."]], true, 1]);
assert.deepEqual([escenaDe(p, "B", "nada")[1], escenaDe(con({ id: "S", kind: "saga", title: "", children: [] }, p.ext), "S", "a")[1]], [null, null]);
assert.equal(leerEsqueleto(ponerEsqueleto(p, () => ({ tema: "El perdón" })).ext).premisa, "Alguien quiere X");

// The data of the old tool
const viejo = {
  premisa: "Ana busca el faro", tema: "", final: "Vuelve", ideas: [{ id: "i1", text: "Un cuchillo" }, { id: "i2", text: " " }], beats: [{ id: "b1", name: "Detonante", text: "Llega la carta" }, { id: "b2", name: "Clímax", text: "" }],
  escenas: [{ id: "e1", title: "La carta", goal: "Leerla", conflict: "Está sellada", outcome: "", beat: "b1" }, { id: "e2", title: "Ya enviada", goal: "x", conflict: "", outcome: "", done: true }, { id: "e3", title: "", goal: "", conflict: "", outcome: "" }, { id: "e4", title: "Final", goal: "", conflict: "", outcome: "" }],
};
p = con(libro("B", [cap("c1")]), { borrador: viejo, ideas: [{ id: "z", texto: "Otra", en: "" }], otra: 1 });
const r = absorberBorrador(p, "hoy"), [c1, carta, final] = r.book.children;
assert.equal(r.book.children.length, 3, "the scene that is in the manuscript and the empty one do not come");
assert.deepEqual([c1 === p.book.children[0], carta.title, carta.content, carta.escenas, final.title, final.escenas], [true, "La carta", "", { "borrador-e1": { objetivo: "Leerla", conflicto: "Está sellada" } }, "Final", undefined]);
assert.deepEqual(r.ext!.estructura, { premisa: "Ana busca el faro", tema: "", final: "Vuelve", beats: [{ id: "b1", nombre: "Detonante", texto: "Llega la carta", escenaId: "borrador-e1" }, { id: "b2", nombre: "Clímax", texto: "" }] });
assert.deepEqual(r.ext!.ideas, [{ id: "z", texto: "Otra", en: "" }, { id: "i1", texto: "Un cuchillo", en: "hoy" }]);
assert.deepEqual([r.ext!.borrador, r.ext!.legado, r.ext!.migrado, r.ext!.migracion, r.ext!.otra], [undefined, { borrador: viejo }, { borrador: "hoy" }, { borrador: 2 }, 1]);
assert.equal(absorberBorrador(r, "luego"), r, "the second time nothing changes");
assert.deepEqual(absorberBorrador(p, "hoy"), r, "two computers get the same result");
// The old data come again from another computer: what the user wrote here stays, and no chapter is two times
const otra = absorberBorrador({ ...r, ext: { ...r.ext, estructura: { ...r.ext!.estructura, premisa: "Nueva" }, borrador: viejo } }, "luego");
assert.deepEqual([otra.book, otra.ext!.estructura.premisa, otra.ext!.estructura.beats.length, otra.ext!.ideas.length], [r.book, "Nueva", 2, 2]);
// In a saga, the scenes go to the open book. Without a book, they are ideas
const saga = (hijos: Node[]): Node => ({ id: "S", kind: "saga", title: "S", children: hijos });
assert.deepEqual([absorberBorrador(con(saga([libro("A", [cap("a1")]), libro("B", [cap("b1")])]), { borrador: viejo }, "a1"), "").book.children.map((b) => scenes(b).length), absorberBorrador(con(saga([libro("A", [cap("a1")]), libro("B", [cap("b1")])]), { borrador: viejo }), "").book.children.map((b) => scenes(b).length)], [[3, 1], [1, 3]]);
assert.deepEqual(absorberBorrador(con(saga([]), { borrador: viejo }), "").ext!.ideas.map((i: any) => i.texto), ["Un cuchillo", "La carta\nLeerla\nEstá sellada", "Final"]);
const nada = absorberBorrador(con(libro("B", []), { borrador: { premisa: "", ideas: "roto", escenas: [null] } }), "hoy");
assert.deepEqual([nada.ext, nada.book.children.length], [{ migrado: { borrador: "hoy" }, legado: { borrador: { premisa: "", ideas: "roto", escenas: [null] } } }, 0], "an empty tool gives no notice");
console.log("esqueleto ok");
