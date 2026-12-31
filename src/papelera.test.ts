// Ejecutar: node src/papelera.test.ts
import assert from "node:assert/strict";
import { cuadrar, devolver, leerPapelera, tirar, tirarFicha, vaciar } from "./papelera.ts";
import { coincidencias, newProject, scenes, totalWords, type Node, type Project } from "./tree.ts";
import { toMarkdown } from "./markdown.ts";

const cap = (id: string): Node => ({ id, kind: "chapter", title: id, content: `<p>texto ${id}</p>`, children: [] });
const parte = (id: string, ...children: Node[]): Node => ({ id, kind: "part", title: id, children });
const p: Project = { ...newProject("book", "x"), book: { id: "L", kind: "book", title: "Libro", children: [parte("P1", cap("a"), cap("b"), cap("c")), parte("P2", cap("d"))] } };
const orden = (q: Project) => scenes(q.book).map((s) => s.scene.id).join("");

// Un capítulo: sale de todo y vuelve a su sitio con su texto
let q = tirar(p, "b");
assert.equal(orden(q), "acd");
assert.equal(totalWords(q.book), 6);
assert.equal(coincidencias(q.book, "texto b").length, 0);
assert.ok(!toMarkdown(q.book).includes("texto b"));
assert.equal(orden(devolver(q, leerPapelera(q)[0].id)), "abcd");
assert.equal(leerPapelera(devolver(q, leerPapelera(q)[0].id)).length, 0);

// Una parte entera; su capítulo borrado antes ya no tiene padre y va al final del libro
q = tirar(q, "P1");
assert.equal(orden(q), "d");
const [part, solo] = leerPapelera(q);
assert.equal(orden(devolver(q, solo.id)), "db");
assert.equal(orden(devolver(q, part.id)), "acd");
assert.equal(orden(devolver(devolver(q, part.id), solo.id)), "abcd");

// Vaciar el libro no pierde nada
q = tirar(p, "L");
assert.deepEqual([q.book.kind, q.book.children.length, leerPapelera(q).length], ["blank", 0, 2]);
assert.equal(orden(devolver(devolver(q, leerPapelera(q)[1].id), leerPapelera(q)[0].id)), "abcd");

// Fichas: la relación desaparece en la otra y vuelve con ella
const ana = { id: "1", type: "character" as const, name: "Ana", notes: "n", links: [{ to: "2", label: "amiga de" }] }, eva = { id: "2", type: "character" as const, name: "Eva", notes: "", links: [{ to: "1", label: "amiga de" }] };
q = tirarFicha({ ...p, cards: [ana, eva] }, "1");
assert.deepEqual([q.cards.length, q.cards[0].links], [1, []]);
q = devolver(q, leerPapelera(q)[0].id);
assert.deepEqual(q.cards.map((c) => [c.name, c.links?.[0]?.to]), [["Ana", "2"], ["Eva", "1"]]);

{ // D15: a relation with a name of the user comes back also from the other card
  const link = (to: string, label: string) => ({ to, label }), base = { ...p, cards: [{ ...ana, links: [link("2", "le debe dinero a")] }, { ...eva, links: [link("1", "sospecha de")] }] };
  const vinculos = (x: Project) => Object.fromEntries(x.cards.map((c) => [c.name, c.links?.map((l) => l.to + l.label)])), todo = vinculos(base);
  const devuelve = (x: Project, nombre: string) => devolver(x, leerPapelera(x).find((y) => y.ficha?.name === nombre)!.id);
  for (const [id, nombre] of [["1", "Ana"], ["2", "Eva"]]) assert.deepEqual(vinculos(devuelve(tirarFicha(base, id), nombre)), todo);
  for (const [a, b] of [["1", "2"], ["2", "1"]]) for (const [x, y] of [["Ana", "Eva"], ["Eva", "Ana"]]) assert.deepEqual(vinculos(devuelve(devuelve(tirarFicha(tirarFicha(base, a), b), x), y)), todo, `${a}${b}${x}`);
  const rota = tirarFicha(base, "1");
  (rota.ext!.papelera[0] as any).entrantes = [null, { de: 5 }, { de: "9", label: "x" }];
  assert.equal(devolver(rota, leerPapelera(rota)[0].id).cards.length, 2);
}

// Si el capítulo ya volvió por una versión, devolverlo crea otro y no repite el id
q = tirar(p, "a");
q = devolver({ ...q, book: p.book }, leerPapelera(q)[0].id);
assert.equal(new Set(scenes(q.book).map((s) => s.scene.id)).size, 5);

// Lo que otra versión o un daño haya dejado ahí no rompe nada y no se borra
q = { ...p, ext: { papelera: [null, 5, { id: "x" }, { id: "y", nodo: { title: 3 } }] } };
assert.deepEqual(leerPapelera(q), []);
assert.equal(tirar(q, "a").ext!.papelera.length, 5);
assert.deepEqual(leerPapelera({ ...p, ext: { papelera: "roto" } }), []);
assert.deepEqual(vaciar(q).ext!.papelera, []);

// Deshacer: lo que vuelve al árbol sale de la papelera, y lo que cae con texto entra
q = tirar(p, "a");
assert.equal(leerPapelera(cuadrar({ ...q, book: p.book }, [])).length, 0);
assert.equal(leerPapelera(cuadrar(p, [{ nodo: cap("z"), indice: 0 }, { nodo: { ...cap("w"), content: "" }, indice: 0 }])).length, 1);
console.log("papelera ok");
