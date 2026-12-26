import assert from "node:assert/strict";
import { citadasDe, conInvestigacion, doiDe, filtrar, isbnDe, leerFuentes, leerNotas, partesFecha, repetidas, resumenDe, usosDe, yaEsta, type Fuente } from "./fuentes.ts";
import type { Node } from "../tree.ts";

// What comes from a file is made safe, and the text of the user stays.
const ext = { fuentes: [{ id: "a", tipo: "raro", titulo: 7, autores: [{ apellido: "Marín", nombre: "" }, "x", { apellido: "Vega", rol: "traductor" }], fecha: 2019, etiquetas: ["mar", 3, ""] }, null, "x", { titulo: "Sin id" }], notasInv: [{ id: "n", tipo: "cita", texto: "Hola", capitulos: "x" }] };
assert.deepEqual(leerFuentes(ext), [{ id: "a", tipo: "otro", titulo: "7", fecha: "2019", etiquetas: ["mar", "3"], autores: [{ apellido: "Marín" }, { apellido: "Vega", rol: "traductor" }] }, { id: "1", tipo: "otro", titulo: "Sin id", autores: [] }]);
assert.deepEqual(leerNotas(ext), [{ id: "n", tipo: "cita", texto: "Hola", capitulos: [] }]);
assert.equal(leerFuentes(ext), leerFuentes(ext), "la misma lista para los mismos datos");
assert.deepEqual([leerFuentes(undefined), leerFuentes({ fuentes: {} })], [[], []]);

assert.deepEqual(["2024", "2024-05", "2024-05-31", "c. 1850", "2024-13", "-44"].map(partesFecha), [{ a: "2024" }, { a: "2024", m: 5 }, { a: "2024", m: 5, d: 31 }, { a: "c. 1850" }, { a: "2024-13" }, { a: "-44" }]);
assert.deepEqual([doiDe("https://doi.org/10.1234/Rm.45."), doiDe("doi:10.1000/x(1)2"), doiDe("nada"), isbnDe("84-376-0494-X"), isbnDe("978-84-376-0494-7"), isbnDe("123")], ["10.1234/Rm.45", "10.1000/x(1)2", "", "978843760494", "978843760494", ""]);

const f = (id: string, x: Partial<Fuente>): Fuente => ({ id, tipo: "libro", titulo: id, autores: [], ...x });
const fs = [f("a", { doi: "10.1000/AB", titulo: "Zeta", autores: [{ apellido: "Ávila" }], fecha: "2001" }), f("b", { doi: "https://doi.org/10.1000/ab", titulo: "Alfa", autores: [{ apellido: "Zorro" }], fecha: "1990", etiquetas: ["mar"] }), f("c", { isbn: "8437604940", tipo: "libro" }), f("d", { isbn: "978-84-376-0494-7" }), f("e", { isbn: "978-84-376-0494-7", tipo: "capitulo" })];
assert.deepEqual([...repetidas(fs)], [["a", ["b"]], ["b", ["a"]], ["c", ["d"]], ["d", ["c"]]], "el mismo DOI o ISBN; el capítulo de un libro no es una copia del libro");
assert.ok(yaEsta(fs, f("n", { titulo: "zeta", autores: [{ apellido: "Avila" }], fecha: "2001" })) && yaEsta(fs, f("n", { doi: "10.1000/ab" })) && !yaEsta(fs, f("n", { titulo: "Zeta", fecha: "2002" })));
assert.deepEqual(filtrar(fs.slice(0, 2), {}).map((x) => x.id), ["a", "b"]);
assert.deepEqual([filtrar(fs.slice(0, 2), { orden: "titulo" }), filtrar(fs.slice(0, 2), { orden: "fecha" }), filtrar(fs, { q: "avila zeta" }), filtrar(fs, { etiqueta: "mar" }), filtrar(fs, { tipo: "capitulo" })].map((x) => x.map((y) => y.id).join("")), ["ba", "ba", "a", "b", "e"]);
assert.deepEqual([resumenDe(fs[0]), resumenDe(f("x", { fecha: "2020-01", autores: [{ apellido: "A" }, { apellido: "B" }, { apellido: "C" }] }))], ["Ávila 2001", "A et al. 2020"]);

const cita = (id: string) => `<cite data-f="${id}" data-p="3"></cite>`, cap = (id: string, content: string): Node => ({ id, kind: "chapter", title: id, content, children: [] });
const book: Node = { id: "l", kind: "book", title: "L", children: [cap("1", `<p>x ${cita("a")} y ${cita("b")}</p>`), cap("2", `<p>${cita("a")}<span data-cambio="b">${cita("c")}</span></p>`)] };
assert.deepEqual(citadasDe(book).slice(0, 3), ["a", "b", "a"]);
assert.deepEqual([usosDe(book).get("a")!.n, usosDe(book).get("a")!.caps.map((n) => n.id)], [2, ["1", "2"]]);
assert.deepEqual([conInvestigacion("essay", {}), conInvestigacion("poetry", {}), conInvestigacion("poetry", ext), conInvestigacion(undefined, undefined)], [true, false, true, true]);
console.log("fuentes: todas las comprobaciones pasan");
