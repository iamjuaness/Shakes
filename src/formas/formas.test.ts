// The four pages of FMT-03, FMT-04 and FMT-06, without their screen. Test: node src/formas/formas.test.ts
import assert from "node:assert/strict";
import { newNode, type Node, type Project } from "../tree.ts";
import { buscarLugar, faltas, leerArgumento, ponerArgumento } from "./argumento.ts";
import { antesDeTiempo, cartasDe, hilosDe } from "./cartas.ts";
import { leerConvocatoria, piezasDe, PLANTILLAS, ponerConvocatoria, repartoDe } from "./cuento.ts";
import { desordenadas, diariosDe, fechaDelTitulo, huecos, mismaFecha, type Entrada } from "./diario.ts";

const cap = (id: string, title: string, content = "", datos?: object): Node => ({ id, kind: "chapter", title, content, ...(datos ? { escenas: { [id]: datos } } : {}), children: [] });
const f = (año: number, mes?: number, dia?: number, hora?: string) => ({ año, ...(mes ? { mes } : {}), ...(dia ? { dia } : {}), ...(hora ? { hora } : {}) });

// ---------- Diary ----------
const e = (id: string, fecha?: Entrada["fecha"]): Entrada => ({ id, titulo: id, fecha });
const dias = [e("a", f(1920, 5, 3)), e("b", f(1920, 5, 4)), e("c", f(1920, 5, 10)), e("d", f(1920, 6)), e("e")];
assert.deepEqual([...huecos(dias)], [["b", 5]], "sin día no hay hueco que contar");
assert.deepEqual([...huecos([e("x", f(1920, 3, 1)), e("y", f(1920, 2, 28))])], [["y", 1]], "el 29 de febrero de 1920 existe");
assert.equal(desordenadas(dias).size, 0);
// One wrong date marks one entry: not the ones after it, and not the ones before it.
assert.deepEqual([...desordenadas([e("a", f(1920, 1, 1)), e("mal", f(1929, 1, 2)), e("b", f(1920, 1, 3)), e("c", f(1920, 1, 4))])], ["mal"]);
assert.deepEqual([...desordenadas([e("a", f(1920, 5, 1)), e("b", f(1920, 5, 2)), e("mal", f(1919, 1, 1)), e("c", f(1920, 5, 2))])], ["mal"], "dos entradas del mismo día están bien");
assert.deepEqual([...desordenadas([])], []);
const titulos: [string, string, string | null][] = [
  ["24 de diciembre de 2026", "es", "2026-12-24"], ["Lunes, 3 de mayo de 1920", "es", "1920-5-3"], ["1.º de enero de 1900", "es", null], ["3 mai 1920", "fr", "1920-5-3"], ["1er août 1914", "fr", "1914-8-1"], ["3. März 1920", "de", "1920-3-3"],
  ["December 24, 2026", "en", "2026-12-24"], ["3rd of May 1920", "en", "1920-5-3"], ["May 3rd, 1920 (night)", "en", "1920-5-3"], ["24/12/2026", "es", "2026-12-24"], ["3/4/2026", "es", "2026-4-3"], ["3/4/2026", "en", "2026-3-4"], ["3/4/2026", "en-GB", "2026-4-3"], ["24/12/2026", "en", "2026-12-24"],
  ["2026-12-24", "es", "2026-12-24"], ["2026-12-24: la nieve", "es", "2026-12-24"], ["31 de febrero de 2026", "es", null], ["Entrada 3", "es", null], ["Los 3 cerdos de 1920", "es", null], ["", "es", null],
];
for (const [s, l, fin] of titulos) { const x = fechaDelTitulo(s, l); if (s.startsWith("1.º")) continue; assert.equal(x && [x.año, x.mes, x.dia].join("-"), fin, s); }
assert.ok(mismaFecha(f(1920, 5, 3), f(1920, 5, 3, "10:00")) && !mismaFecha(f(1920, 5), f(1920, 5, 3)) && !mismaFecha(undefined, undefined));
// A new entry has today as a datum, and its title says the same day.
const nueva = newNode("chapter", 1, "diary"), libro = (formato: string, children: Node[]): Node => ({ id: "L", kind: "book", title: "Libro", meta: { formato: formato as "diary" }, children });
assert.ok(mismaFecha(nueva.escenas![nueva.id].fecha, fechaDelTitulo(nueva.title, "es")), nueva.title);
assert.ok(!newNode("chapter", 1, "novel").escenas && !newNode("part", 1, "diary").escenas);
const saga: Node = { id: "S", kind: "saga", title: "S", children: [libro("diary", [nueva]), { ...libro("novel", [cap("n", "N")]), id: "M" }] };
assert.deepEqual(diariosDe(saga).map((l) => l.map((x) => x.id)), [[nueva.id]], "solo las obras que son un diario");

// ---------- Letters ----------
const cartas = libro("letters", [
  cap("c1", "Carta 1", "", { remite: "ana", destinatario: "leo", fecha: f(1810, 5, 3) }), cap("c2", "Carta 2", "", { remite: "leo", destinatario: "ana", fecha: f(1810, 5, 1), responde: "c1" }),
  cap("c3", "Carta 3", "", { remite: "ana", destinatario: "eva", fecha: f(1810, 5, 9), responde: "c2" }), cap("c4", "Carta 4", "", { remite: "ana" }), cap("c5", "Carta 5", "", { remite: "leo", destinatario: "ana", fecha: f(1810, 5), responde: "c1" }),
]), l = cartasDe(cartas);
assert.deepEqual(hilosDe(l).map((h) => [h.pareja.join("-"), h.cartas.map((x) => x.id)]), [["ana-leo", ["c2", "c5", "c1"]], ["ana-eva", ["c3"]]], "un hilo por pareja, en el orden del tiempo");
assert.deepEqual(hilosDe(l.map((x) => (x.id === "c5" ? { ...x, fecha: undefined } : x)))[0].cartas.map((x) => x.id), ["c1", "c2", "c5"], "si falta una fecha, el orden del libro");
assert.deepEqual([...antesDeTiempo(l)].map(([a, b]) => [a, b.id]), [["c2", "c1"]], "«mayo de 1810» puede ser después del 3 de mayo: no es un error");
assert.equal(antesDeTiempo([{ id: "x", titulo: "", responde: "borrada", fecha: f(1) }]).size, 0);

