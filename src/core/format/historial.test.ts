// Ejecutar: node src/core/format/historial.test.ts
import assert from "node:assert/strict";
import { newProject, snapshot, update } from "../../tree.ts";
import { desempaquetar, empaquetar, unir } from "./historial.ts";

let p = newProject("book", "Novela");
const c = p.book.children[0].id, largo = "<p>" + "palabra ".repeat(5000) + "</p>";
p = { ...p, book: update(p.book, c, (n) => ({ ...n, content: largo })) };
for (let i = 0; i < 20; i++) p = snapshot(p, "v" + i);
const h = empaquetar(p.versions);
assert.equal(h.textos.length, 1, "el texto igual se guarda una vez");
assert.ok(JSON.stringify(h).length < JSON.stringify(p.versions).length / 10);
const vuelta = desempaquetar(structuredClone(h));
assert.deepEqual(JSON.parse(JSON.stringify(vuelta)), JSON.parse(JSON.stringify(p.versions)));
{ // the image of a card is there one time for all the versions
  let q = { ...p, versions: [], cards: [{ id: "f", type: "place" as const, name: "Faro", notes: "", imagen: "data:image/jpeg;base64," + "A".repeat(50000) }] };
  for (let i = 0; i < 20; i++) q = snapshot(q, "v" + i) as typeof q;
  const g = JSON.stringify(empaquetar(q.versions));
  assert.equal(g.split("data:image").length, 2);
  assert.deepEqual(JSON.parse(JSON.stringify(desempaquetar(JSON.parse(g)))), JSON.parse(JSON.stringify(q.versions)));
}
assert.equal(desempaquetar(p.versions), p.versions, "la lista de la 2.x se lee igual");
assert.deepEqual(desempaquetar(undefined), []);
assert.throws(() => desempaquetar({ formato: 2, textos: [], versiones: [] }));

const [a, b] = [{ ...p.versions[0], id: "a", at: "2026-01-02" }, { ...p.versions[0], id: "b", at: "2026-01-03" }];
assert.deepEqual(unir([a], [b, a]).map((v) => v.id), ["b", "a"]);
const propias = [a];
assert.equal(unir(propias, [a]), propias);
console.log("historial ok");
