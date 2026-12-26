// Run: node src/indice.test.ts
import assert from "node:assert/strict";
import { marcarEntradas, propuestas } from "./indice.ts";
import type { Card, Node } from "./tree.ts";

const html = '<p>Ana vio a <em>Ana Gil</em> &amp; al Sol. Anabel no.</p><p>El sol.<br>Quinqué, quinqué.</p><p><span data-idx="Ana">Ana</span> otra vez.</p><ul><li><p>R&amp;D y Ana</p></li></ul>';
const libro: Node = { id: "b", kind: "book", title: "B", children: [{ id: "a", kind: "chapter", title: "1", content: html, children: [] }, { id: "c", kind: "chapter", title: "2", content: "<p>Nadie.</p>", children: [] }] };
const ficha = (name: string, alias = ""): Card => ({ id: name, type: "character", name, notes: "", alias });
const ps = propuestas(libro, [ficha("Ana", "Ana Gil"), ficha("Sol"), ficha("R&D"), ficha("Marta")], [{ texto: "quinqué" }]);
assert.deepEqual(ps.map((x) => [x.entrada, x.n]), [["Ana", 2], ["Sol", 1], ["R&D", 1], ["quinqué", 1]], "one for each paragraph, with the capitals, and not where the mark is");
const con = marcarEntradas(libro, libro, ps), sale = con.children[0].content!;
assert.ok(sale.startsWith('<p><span data-idx="Ana">Ana</span> vio a <em>Ana Gil</em> &amp; al <span data-idx="Sol">Sol</span>. Anabel no.</p><p>El sol.<br><span data-idx="quinqué">Quinqué</span>, quinqué.</p>'), sale);
assert.ok(sale.endsWith('<span data-idx="R&amp;D">R&amp;D</span> y <span data-idx="Ana">Ana</span></p></li></ul>'), sale);
assert.ok(con.children[1] === libro.children[1] && propuestas(con, [ficha("Ana", "Ana Gil")], []).length === 0 && marcarEntradas(con, con, ps) === con, "the second time, nothing");
assert.equal(sale.replace(/<span data-idx="[^"]*">|<\/span>/g, ""), html.replace(/<span data-idx="[^"]*">|<\/span>/g, ""), "the words do not change");
console.log("indice ok");
