// Ejecutar: node src/bloques.test.ts
import assert from "node:assert/strict";
import { bloquesDe, dichoEn, editar } from "./bloques.ts";
import { textoDe } from "./texto.ts";
import { coincidencias, newProject, patron, replaceAll, scenes, update, type BuscarOpc } from "./tree.ts";

const textos = (h: string) => bloquesDe(h).map((b) => b.texto);
assert.deepEqual(textos('<h2>Uno</h2><p>a<br>b</p><hr data-escena="x"><p></p><ul><li><p>c</p></li><li><p>d</p><ol><li><p>e</p></li></ol></li></ul><p>f</p>'), ["Uno", "a\nb", "", "c", "d", "e", "f"]);
assert.deepEqual(textos("<table><tbody><tr><td><p>a</p><p>b</p></td><td><p></p></td></tr></tbody></table><blockquote><p>c</p></blockquote>"), ["a", "b", "", "c"]);
assert.deepEqual(textos("suelto"), ["suelto"], "un texto sin etiquetas");
assert.deepEqual(textos("<ul><li>a</li><li>b</li></ul>"), ["a", "b"], "una lista antigua, sin párrafos");
assert.deepEqual(textos('<p>a <del data-r="1">no</del>b</p><p data-rp="1:del:x">c</p><p>d</p>'), ["a bc", "d"], "un salto borrado une los dos párrafos");
assert.deepEqual(bloquesDe("<pre><code>x  y</code></pre><p>&lt;b&gt;&nbsp;z</p>"), [{ texto: "x  y", codigo: true }, { texto: "<b>\u00a0z", codigo: false }]);

// The changes: order, insertion, end of the block, entities, and formats inside.
assert.deepEqual(editar("<p>uno dos</p><p>tres</p>", (_, n) => (n ? [{ ini: 4, fin: 4, por: "!" }] : [{ ini: 0, fin: 3, por: "a&b" }, { ini: 4, fin: 7, por: "" }])), ["<p>a&amp;b </p><p>tres!</p>", 3]);
assert.deepEqual(editar("<p>uno</p>", () => []), ["<p>uno</p>", 0]);
assert.equal(editar("<p>a<br>b</p>", () => [{ ini: 1, fin: 2, por: " " }])[0], "<p>a b</p>", "un salto de línea también se cambia");

// EDI-03: the number of results and the number of changes are always the same, and the text is the one that a simple replacement gives.
let semilla = 7;
const azar = (n: number) => (semilla = (semilla * 48271) % 2147483647) % n;
const LETRAS = ["a", "b", "ab", " ", "&amp;", "é", "<br>", "&nbsp;", "\u00ad"], ENVUELVE = [["<em>", "</em>"], ["<strong>", "</strong>"], ['<span data-c="k">', "</span>"], ['<del data-r="1">', "</del>"], ['<ins data-r="2">', "</ins>"]];
const trozo = (): string => { let s = ""; for (let i = 1 + azar(6); i--; ) { const x = LETRAS[azar(LETRAS.length)]; if (azar(3)) s += x; else { const [a, b] = ENVUELVE[azar(ENVUELVE.length)]; s += a + x + b; } } return s; };
const parrafo = () => `<p${azar(5) ? "" : ' data-rp="3:del:x"'}>${trozo()}</p>`;
const base = newProject().book, cap = scenes(base)[0].scene.id;
for (let k = 0; k < 3000; k++) {
  const html = Array.from({ length: 1 + azar(4) }, () => (azar(6) ? parrafo() : azar(2) ? "<hr>" : `<ul><li>${parrafo()}</li></ul>`)).join("");
  const libro = update(base, cap, (n) => ({ ...n, content: html })), q = ["a", "ab", "b a", "&", "é"][azar(5)], o: BuscarOpc = [{}, { palabra: true }, { regex: true }][azar(3)];
  const n = coincidencias(libro, q, o, Infinity).length, [nuevo, m] = replaceAll(libro, q, "X", o), salida = scenes(nuevo)[0].scene.content!;
  assert.equal(m, n, `${html} · ${q}`);
  assert.deepEqual(textos(salida), textos(html).map((s) => s.replace(patron(q, o)!, "X")), `${html} · ${q} · ${salida}`);
  if (n) assert.equal(coincidencias(replaceAll(libro, q, "X", o, () => ({ del: "d", ins: "i" }))[0], "X").length, n, "con el registro encendido");
}

// The search does not see the characters that are not on the screen, and it finds the two ways to write an accent (EDI-12).
const con = (html: string) => update(base, cap, (n) => ({ ...n, content: html })), halla = (html: string, q: string, o: BuscarOpc = {}) => coincidencias(con(html), q, o).map((c) => c.texto);
assert.deepEqual(halla("<p>cama\u00adrera y cama\u200brera</p>", "camarera"), ["cama\u00adrera", "cama\u200brera"]);
assert.equal(halla("<p>José</p>", "Jose\u0301").length, 1);
assert.equal(halla("<p>José</p>", "\u200b").length, 0, "solo caracteres ocultos: no hay nada que buscar");

// EDI-14: regular expression, groups, a part of the chapter, and dialogue or narration
assert.deepEqual(halla("<p>Ana, 12 y 340</p>", "\\d+", { regex: true }), ["12", "340"]);
assert.throws(() => patron("(", { regex: true }), SyntaxError);
assert.deepEqual(replaceAll(con("<p>Pérez, Ana</p>"), "(\\S+), (\\S+)", "$2 $1 $$ $& $9", { regex: true })[1], 1);
assert.equal(textoDe(scenes(replaceAll(con("<p>Pérez, Ana</p>"), "(\\S+), (\\S+)", "$2 $1 $$ $& $9", { regex: true })[0])[0].scene.content).trim(), "Ana Pérez $ Pérez, Ana $9");
assert.equal(textoDe(scenes(replaceAll(con("<p>a</p>"), "a", "$1 $&")[0])[0].scene.content).trim(), "$1 $&", "sin expresión, el signo es una letra más");
assert.equal(halla("<p>a a a</p><p>a a</p>", "a", { rango: { ini: [0, 2], fin: [1, 1] } }).length, 3);
assert.equal(halla("<p>a</p>", "a", { solo: "otro" }).length, 0);
const dicho = (s: string) => dichoEn(s).map(([a, b]) => s.slice(a, b));
assert.deepEqual(dicho("—Ven —dijo Ana—. Es tarde."), ["Ven ", ". Es tarde."]);
assert.deepEqual(dicho("-Ven aquí -dijo Ana-. El bien-estar."), ["Ven aquí ", ". El bien-estar."]);
assert.deepEqual(dicho("Dijo «ven» y “ya” se fue."), ["«ven»", "“ya”"]);
assert.deepEqual(dicho("Solo narración."), []);
assert.deepEqual(halla("<p>—Ven —dijo Ven—.</p><p>Ven.</p>", "Ven", { en: "dialogo" }).length, 1);
assert.deepEqual(halla("<p>—Ven —dijo Ven—.</p><p>Ven.</p>", "Ven", { en: "narracion" }).length, 2);
console.log("bloques ok");
