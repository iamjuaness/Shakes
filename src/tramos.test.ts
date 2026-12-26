// Run: node src/tramos.test.ts
import assert from "node:assert/strict";
import { cambiarEscena, conIds, nombreCompleto, nombreTramo, tramoDe, tramos, tramosDe } from "./tramos.ts";
import { mismoArbol, type Node } from "./tree.ts";
import { toMarkdown } from "./markdown.ts";

const cap = (content: string, mas: Partial<Node> = {}): Node => ({ id: "c", kind: "chapter", title: "Uno", content, children: [], ...mas });

// Ids: they come from the chapter and the position, they do not repeat, and the ones that are there stay
assert.equal(conIds("<p>a</p>", { id: "c" }), "<p>a</p>");
const dos = conIds('<p>a</p><hr><p>b</p><hr class="x"><p>c</p>', { id: "c" });
assert.equal(dos, '<p>a</p><hr data-escena="c~1"><p>b</p><hr data-escena="c~2" class="x"><p>c</p>');
assert.equal(conIds(dos, { id: "c" }), dos, "la segunda vez no cambia nada");
assert.equal(conIds('<hr data-escena="c~1"><hr><hr data-escena="c~1"><hr data-escena="c">', { id: "c" }), '<hr data-escena="c~1"><hr data-escena="c~2"><hr data-escena="c~3"><hr data-escena="c~4">');
assert.equal(conIds("<hr data-salto>", { id: "c" }), "<hr data-salto>", "un salto de página no es un corte");

// The first scene uses the id of the chapter; `inicial` changes it
const c = cap('<p>Era de noche en el faro del norte.</p><hr data-escena="s2"><p>Amaneció.</p><hr data-salto><p>Fin.</p>', { escenas: { s2: { titulo: "El alba" }, vieja: { titulo: "x" } } });
const ts = tramos(c);
assert.deepEqual(ts.map((x) => [x.id, x.indice, x.html]), [["c", 0, "<p>Era de noche en el faro del norte.</p>"], ["s2", 1, "<p>Amaneció.</p><hr data-salto><p>Fin.</p>"]]);
assert.deepEqual(ts.map(nombreTramo), ["Era de noche en el faro del…", "El alba"]);
assert.equal(tramos(c), ts, "el mismo capítulo no se calcula dos veces");
assert.equal(tramos({ ...c, inicial: "s1" })[0].id, "s1");
assert.deepEqual(tramos(cap("")).map((x) => [x.id, x.html]), [["c", ""]], "un capítulo vacío es una escena");
assert.equal(tramos(cap('<p>a</p><hr data-escena="s2" data-rp="del:r1"><p>b</p>')).length, 1, "un corte borrado en la revisión no separa escenas");

const libro: Node = { id: "l", kind: "book", title: "L", children: [c, cap("<p>x</p>", { id: "d", title: "Dos" })] };
assert.deepEqual(tramosDe(libro).map((x) => x.id), ["c", "s2", "d"]);
assert.deepEqual([tramoDe(libro, "s2")?.capId, tramoDe({ ...libro, children: [{ ...c, inicial: "s1" }] }, "c")?.id, tramoDe(libro, "nada")], ["c", "s1", undefined]);
assert.deepEqual([nombreCompleto(c, ts[1]), nombreCompleto(libro.children[1], tramos(libro.children[1])[0])], ["Uno · El alba", "Dos"]);

// Data of a scene
const e = cambiarEscena(c, { pov: "ana", fecha: { año: 1810 } }, "s2");
assert.deepEqual(e.escenas!.s2, { titulo: "El alba", fecha: { año: 1810 }, pov: "ana" });
assert.ok(!("escenas" in cambiarEscena(cambiarEscena(cap("<p>a</p>"), { notas: "x" }), { notas: " " })), "sin datos no hay `escenas`");

// The tree on the left: other words in the middle of a scene do not draw it again; another cut or another title does
assert.ok(mismoArbol(libro, { ...libro, children: [{ ...c, content: c.content!.replace("Fin", "Final") }, libro.children[1]] }));
assert.ok(!mismoArbol(libro, { ...libro, children: [{ ...c, content: c.content + "<hr><p>y</p>" }, libro.children[1]] }));
assert.ok(!mismoArbol(libro, { ...libro, children: [cambiarEscena(c, { titulo: "Otro" }, "s2"), libro.children[1]] }));
assert.ok(toMarkdown(libro).includes("\n\n* * *\n\nAmaneció."), "la exportación ignora el identificador");
console.log("tramos ok");
