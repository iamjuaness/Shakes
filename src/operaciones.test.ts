import assert from "node:assert/strict";
import { ocultosEn, usado } from "./caracteres.ts";
import { operar, type Alcance, type Operacion } from "./operaciones.ts";
import { estiloDe } from "./tipografia.ts";
import { newNode, type Node } from "./tree.ts";

const libro = (...textos: string[]): Node => ({ ...newNode("book", "L"), children: textos.map((content, i) => ({ ...newNode("chapter", "C" + (i + 1)), id: "c" + (i + 1), content })) });
const con = (idioma = "es", lineal = () => false) => ({ idioma, estilo: estiloDe(idioma), lineal });
const hace = (op: Operacion, html: string, sale: string, n: number, alcance: Alcance = {}, c = con()) => {
  const r = operar(libro(html), op, alcance, c);
  assert.equal(r.book.children[0].content, sale, op);
  assert.equal(r.n, n, `${op}: number of changes`);
  assert.equal(r.muestras.length, n);
  return r;
};
hace("comillas", '<p>- "Ho<em>la" -dijo</em>...</p><pre><code>"a"</code></pre>', "<p>—«Ho<em>la» —dijo</em>…</p><pre><code>\"a\"</code></pre>", 5);
hace("espacios", "<p>a  b   <em> c</em></p>", "<p>a b <em>c</em></p>", 2);
hace("ocultos", "<p>a\u00adb\u200bc\td&nbsp;e\u200e</p>", "<p>abc d&nbsp;e</p>", 4);
hace("ocultos", "<p>a\u200e</p>", "<p>a\u200e</p>", 0, {}, con("he"));
hace("mayusculas", "<p>el <strong>fa</strong>ro, 3 straße</p>", "<p>EL <strong>FARO</strong>, 3 STRASSE</p>", 3);
hace("minusculas", "<p>EL Faro</p>", "<p>el faro</p>", 2);
hace("titulo1", "<p>el FARO de ana</p>", "<p>El Faro De Ana</p>", 4);
hace("frase", "<p>EL FARO. ¿VIENE? «SÍ», dijo</p>", "<p>El faro. ¿Viene? «Sí», dijo</p>", 4);
hace("mayusculas", "<p>uno dos</p><p>tres cuatro</p>", "<p>uno DOS</p><p>TRES cuatro</p>", 2, { solo: "c1", rango: { ini: [0, 4], fin: [1, 4] } });
hace("vacios", '<p>a</p><p></p><p data-sp="action"></p><p><strong>&nbsp;</strong><br></p><p><span data-pie="x"></span></p><table><tbody><tr><td><p></p></td></tr></tbody></table><p>b</p>',
  '<p>a</p><p data-sp="action"></p><p><span data-pie="x"></span></p><table><tbody><tr><td><p></p></td></tr></tbody></table><p>b</p>', 2);
hace("lineas", "<p>El faro es-</p><p>taba <em>lejos y</em></p><p><em>nadie</em> venía.</p><p>Otro día.</p><p>—dijo</p><h2>x</h2><p>y</p>",
  "<p>El faro estaba <em>lejos y</em> <em>nadie</em> venía.</p><p>Otro día.</p><p>—dijo</p><h2>x</h2><p>y</p>", 2);
const linea = "Una línea que mide lo mismo que las demás líneas.";
hace("lineas", `<p>${linea}</p><p>${linea}</p><p>${linea}</p><p>Corta.</p><p>${linea}</p>`, `<p>${linea} ${linea} ${linea} Corta.</p><p>${linea}</p>`, 3);
hace("lineas", "<p>un verso</p><p>otro verso</p>", "<p>un verso</p><p>otro verso</p>", 0, {}, con("es", () => true));
const r = operar(libro("<p>a  b</p>", "<p>c  d</p>"), "espacios", { solo: "c2" }, con());
assert.deepEqual([r.n, r.book.children.map((c) => c.content), r.muestras[0].cap], [1, ["<p>a  b</p>", "<p>c d</p>"], r.book.children[1].title]);
let k = 0;
assert.equal(operar(libro("<p>a  b</p>"), "espacios", {}, con(), () => ({ del: "d" + ++k, ins: "i" + k })).book.children[0].content, '<p>a<del data-r="d1">  </del><ins data-r="i1"> </ins>b</p>', "with the record on");

assert.deepEqual(ocultosEn("a\u00a0b  c\u200b\td e").map((x) => [x.from, x.to, x.nombre, x.signo]), [[1, 2, "ocu.duro", "°"], [3, 5, "ocu.doble", "··"], [6, 7, "ocu.nulo", "|"], [7, 8, "ocu.tab", "→"]]);
assert.deepEqual(usado(["a", "b", "c"], "b"), ["b", "a", "c"]);
console.log("operaciones ok");
