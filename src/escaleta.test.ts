// Run: node src/escaleta.test.ts
import assert from "node:assert/strict";
import { COLUMNAS, SIN_FILTRO, agrupar, cambiarFila, enTrama, etiquetasDe, filasDe, grupoInicial, leerVista, lugares, sePuedeOrdenar, tramasDe, type Filtro } from "./escaleta.ts";
import { leerHistoria, nuevaTrama } from "./relato.ts";
import { newProject, type Card, type Node, type Project } from "./tree.ts";

assert.deepEqual([leerVista(undefined), leerVista({ escaleta: { forma: "x", columnas: ["pov", "nada"], grupo: "estado" } })], [{ forma: "tarjetas", columnas: [...COLUMNAS] }, { forma: "tarjetas", columnas: ["pov"], grupo: "estado" }]);

const cap = (id: string, content: string, mas: Partial<Node> = {}): Node => ({ id, kind: "chapter", title: "T" + id, content, children: [], ...mas });
const a = cap("a", "<p>Uno dos tres.</p>", { summary: "Ana sale", status: "draft", goal: 100, escenas: { a: { pov: "ana", lugar: "faro", titulo: "no se ve" } } });
const b = cap("b", '<p>Cuatro.</p><hr data-escena="b2"><p>Cinco seis.</p>', { summary: "El capítulo", status: "final", escenas: { b: { pov: "leo", presentes: ["ana"] }, b2: { titulo: "El alba", resumen: "Sale el sol", estado: "revised", meta: 50 } } });
const libro: Node = { id: "B", kind: "book", title: "Libro", children: [{ id: "P", kind: "part", title: "Parte", children: [a] }, b, cap("c", "")] };
const cards: Card[] = [{ id: "ana", type: "character", name: "Ana", notes: "", etiquetas: ["Familia"] }, { id: "leo", type: "character", name: "León", notes: "" }, { id: "faro", type: "place", name: "Faro", notes: "", etiquetas: ["Costa"] }];
const ls = lugares(libro), filas = ls.flatMap((l) => l.filas);

// A chapter with one scene shows its own data. A chapter with more shows the ones of each scene
assert.deepEqual(filas.map((f) => [f.id, f.titulo, f.nombre, f.resumen, f.estado, f.meta, f.palabras]), [["a", "Ta", "Ta", "Ana sale", "draft", 100, 3], ["b", "", "Cuatro.", "", undefined, undefined, 1], ["b2", "El alba", "El alba", "Sale el sol", "revised", 50, 2], ["c", "Tc", "Tc", "", undefined, undefined, 0]]);
assert.equal(filasDe(a), filasDe(a));
assert.deepEqual([ls.map((l) => l.ruta), grupoInicial(ls), grupoInicial(ls.slice(0, 1))], [["Parte", "", ""], "capitulo", "parte"]);
const [sola, , doble] = filas;
let r = cambiarFila(libro, sola, { titulo: "Nuevo", resumen: "", estado: "final", meta: 7 }).children[0].children[0];
assert.deepEqual([r.title, r.summary, r.status, r.goal, r.escenas], ["Nuevo", undefined, "final", 7, a.escenas]);
r = cambiarFila(libro, sola, { pov: "leo" }).children[0].children[0];
assert.deepEqual([r.title, r.summary, r.escenas!.a.pov], ["Ta", "Ana sale", "leo"]);
r = cambiarFila(libro, doble, { titulo: "Otro", estado: undefined, meta: 9 }).children[1];
assert.deepEqual([r.title, r.status, r.escenas!.b2], ["Tb", "final", { titulo: "Otro", resumen: "Sale el sol", meta: 9 }]);

// Plots: a scene can be in more than one. To take it out does not delete a beat that has a text
const t1 = { ...nuevaTrama("Amor"), beats: [{ id: "x", texto: "Se ven", escenaId: "b" }, { id: "y", texto: "", escenaId: "b" }, { id: "z", texto: "Fin", escenaId: "borrada" }] }, t2 = nuevaTrama("Mar");
let p: Project = { ...newProject("book", "x"), book: libro, ext: { historia: { tramas: [t1, t2] } } };
p = enTrama(p, doble, t2.id, true);
const de = () => tramasDe(ls, leerHistoria(p.ext).tramas);
assert.deepEqual([...de()].map(([id, l]) => [id, l.map((x) => `${x.trama.nombre} ${x.beats.length}`)]), [["b", ["Amor 2"]], ["b2", ["Mar 1"]]]);
p = enTrama(p, filas[1], t1.id, false);
assert.deepEqual(leerHistoria(p.ext).tramas[0].beats.map((x) => [x.id, x.escenaId]), [["x", undefined], ["z", "borrada"]]);

// Groups and filters
const tramas = [t1, { ...t2, beats: [{ id: "w", texto: "", escenaId: "b2" }] }], ver = (por: Parameters<typeof agrupar>[1], f: Partial<Filtro> = {}) => agrupar(ls, por, { ...SIN_FILTRO, ...f }, cards, tramas).map((g) => `${g.nombre || "-"}: ${g.filas.map((x) => x.id).join(" ")}`);
assert.deepEqual(ver("parte"), ["Parte: a", "Libro: b b2 c"]);
assert.deepEqual(ver("capitulo"), ["Ta: a", "Tb: b b2", "Tc: c"]);
assert.deepEqual(ver("pov"), ["Ana: a", "León: b", "-: b2 c"]);
assert.deepEqual(ver("estado"), ["draft: a", "revised: b2", "-: b c"]);
assert.deepEqual(ver("trama"), ["Amor: b", "Mar: b2", "-: a c"]);
assert.deepEqual([ver("parte", { texto: "leon" }), ver("parte", { texto: "SALE" }), ver("parte", { texto: "se ven" }), ver("parte", { pov: "-" }), ver("parte", { estado: "draft", pov: "ana" }), ver("parte", { etiqueta: "Familia" }), ver("capitulo", { etiqueta: "Costa" }), ver("pov", { texto: "zzz" })],
  [["Libro: b"], ["Parte: a", "Libro: b2"], ["Libro: b"], ["Libro: b2 c"], ["Parte: a"], ["Parte: a", "Libro: b"], ["Ta: a"], []]);
assert.deepEqual(etiquetasDe(cards), ["Costa", "Familia"]);
const partido = { ...libro, children: [cap("0", ""), ...libro.children] };
assert.equal(new Set(agrupar(lugares(partido), "parte", SIN_FILTRO, [], []).map((g) => g.id)).size, 3, "the chapters of the book are in two groups with two ids");
assert.deepEqual([sePuedeOrdenar("parte", SIN_FILTRO), sePuedeOrdenar("pov", SIN_FILTRO), sePuedeOrdenar("capitulo", { ...SIN_FILTRO, texto: "a" })], [true, false, false]);
console.log("escaleta ok");