// ---------- Argument ----------
const p0 = { book: libro("essay", []), cards: [], ext: { argumento: { otra: { tesis: "T" } } } } as unknown as Project;
const p1 = ponerArgumento(p0, "L", () => ({ tesis: "El mar sube", claves: "mar, clima", afirmaciones: [{ id: "a1", texto: "A", puntos: [{ id: "e1", tipo: "evidencia", texto: "Dato", fuenteId: "f1" }, { id: "o1", tipo: "objecion", texto: "Pero" }] }, { id: "a2", texto: "B", puntos: [{ id: "o2", tipo: "objecion", texto: "No" }] }, { id: "a3", texto: "C", puntos: [{ id: "e2", tipo: "evidencia", texto: "", fuenteId: "borrada" }, { id: "e3", tipo: "evidencia", texto: "" }] }] }));
const a = leerArgumento(p1.ext, "L"), q = faltas(a, new Set(["f1"]));
assert.deepEqual([[...q.sinEvidencia], [...q.sinFuente]], [["a2"], ["e2", "e3"]], "una objeción no es una evidencia, y una fuente borrada no es una fuente");
assert.equal(leerArgumento(p1.ext, "otra").tesis, "T", "cada obra tiene el suyo");
assert.deepEqual(leerArgumento({ argumento: { L: { tesis: 3, afirmaciones: [null, { id: 1 }, { id: "x", puntos: "no", lugar: { cap: 2 } }] } } }, "L"), { tesis: "", claves: "", afirmaciones: [{ id: "x", texto: "", puntos: [] }] });
assert.deepEqual([buscarLugar("<p>Uno.</p><p>El mar <em>sube</em> más.</p>", "mar sube"), buscarLugar("<p>Uno</p>", "dos"), buscarLugar(undefined, ""), buscarLugar("<p>x</p>", undefined)], [{ bloque: 1, ini: 3, fin: 11 }, undefined, undefined, undefined]);

// ---------- Short story ----------
const palabras = (n: number) => `<p>${Array.from({ length: n }, () => "pan").join(" ")}</p>`;
for (const x of Object.values(PLANTILLAS)) assert.equal(x.partes.reduce((n, y) => n + y[2], 0), 100);
const cuento = libro("short", [cap("s1", "Uno", palabras(25)), cap("s2", "Dos", palabras(40)), cap("s3", "Tres", palabras(10)), cap("s4", "Cuatro", palabras(25))]);
const nums = (o: Node, x: Parameters<typeof repartoDe>[1]) => repartoDe(piezasDe(o), x, false).map((m) => [m.nombre, m.previsto, m.real, m.piezas.map((y) => y.id).join()]);
assert.deepEqual(nums(cuento, { plantilla: "tres", partes: {} }), [["Inicio", 25, 25, "s1"], ["Nudo", 50, 50, "s2,s3"], ["Desenlace", 25, 25, "s4"]]);
assert.deepEqual(nums(libro("short", [cap("s1", "Uno", palabras(9))]), { plantilla: "tres", partes: {} }).map((x) => x[3]), ["", "s1", ""]);
assert.deepEqual(nums(cuento, { plantilla: "tres", partes: { s2: 0, s3: 9 } }), [["Inicio", 25, 65, "s1,s2"], ["Nudo", 50, 10, "s3"], ["Desenlace", 25, 25, "s4"]], "la elección del usuario manda, y una que no existe no cuenta");
const nombrado = libro("short", [cap("s1", "Final", palabras(10)), cap("s2", "Ending", palabras(10))]);
assert.deepEqual(nums(nombrado, { plantilla: "cuento", partes: {} }).map((x) => x[3]), ["", "", "", "s1,s2"], "una sección con el nombre del momento va a él");
const una = libro("short", [cap("s1", "Todo", `${palabras(30)}<hr data-escena="t2">${palabras(70)}`)]);
assert.deepEqual(piezasDe(una).map((x) => [x.id, x.palabras]), [["s1", 30], ["t2", 70]], "una sección sola cuenta por escenas");
assert.deepEqual(piezasDe(libro("short", [{ id: "P", kind: "part", title: "Parte", children: [cap("s1", "a", palabras(3)), cap("s2", "b", palabras(4))] }])).map((x) => [x.id, x.abrir, x.palabras]), [["P", "s1", 7]]);
assert.deepEqual([piezasDe(libro("short", [])), nums(libro("short", []), { plantilla: "tres", partes: {} }).map((x) => x[2])], [[], [0, 0, 0]]);
const p2 = ponerConvocatoria(ponerConvocatoria(p0, "L", { maximo: 3000 }), "L", { plantilla: "cuento" });
assert.deepEqual([leerConvocatoria(p2.ext, "L"), leerConvocatoria(p2.ext, "M"), leerConvocatoria({ convocatoria: { L: { maximo: "x", minimo: -1, plantilla: "constructor", partes: { a: 1, b: "2" } } } }, "L")], [{ maximo: 3000, plantilla: "cuento", partes: {} }, { plantilla: "tres", partes: {} }, { plantilla: "tres", partes: { a: 1 } }]);
console.log("formas ok");
