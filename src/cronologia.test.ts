// Run: node src/cronologia.test.ts
import assert from "node:assert/strict";
import { aMarkdown, enOrden, eraDe, leerCrono, ponerCrono, porEra, sucesos } from "./cronologia.ts";
import { newProject } from "./tree.ts";

assert.deepEqual(leerCrono(undefined), { antes: "", despues: "", eras: [], hechos: [] });
assert.deepEqual(leerCrono({ cronologia: { hechos: [null, { id: "a" }, { id: "b", año: 3 }], eras: "no", calendario: { meses: [{ nombre: "x", dias: 0 }] } } }), { antes: "", despues: "", eras: [], hechos: [{ id: "b", año: 3, titulo: "", texto: "", fichas: [] }] });

let p = newProject("book", "Novela");
const [a, b] = p.book.children;
p = { ...p, book: { ...p.book, children: [
  { ...a, title: "Uno", content: '<p>Hoy.</p><hr data-escena="s2"><p>Hace años.</p>', escenas: { [a.id]: { fecha: { año: 1810, mes: 5 } }, s2: { titulo: "Recuerdo", fecha: { año: 1790 } } } }, { ...(b ?? a), id: "sin", title: "Dos", content: "" }] },
  ext: { historia: { eventos: [{ id: "ev", titulo: "La boda", fecha: { año: 1810, mes: 4, dia: 2 }, escenaId: "s2", fichas: [] }] }, otro: 1 } };
// The facts of the tool have only a year. What this version does not know stays in the file.
p = ponerCrono({ ...p, ext: { ...p.ext, cronologia: { futuro: 7 } } }, { antes: "a. C.", despues: "d. C.", eras: [{ id: "e1", nombre: "Antigua", desde: -500, hasta: 1800 }, { id: "e2", nombre: "Guerra", desde: 1785, hasta: 1795 }], hechos: [{ id: "h", año: -120, titulo: "El faro", texto: "Se funda.", fichas: ["ana", "x"] }] });
assert.deepEqual([p.ext!.cronologia.futuro, p.ext!.otro], [7, 1]);
const c = leerCrono(p.ext), todo = sucesos(p.book, p.ext), l = enOrden(todo, c.calendario);
assert.deepEqual(todo.map((x) => x.titulo), ["Uno · Hoy.", "Uno · Recuerdo", "Dos", "La boda", "El faro"]);
assert.deepEqual(l.map((x) => x.titulo), ["El faro", "Uno · Recuerdo", "La boda", "Uno · Hoy.", "Dos"]);
assert.equal(eraDe(1790, c.eras)?.nombre, "Guerra");
assert.deepEqual(porEra(l, c.eras).map((g) => [g.era?.nombre, g.lista.length]), [["Antigua", 1], ["Guerra", 1], [undefined, 2]]);
assert.equal(aMarkdown("Tiempo", todo, c, "es", (id) => (id === "ana" ? "Ana" : undefined)), `# Tiempo

## Antigua (500 a. C. – 1800 d. C.)

- **120 a. C.** · El faro: Se funda. _(Ana)_

## Guerra (1785 d. C. – 1795 d. C.)

- **1790 d. C.** · Uno · Recuerdo

- **2 de abril de 1810 d. C.** · La boda
- **mayo de 1810 d. C.** · Uno · Hoy.
`);
console.log("cronologia ok");
