import assert from "node:assert/strict";
import { esBibliografia, leerAjustes, resolverCitas, verCitas } from "./citas.ts";
import { controlCitas, usaFuentes } from "./control.ts";
import { controlPrevio } from "../publicacion.ts";
import { textoNota, type Node } from "../tree.ts";
import { toMarkdown } from "../markdown.ts";
import type { Fuente } from "./fuentes.ts";

const f = (id: string, apellido: string, titulo: string, fecha: string, x: Partial<Fuente> = {}): Fuente => ({ id, tipo: "libro", autores: [{ apellido, nombre: "Eva" }], titulo, editorial: "Muelle", fecha, ...x });
const fuentes = [f("m", "Marín", "Cartas del faro: una historia", "2019"), f("p", "Paz", "La luz", "2020", { tipo: "web", contenedor: "Faros", url: "https://a.example" }), f("p2", "Paz", "El mar", "2020"), f("z", "Zar", "Nadie", "2000")];
const c = (id: string, p = "") => `<cite data-f="${id}"${p ? ` data-p="${p}"` : ""}></cite>`;
const cap = (id: string, content: string): Node => ({ id, kind: "chapter", title: id, content, children: [] });
const libro = (...hijos: Node[]): Node => ({ id: "l", kind: "book", title: "L", children: hijos });
const ext = (citas: object, fs = fuentes) => ({ fuentes: fs, citas });
const texto = (n: Node, i = 0) => n.children[i].content;

assert.deepEqual([leerAjustes(undefined), leerAjustes({ citas: { estilo: "x", lugar: 3 } }), leerAjustes({ citas: { estilo: "ieee", lugar: "capitulo" } })], [{ estilo: "apa", lugar: "obra" }, { estilo: "apa", lugar: "obra" }, { estilo: "ieee", lugar: "capitulo" }]);
const L = libro(cap("1", `<p>Dice algo${c("m", "23")}. Y más ${c("p")}&nbsp;${c("p2", "4-5")}</p>`), cap("2", `<p><em>Todo ${c("m")} así</em> ${c("borrada")}</p>`));

// ---------- One text, all the styles ----------
const apa = resolverCitas(L, ext({}), "es");
assert.equal(texto(apa), "<p>Dice algo (Marín, 2019, p. 23). Y más (Paz, 2020a; Paz, 2020b, pp. 4–5)</p>");
assert.equal(texto(apa, 1), "<p><em>Todo (Marín, 2019) así</em> [?]</p>");
assert.equal(apa.children.length, 3);
assert.ok(esBibliografia(apa.children[2]) && apa.children[2].title === "Referencias");
assert.equal(texto(apa, 2), '<p data-ref="">Marín, E. (2019). <em>Cartas del faro: una historia</em>. Muelle.</p><p data-ref="">Paz, E. (2020a). <em>La luz</em>. Faros. Muelle. https://a.example</p><p data-ref="">Paz, E. (2020b). <em>El mar</em>. Muelle.</p>', "solo las fuentes citadas, y sin la que ya no existe");
assert.equal(texto(resolverCitas(L, ext({ estilo: "ieee" }), "es")), "<p>Dice algo [1, p. 23]. Y más [2], [3, pp. 4–5]</p>");
assert.equal(texto(resolverCitas(L, ext({ estilo: "mla" }), "en"), 1), "<p><em>Todo (Marín) así</em> [?]</p>");
assert.equal(texto(resolverCitas(libro(cap("1", `<p><em>Así ${c("s")} va</em></p>`)), { fuentes: [{ ...f("s", "", "El mapa", "1999"), autores: [] }] }, "es")), "<p><em>Así (</em>El mapa<em>, 1999) va</em></p>", "un título en cursiva, dentro de un texto en cursiva, va en redonda");

