// Run: node src/anclas.test.ts
import assert from "node:assert/strict";
import { ancla, anclado, anclar, anclarLibro, quitarAncla, sinAncla } from "./anclas.ts";
import { textoDe } from "./texto.ts";
import type { Node } from "./tree.ts";

const h = "<p>El <em>cuchillo</em> &amp; la vela.</p><p>Se detuvo.</p>";
assert.equal(anclar(h, [{ id: "a", cita: "cuchillo &" }]), '<p>El <em><span data-c="a">cuchillo</span></em><span data-c="a"> &amp;</span> la vela.</p><p>Se detuvo.</p>');
const varios = anclar(h, [{ id: "a", cita: "la vela. Se" }, { id: "b", cita: "vela" }, { id: "c", cita: "no está" }, { id: "d", cita: "" }]);
assert.equal(varios, '<p>El <em>cuchillo</em> &amp; <span data-c="a">la </span><span data-c="a"><span data-c="b">vela</span></span><span data-c="a">.</span></p><p><span data-c="a">Se</span> detuvo.</p>');
assert.equal(textoDe(varios), textoDe(h), "la marca no cambia el texto");
assert.equal(anclar(varios, [{ id: "a", cita: "Se" }]), varios, "un comentario tiene una sola ancla");
assert.equal(quitarAncla(quitarAncla(varios, "a"), "b"), h);
assert.deepEqual([anclado(varios, "a"), anclado(varios, "c"), sinAncla({ id: "c", cap: "", cita: "no está" }, varios), sinAncla({ id: "d", cap: "", cita: "" }, varios)], [true, false, true, false]);
// The id of a reader can have any character
const raro = 'beta:Ana "la" <b>:1';
assert.ok(anclado(anclar(h, [{ id: raro, cita: "vela" }]), raro) && !/["<>& ]/.test(ancla(raro)));
// An old quote has U+FFFC where the text has a line break
assert.ok(anclado(anclar("<p>uno<br>dos</p>", [{ id: "a", cita: "uno\ufffcdos" }]), "a"));

const cap = (id: string, content: string): Node => ({ id, kind: "chapter", title: id, content, children: [] });
const libro: Node = { id: "l", kind: "book", title: "L", children: [cap("c1", h), cap("c2", h)] };
const con = anclarLibro(libro, [{ id: "a", cap: "c2", cita: "vela" }, { id: "b", cap: "nadie", cita: "vela" }]);
assert.ok(con.children[0] === libro.children[0] && anclado(con.children[1].content, "a"));
assert.equal(anclarLibro(libro, [{ id: "a", cap: "c2", cita: "zzz" }]), libro);
console.log("anclas ok");
