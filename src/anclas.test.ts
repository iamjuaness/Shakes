// Run: node src/anclas.test.ts
import assert from "node:assert/strict";
import { absorberNotas, ancla, anclado, anclar, anclarLibro, quitarAncla, sinAncla } from "./anclas.ts";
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

// UNI-04: the margin notes of 2.x are comments
{
  const nota = (texto: string, dentro: string) => `<span data-nota="${texto}" class="nota" title="${texto}">${dentro}</span>`, ahora = "2026-12-23T10:00:00Z";
  const uno = `<p>Ana ${nota("Revisar &quot;esto&quot; &amp; > lo otro", "dudó")} al ${nota("larga", "entrar ")}<strong>${nota("larga", "en la ")}</strong>${nota("larga", 'casa<span data-pie="n"></span>')}.</p>`;
  const dos = `<p>x ${nota("dos párrafos", "fin")}</p><p>${nota("dos párrafos", "inicio")} y ${nota("dos párrafos", "aparte")} ${nota("", "vacía")} <span data-c="k">c</span></p>`;
  const p = { book: { ...libro, meta: { author: "Eva" }, children: [cap("c1", uno), cap("c2", dos), cap("c3", h)] }, ext: { comentarios: [{ id: "k", cap: "c2", cita: "c", texto: "de antes", autor: "", fecha: "" }], otra: 1 } as Record<string, any> };
  const q = absorberNotas(p, ahora), cs = q.ext.comentarios, [c1, c2, c3] = q.book.children;
  assert.deepEqual(cs.slice(1).map((c: any) => [c.cap, c.cita, c.texto, c.autor, c.fecha]), [["c1", "dudó", 'Revisar "esto" & > lo otro', "Eva", ahora], ["c1", "entrar en la casa", "larga", "Eva", ahora], ["c2", "fin\ninicio", "dos párrafos", "Eva", ahora], ["c2", "aparte", "dos párrafos", "Eva", ahora]]);
  assert.ok(!/data-nota|class="nota"/.test(c1.content! + c2.content) && c3 === p.book.children[2]);
  assert.deepEqual([textoDe(c1.content), textoDe(c2.content)], ['Ana dudó al entrar en la casa.\n', textoDe(dos)], "el texto no cambia");
  assert.ok(cs.every((c: any) => anclado(c.cap === "c1" ? c1.content : c2.content, c.id)) && c1.content!.match(/data-c=/g)!.length === 4 && c1.content!.includes('casa<span data-pie="n"></span></span>.</p>'));
  assert.deepEqual([c1, c2].map((c) => c.content!.match(/<span/g)!.length === c.content!.match(/<\/span>/g)!.length), [true, true]);
  assert.ok(q.ext.otra === 1 && q.ext.migrado.notas === ahora && q.ext.legado.notas.length === 4);
  assert.equal(absorberNotas(q, "otra"), q, "the second time does nothing");
  // A version with a note that is already a comment: the same comment, and not another one
  const r = absorberNotas({ ...q, book: { ...q.book, children: [cap("c1", uno)] } }, ahora);
  assert.equal(r.ext.comentarios.length, cs.length);
  assert.ok(anclado(r.book.children[0].content, cs[1].id));
}
console.log("anclas ok");