// Notes: the first one is full and the next ones are short. In English the call goes after the sign, and in Spanish before it.
const pies = (html = "") => [...html.matchAll(/data-pie="([^"]*)"/g)].map((m) => textoNota(m[1]).replace(/[\u0002\u0003]/g, "_"));
const notas = resolverCitas(L, ext({ estilo: "chicago-notas" }), "es");
assert.deepEqual(pies(texto(notas)), ["Eva Marín, _Cartas del faro: una historia_ (Muelle, 2019), 23.", "Eva Paz, «La luz», Faros, Muelle, 2020, https://a.example; Eva Paz, _El mar_ (Muelle, 2020), 4–5."]);
assert.deepEqual(pies(texto(notas, 1)), ["Marín, _Cartas del faro_.", "[?]."]);
assert.ok(/^<p>Dice algo<span data-pie="[^"]*"><\/span>\. Y más<span/.test(texto(notas)!));
assert.ok(/^<p>Dice algo\.<span data-pie="[^"]*"><\/span> Y más<span/.test(texto(resolverCitas(L, ext({ estilo: "chicago-notas" }), "en"))!));
assert.ok(toMarkdown(notas).includes("Dice algo^[Eva Marín, *Cartas del faro: una historia* (Muelle, 2019), 23.]."), "la cursiva de la nota llega a Markdown");

// ---------- Where the list goes ----------
const porCap = resolverCitas(L, ext({ estilo: "ieee", lugar: "capitulo" }), "es");
assert.equal(porCap.children.length, 2);
assert.ok(texto(porCap)!.endsWith('<h2>Referencias</h2><p data-ref="">[1] E. Marín, <em>Cartas del faro: una historia</em>. Muelle, 2019.</p><p data-ref="">[2] E. Paz. «La luz». Faros. Muelle. 2020. [En línea]. Disponible: https://a.example</p><p data-ref="">[3] E. Paz, <em>El mar</em>. Muelle, 2020.</p>'));
assert.ok(texto(porCap, 1)!.includes("Todo [1] así"), "cada capítulo empieza su cuenta");
const saga: Node = { id: "s", kind: "saga", title: "S", children: [libro(cap("1", `<p>${c("m")}</p>`)), { ...libro(cap("3", `<p>${c("p2")}</p>`)), id: "l2" }] };
assert.deepEqual(resolverCitas(saga, ext({}), "es").children.map((b) => b.children.map((x) => x.id)), [["1", "bibliografia:l"], ["3", "bibliografia:l2"]], "cada libro de una saga tiene su lista");
const partes: Node = libro({ id: "p1", kind: "part", title: "P", children: [cap("1", `<p>${c("m")}</p>`)] }, { id: "pt2", kind: "part", title: "P", children: [cap("2", `<p>${c("p2")}</p>`)] });
assert.deepEqual([resolverCitas(partes, ext({ estilo: "ieee" }), "es").children[1].children[0].content, resolverCitas(partes, ext({}), "es").children.length], ["<p>[2]</p>", 3], "los números siguen de una parte a otra");
assert.ok(resolverCitas(L.children[0], ext({}), "es").content!.includes("<h2>Referencias</h2>"), "un capítulo que sale solo lleva su lista");
assert.equal(resolverCitas(L, ext({}), "es", false).children.length, 2, "una copia para lectores no lleva la lista");
assert.equal(resolverCitas(libro(cap("1", "<p>Nada</p>")), ext({}), "es").children.length, 1);
const sola = libro(cap("1", "<p>Nada</p>"));
assert.equal(resolverCitas(sola, ext({}), "es"), sola);
// A citation that the record deleted is not in the book.
assert.equal(texto(resolverCitas(libro(cap("1", `<p>Uno <del data-r="a">${c("m")}</del>${c("p2")}</p>`)), ext({}), "es")), "<p>Uno (Paz, 2020)</p>");

// What the editor shows is what the book has.
const ver = (estilo: string, id: string, p = "", capId = "2", lugar = "obra") => verCitas(L, capId, ext({ estilo, lugar }), "es")(id, p);
assert.deepEqual([ver("apa", "p2", "4-5"), ver("ieee", "p2"), ver("ieee", "m", "", "2", "capitulo"), ver("chicago-notas", "m", "23"), ver("apa", "borrada")], ["(Paz, 2020b, pp. 4–5)", "[3]", "[1]", "[Marín, Cartas del faro, 23]", "[?]"]);
assert.equal(verCitas(saga, "3", ext({ estilo: "ieee" }), "es")("p2", ""), "[1]");

