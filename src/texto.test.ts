// Ejecutar: node src/texto.test.ts
import assert from "node:assert/strict";
import { contar, mapaDe, textoDe } from "./texto.ts";

const palabras = (h: string) => contar(textoDe(h));
for (const [html, n] of [
  ["in<em>crei</em>ble", 1], ["hola&nbsp;mundo", 2], ["— Hola — dijo", 2], ["<p>uno</p><p>dos</p>", 2], ["", 0], ["<p></p>", 0], ["<p>— … * * *</p>", 0],
  ["<p>uno<br>dos</p>", 2], ["<table><tr><td>uno</td><td>dos</td></tr></table>", 2], ["<ul><li><p>uno</p></li><li><p>dos</p></li></ul>", 2],
  ["<p>uno</p><hr><p>dos</p>", 2], ['<p>nota<span data-pie="una%20nota"></span> fin</p>', 2], ["<p>el 7 de mayo</p>", 4], ["<p>—¿Vienes? —dijo Ana—.</p>", 3],
] as [string, number][]) assert.equal(palabras(html), n, html);

// La expresión rápida de `contar` y la general dan lo mismo en cada carácter que la rápida acepta.
for (let c = 0; c <= 0x206f; c = c === 0x24f ? 0x2000 : c + 1) { const x = String.fromCharCode(c); assert.equal(contar(x), /[\p{L}\p{N}]/u.test(x) ? 1 : 0, `U+${c.toString(16)}`); }
assert.equal(contar("Война и мир — 戦争 e\u0301l"), 5, "otros alfabetos y tildes sueltas");

assert.equal(textoDe("<p>Tom &amp; &quot;Jerry&quot; &#233;&#xE9; &lt;b&gt;</p>"), 'Tom & "Jerry" éé <b>\n');
assert.equal(textoDe("&amp;lt;"), "&lt;", "una entidad se resuelve una sola vez");
assert.equal(textoDe("&#9999999;"), "&#9999999;", "un número fuera de Unicode no lanza un error");
assert.equal(textoDe(undefined), "");

// mapaDe da el mismo texto que textoDe, y cada posición apunta a su carácter o a la pieza de la que sale.
const h = '<p class="a">A<em>na</em> &amp; Lu&nbsp;is</p><p>f\u{1F600}in<br>x&#233;</p>';
const { texto, origen } = mapaDe(h);
assert.equal(texto, textoDe(h));
assert.equal(origen.length, texto.length);
for (let i = 0; i < texto.length; i++) assert.ok(h[origen[i]] === texto[i] || "<&".includes(h[origen[i]]), `posición ${i}`);
assert.equal(h.slice(origen[texto.indexOf("na")], origen[texto.indexOf("na")] + 2), "na");
console.log("texto ok");
