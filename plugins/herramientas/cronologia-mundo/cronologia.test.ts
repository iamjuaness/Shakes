// node plugins/herramientas/cronologia-mundo/cronologia.test.ts
import assert from "node:assert/strict";
import { VACIA, aMarkdown, eraDe, fecha, porEra } from "./logica.ts";
import type { Crono } from "./logica.ts";

const c: Crono = {
  ...VACIA, antes: "a. F.", despues: "d. F.",
  eras: [{ id: "a", nombre: "Edad antigua", desde: -500, hasta: -1 }, { id: "b", nombre: "Era de la Llama", desde: 0 }, { id: "c", nombre: "Guerra", desde: 100, hasta: 120 }],
  hechos: [
    { id: "3", año: 110, titulo: "Batalla", texto: "", fichas: ["x"] },
    { id: "1", año: -300, titulo: "Fundación", texto: "La ciudad", fichas: [] },
    { id: "2", año: 5, titulo: "Coronación", texto: "", fichas: [] },
    { id: "4", año: -900, titulo: "Mito", texto: "", fichas: [] },
  ],
};
assert.equal(fecha(-300, c), "300 a. F.");
assert.equal(fecha(5, c), "5 d. F.");
assert.equal(fecha(-3, { antes: "", despues: "" }), "-3");
assert.equal(eraDe(110, c.eras)!.id, "c", "la era más concreta gana");
assert.equal(eraDe(130, c.eras)!.id, "b", "era abierta");
assert.equal(eraDe(-900, c.eras), undefined);
const g = porEra(c);
assert.deepEqual(g.map((x) => [x.era?.id, x.hechos.map((h) => h.id)]), [[undefined, ["4"]], ["a", ["1"]], ["b", ["2"]], ["c", ["3"]]]);
const md = aMarkdown("Cronología", c, (id) => (id === "x" ? "Elena" : undefined));
assert.ok(md.includes("## Edad antigua (500 a. F. – 1 a. F.)"));
assert.ok(md.includes("- **300 a. F.** · Fundación: La ciudad"));
assert.ok(md.includes("_(Elena)_"));
console.log("cronología ok");