// ---------- The control (INV-06) ----------
const larga = "una frase copiada con más de ocho palabras de otro libro", E = (...hs: string[]): Node => ({ ...libro(...hs.map((h, i) => cap(String(i + 1), h))), meta: { formato: "essay" } });
const ctl = (n: Node, lang = "es") => { const r = controlCitas(n, ext({}), lang); return { borradas: r.borradas.length, sinFuente: r.sinFuente.map((h) => [h.cap.id, h.lugar.bloque, h.lugar.ini, h.lugar.fin]), sinPagina: r.sinPagina.map((h) => h.lugar.bloque), sinCitar: r.sinCitar.map((x) => x.id) }; };
assert.deepEqual(ctl(E(`<p>Dice: «${larga}» ${c("m", "3")}.</p><p>Dice «${larga}» ${c("m")} y «${larga}».</p><p>«poca cosa»</p>`)), { borradas: 0, sinFuente: [["1", 1, `Dice «${larga}»  y `.length, `Dice «${larga}»  y «${larga}»`.length]], sinPagina: [1], sinCitar: ["p", "p2", "z"] });
assert.deepEqual(ctl(E(`<p>Como dice ${c("m")}: «${larga}».</p>`)).sinPagina, [0], "la cita puede ir antes");
assert.deepEqual(ctl(E(`<p>«${larga}» ${c("p")}</p>`)).sinPagina, [], "una web no tiene páginas");
assert.deepEqual(ctl(E(`<p>«${larga}»<span data-pie="x"></span></p>`)).sinFuente, [], "una nota al pie puede decir la fuente");
// Block quotes: with the citation inside, in the next paragraph, before a colon, or without it.
assert.deepEqual(ctl(E(`<blockquote><p>Uno ${c("m", "2")}</p></blockquote><blockquote><p>Uno</p><p>Dos</p></blockquote><p>${c("m", "2")}</p><p>Dice ${c("m", "1")}:</p><blockquote><p>Uno</p></blockquote><blockquote><p>Sola</p></blockquote><p>Fin</p>`)), { borradas: 0, sinFuente: [["1", 6, 0, 4]], sinPagina: [], sinCitar: ["p", "p2", "z"] });
assert.deepEqual(ctl(E(`<p>Uno ${c("nada")} y ${c("m")}</p>`)).borradas, 1);
// A novel: what a character says is not a quote.
const novela = (h: string, lang = "es") => ctl(libro(cap("1", h)), lang).sinFuente.length;
assert.deepEqual([novela(`<p>—Y me dijo «${larga}» —contó.</p>`), novela(`<p>«${larga}», dijo.</p>`), novela(`<p>Leyó: «${larga}».</p>`), novela(`<p>He said, “${larga}”.</p>`, "en"), novela(`<blockquote><p>${larga}</p></blockquote>`, "en")], [0, 0, 1, 0, 1]);
assert.deepEqual([usaFuentes(sola, {}), usaFuentes(sola, ext({})), usaFuentes(L, {})], [false, true, true]);

// The control before the export has them, and a deleted source is an error. A project without sources does not change.
const previo = (n: Node, x: object) => controlPrevio({ ...n, meta: { author: "A", formato: "essay" } }, "docx", { ext: x, lang: "es", raiz: n }).map((p) => [p.id, p.gravedad, p.nodoId]);
assert.deepEqual(previo(E(`<p>Uno ${c("nada")} «${larga}» ${c("m")}</p><blockquote><p>Sola</p></blockquote>`), ext({})), [["cita-borrada", "error", "1"], ["cita-sin-fuente", "aviso", "1"], ["cita-sin-pagina", "aviso", "1"], ["fuentes-sin-citar", "aviso", undefined]]);
assert.deepEqual(previo(E(`<blockquote><p>Sola</p></blockquote>`), {}), []);
console.log("citas y su control: todas las comprobaciones pasan");
