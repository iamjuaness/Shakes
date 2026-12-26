// The pages of a book: long notes, tables, images, masters, verses and indexes (MAQ-01 to MAQ-05, MAQ-10, MAQ-12). Run: node src/paginas.test.ts
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { ajustesDe, type Ajustes, type Maestra } from "./maqueta/ajustes.ts";
import { PT, componer, folioDe, romano, type Maqueta, type Pagina } from "./maqueta/componer.ts";
import { leerFuente, letraDe, type Familia } from "./maqueta/fuentes.ts";
import { conRotulos, finales, rotulos } from "./maqueta/preliminares.ts";
import { parseBlocks, rejilla } from "./leerHtml.ts";
import type { Node } from "./tree.ts";

const fuente = (e: string) => leerFuente(...["latin", "latin-ext"].map((s) => new Uint8Array(readFileSync(`node_modules/@fontsource/eb-garamond/files/eb-garamond-${s}-${e}.woff`))));
const fam: Familia = { r: fuente("400-normal"), i: fuente("400-italic"), b: fuente("700-normal"), bi: fuente("700-italic") };
const JPG = "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wAALCAABAAEBAREA/8QAFAABAAAAAAAAAAAAAAAAAAAACf/EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAD8AKp//2Q==";
const nada: Partial<Ajustes> = { anteportada: false, portada: false, creditos: false, indice: false, par: false, capitular: false };
const cap = (id: string, title: string, content: string): Node => ({ id, kind: "chapter", title, content, children: [] });
const libro = (...children: Node[]): Node => ({ id: "o", kind: "book", title: "La obra", meta: { author: "Ana Pérez" }, children });
const frase = "La muchacha caminaba lentamente por la carretera interminable mientras el hombre recordaba aquellas conversaciones. ";
const p = (n: number) => `<p>${frase.repeat(n)}</p>`, nota = (s: string) => `<span data-pie="${encodeURIComponent(s)}"></span>`;
const dice = (x: Pagina) => x.textos.map((t) => t.s).join(" ");
// Each text is in the text box of its page. The header and the page number are out of it.
function dentro(m: Maqueta, a: Ajustes, que: string) {
  m.paginas.forEach((x, i) => x.textos.forEach((t) => {
    const g = x.g!, izq = i % 2 ? g.ext : g.int, ancho = letraDe(fam, t.f).ancho(t.s) * t.size;
    assert.ok(t.x >= izq - 0.1 && t.x + ancho <= izq + g.total + 0.7, `${que}, page ${i + 1}: «${t.s}» goes out at the side`);
    const deAdorno = t.y > m.h - 12 * PT || t.y < g.sup * 0.7;
    assert.ok(deAdorno || t.y <= g.sup + g.N * a.interlinea + 6, `${que}, page ${i + 1}: «${t.s}» goes out at the bottom`);
  }));
  assert.deepEqual(m.fallos!.filter((f) => f.que === "fuera"), [], que);
}

// ---------- MAQ-01 ----------
{
  const palabras = Array.from({ length: 1100 }, (_, i) => `n${i}`), larga = palabras.join(" "), a = ajustesDe(nada);
  const m = componer(libro(cap("a", "Uno", p(4) + `<p>${frase}${nota(larga)} ${frase}${nota("Otra nota.")}</p>` + p(30)), cap("b", "Dos", p(3))), a, fam);
  dentro(m, a, "long note");
  const todo = m.paginas.map(dice).join(" "), con = m.paginas.map((x, i) => ({ i, n: x.textos.filter((t) => /^n\d+$/.test(t.s)).length })).filter((x) => x.n);
  assert.deepEqual(todo.match(/\bn\d+\b/g), palabras, "all the words of the note are there, in their order");
  assert.ok(con.length >= 2 && con.every((x, k) => !k || x.i === con[k - 1].i + 1), "the note goes on in the pages that follow");
  const filete = (i: number) => m.paginas[i].rects!.find((r) => r.h === 0.5)!.w;
  assert.ok(filete(con[1].i) > filete(con[0].i) * 2, "a longer line shows that the note goes on");
  const otra = m.paginas.findIndex((x) => dice(x).includes("Otra nota.")), fin = con[con.length - 1].i, y = (i: number, s: string) => m.paginas[i].textos.find((t) => t.s === s)!.y;
  assert.ok(otra > fin || (otra === fin && y(otra, "Otra") > y(fin, "n1099")), "the new note is under the one that goes on");
  for (const { i } of con) assert.ok(new Set(m.paginas[i].textos.filter((t) => /^n\d+$/.test(t.s)).map((t) => Math.round(t.y))).size >= 2, "two lines or more in each part");
  // A chapter that ends with an open note: the rest of the note goes before the next chapter.
  const x = componer(libro(cap("a", "Uno", `<p>Fin.${nota(larga)}</p>`), cap("b", "Dos", p(3))), a, fam);
  dentro(x, a, "note at the end");
  assert.ok(x.paginas.findIndex((q) => dice(q).includes("n1099")) < x.paginas.findIndex((q) => dice(q).includes("Dos")));

  const lugar = (notas: Ajustes["notas"]) => { const q = componer(libro(cap("a", "Uno", `<p>Uno${nota("Primera nota.")}.</p>`), cap("b", "Dos", `<p>Dos${nota("Segunda nota.")}.</p>`)), ajustesDe({ ...nada, notas }), fam); dentro(q, a, notas); return q.paginas.map(dice); };
  const pie = lugar("pie"), capitulo = lugar("capitulo"), final = lugar("final"), en = (xs: string[], s: string) => xs.findIndex((d) => d.includes(s));
  assert.ok(en(pie, "Primera") === en(pie, "CAPÍTULO 1") && !pie.join().includes("Notas"));
  assert.ok(en(capitulo, "Notas") === en(capitulo, "Primera") && en(capitulo, "Primera") < en(capitulo, "CAPÍTULO 2") && en(capitulo, "Segunda") >= en(capitulo, "CAPÍTULO 2"));
  assert.ok(en(final, "Primera") === en(final, "Segunda") && en(final, "Primera") > en(final, "CAPÍTULO 2") && final[en(final, "Notas")].includes("Capítulo 1. Uno"));
}

// ---------- MAQ-02 ----------
{
  const celda = (s: string, mas = "") => `<td${mas}><p>${s}</p></td>`, cabeza = "<tr><th><p>Año</p></th><th><p>Hecho</p></th></tr>", a = ajustesDe(nada);
  const filas = Array.from({ length: 60 }, (_, i) => `<tr>${celda(String(1900 + i))}${celda(`Hecho ${i}. ${frase}`)}</tr>`).join("");
  const m = componer(libro(cap("a", "Uno", `${p(1)}<table><tbody>${cabeza}${filas}</tbody></table>`)), a, fam);
  dentro(m, a, "long table");
  const con = m.paginas.filter((x) => x.textos.some((t) => /^19\d\d$/.test(t.s)));
  assert.ok(con.length > 3 && con.every((x) => x.textos.filter((t) => t.s === "Año").length === 1), "the header is on each page, one time");
  for (let i = 0; i < 60; i++) assert.equal(m.paginas.filter((x) => x.textos.some((t) => t.s === String(1900 + i))).length, 1);
  const anio = con[1].textos.find((t) => t.s === "Año")!, hecho = con[1].textos.find((t) => t.s === "Hecho")!;
  assert.ok(hecho.x - anio.x < con[1].g!.ancho * 0.25, "the narrow column takes little room");
  // A row that is longer than a page breaks. The others do not.
  const larga = componer(libro(cap("a", "Uno", `<table><tbody>${cabeza}<tr>${celda("1492")}${celda(frase.repeat(60))}</tr><tr>${celda("1493")}${celda("Fin.")}</tr></tbody></table>`)), a, fam);
  dentro(larga, a, "long row");
  assert.equal(larga.paginas.map(dice).join(" ").split("muchacha").length - 1, 60);
  // One cell over two columns, and one over two rows
  const html = `<table><tbody><tr>${celda("A", ' colspan="2"')}${celda("B")}</tr><tr>${celda("C", ' rowspan="2"')}${celda("D")}${celda("E")}</tr><tr>${celda("F")}${celda("G")}</tr></tbody></table>`;
  assert.deepEqual(rejilla(parseBlocks(html)[0].filas!).celdas.map((c) => [c.bloques[0].runs[0].t, c.fila, c.col, c.cs, c.rs]), [["A", 0, 0, 2, 1], ["B", 0, 2, 1, 1], ["C", 1, 0, 1, 2], ["D", 1, 1, 1, 1], ["E", 1, 2, 1, 1], ["F", 2, 1, 1, 1], ["G", 2, 2, 1, 1]]);
  const t = componer(libro(cap("a", "", html)), ajustesDe({ ...nada, numerar: false }), fam).paginas[0].textos, en = (s: string) => t.find((x) => x.s === s)!;
  assert.ok(en("B").x === en("E").x && en("E").x === en("G").x && en("D").x === en("F").x && en("A").x === en("C").x && en("D").x > en("C").x && en("F").y > en("D").y);
  const estrecha = componer(libro(cap("a", "Uno", `<table><tbody><tr>${Array.from({ length: 9 }, () => celda("XXXXXXXXXXXXXXXX")).join("")}</tr></tbody></table>`)), a, fam);
  assert.ok(estrecha.sobran > 0 && estrecha.fallos!.some((f) => f.que === "larga" && f.nodo === "a"), "a table that does not fit has a warning");
}

// ---------- MAQ-05 ----------
{
  const img = (mas: string, w = 2400, h = 1200) => `<img src="${JPG}" alt="Mapa" data-w="${w}" data-h="${h}" ${mas}>`, a = ajustesDe(nada), comp = (html: string, x = a) => componer(libro(cap("a", "Uno", html)), x, fam);
  let m = comp(p(2) + img('data-ancho="50" data-leyenda="El faro en 1901"') + p(2));
  dentro(m, a, "image");
  const foto = m.paginas[0].imagenes![0], pie = m.paginas[0].textos.filter((t) => t.f === "i" && "El faro en 1901".includes(t.s));
  assert.ok(pie.length >= 4 && pie.every((t) => t.y > foto.y + foto.h && t.y < foto.y + foto.h + 30), "the caption is under the image");
  m = comp(p(12) + img('data-donde="arriba"') + p(30));
  dentro(m, a, "image at the top");
  const arriba = m.paginas.findIndex((x) => x.imagenes);
  assert.ok(arriba > 0 && Math.abs(m.paginas[arriba].imagenes![0].y - m.paginas[arriba].g!.sup) < 1 && m.paginas[arriba - 1].textos.length > 50, "the text goes on, and the image starts the next page");
  m = comp(p(2) + img('data-donde="abajo"') + p(30));
  dentro(m, a, "image at the bottom");
  const g = m.paginas[0].g!, b = m.paginas[0].imagenes![0];
  assert.ok(b.y + b.h > g.sup + (g.N - 1.2) * a.interlinea && m.paginas[0].textos.every((t) => t.y < b.y || t.s === "1"), "nothing is under the image but the page number");
  m = comp(p(2) + img('data-tam="pagina"', 2000, 3000) + p(30));
  const plena = m.paginas.find((x) => x.imagenes)!, f = plena.imagenes![0];
  assert.ok(!plena.textos.length && f.x < 0 && f.x + f.w > m.w && f.y < 0 && f.y + f.h > m.h && f.marco!.x < 0, "it covers the paper and the bleed");
  assert.equal(m.pobres, 0);
  assert.equal(comp(img("", 700, 350)).pobres, 1, "700 px do not give 300 ppi");
  assert.deepEqual(comp('<img src="data:image/png;base64,AAAA" alt="Plano">').fallos!.map((x) => [x.que, x.dato, x.nodo]), [["imagen", "Plano", "a"]]);
}

// ---------- MAQ-04 ----------
assert.deepEqual(["fr", "de-DE", "pt", "it", "en", "es"].map((l) => rotulos(l).cap), ["Chapitre", "Kapitel", "Capítulo", "Capitolo", "Chapter", "Capítulo"]);
assert.ok(!conRotulos("nl") && rotulos("nl").notas === "Notes" && rotulos("fr", { cap: "Livre", notas: " " }).cap === "Livre" && rotulos("fr", { notas: " " }).notas === "Notes");
assert.ok(dice(componer(libro(cap("a", "Chapitre 1 : Le phare", p(1))), ajustesDe(nada), fam, "fr").paginas[0]).startsWith("CHAPITRE 1 Le phare"));

// ---------- MAQ-12 ----------
{
  const verso = "Este verso es tan largo que no cabe en una sola línea de una página de este tamaño, y sigue", a = ajustesDe(nada);
  const poema = (html: string): Node => ({ ...libro(cap("a", "Uno", html)), meta: { formato: "poetry" } });
  const t = componer(poema(`<p>Corto<br>${verso}<br>Fin</p>`), a, fam).paginas[0].textos, x = (s: string) => t.find((q) => q.s === s)!;
  assert.ok(Math.abs(x("Este").x - x("Corto").x) < 0.1 && Math.abs(x("Fin").x - x("Corto").x) < 0.1);
  const segunda = t.filter((q) => q.y > x("Este").y + 1 && q.y < x("Fin").y - 1).sort((p1, p2) => p1.x - p2.x)[0];
  assert.ok(Math.abs(segunda.x - x("Corto").x - a.cuerpo * 2) < 0.1, "the rest of the verse has an indent");
  const m = componer(poema(Array.from({ length: 30 }, (_, i) => `<p>e${i}a<br>e${i}b<br>e${i}c<br>e${i}d<br>e${i}e</p>`).join("")), a, fam);
  for (let i = 0; i < 30; i++) assert.equal(m.paginas.filter((q) => q.textos.some((s) => s.s.startsWith(`e${i}`) && /^e\d+[a-e]$/.test(s.s) && parseInt(s.s.slice(1)) === i)).length, 1, `the stanza ${i} is on one page`);
}

// ---------- MAQ-03 ----------
{
  assert.deepEqual([1, 4, 9, 14, 40, 90, 1999].map(romano), ["i", "iv", "ix", "xiv", "xl", "xc", "mcmxcix"]);
  const doble: Maestra = { id: "m", nombre: "Apéndice", izq: { cabeza: ["{folio}", "", "{parte}"], pie: ["", "", ""] }, der: { cabeza: ["{capitulo}", "", "{folio}"], pie: ["", "Anexo de {obra}", ""] }, margenes: { sup: 25, inf: 25, int: 25, ext: 20 }, columnas: 2 };
  const a = ajustesDe({ ...nada, indice: true, folioPre: "romano", maestras: [doble], secciones: [{ desde: "pr", maestra: "", folio: "romano" }, { desde: "a", maestra: "", reinicia: true }, { desde: "b", maestra: "m", abre: "par" }, { desde: "c", maestra: "borrada" }] });
  const m = componer(libro(cap("pr", "Prólogo", p(20)), cap("a", "Uno", p(20)), cap("b", "Dos", p(40)), cap("c", "Tres", p(3))), a, fam);
  dentro(m, a, "sections");
  const de = (id: string) => m.paginas.map((x, i) => ({ x, i })).filter(({ x }) => x.nodo === id && x.textos.length);
  assert.equal(folioDe(m.paginas[0]), "i", "the pages before the text are in roman numbers");
  assert.deepEqual([de("pr")[0], de("a")[0], de("a")[1]].map(({ x }) => folioDe(x)), ["i", "1", "2"]);
  const [b0, b1, b2] = de("b");
  assert.equal(b0.i % 2, 1, "the section starts on a page of the left");
  assert.equal(new Set(b1.x.textos.filter((t) => t.s === "La").map((t) => t.x > b1.x.g!.int + b1.x.g!.ancho)).size, 2, "two columns");
  assert.ok([b1, b2].some(({ x }) => dice(x).includes("Anexo de La obra")) && !dice(b0.x).includes("Anexo"));
  assert.ok(de("c")[0].x.g!.cols === 1, "a master that is not there gives the one of the design");
  assert.ok(m.indice!.length === 4 && m.indice!.every((e) => dice(m.paginas[e.pagina]).toLowerCase().includes(e.titulo.split(". ").pop()!.toLowerCase())));
  // A page break
  const s = componer(libro(cap("a", "Uno", '<p>Antes.</p><hr data-salto=""><p>Después.</p><hr data-escena="x"><p>Otra.</p>')), ajustesDe({ ...nada, capitulo: "seguido" }), fam).paginas.map(dice);
  assert.ok(s.length === 2 && s[0].includes("Antes.") && !s[0].includes("*") && s[1].includes("Después.") && s[1].includes("*"));
}

// ---------- MAQ-10 ----------
{
  const idx = (e: string, s: string) => `<span data-idx="${e}">${s}</span>`, a = ajustesDe({ ...nada, glosario: true, glosa: [["Zafiro", "Una piedra."], ["ábaco", "Para contar."], ["Sin definición", " "]] });
  const uno = libro(cap("a", "Uno", `<p>El ${idx("faro", "faro")}.</p>${p(18)}<p>${idx("faro!historia", "Se hizo")} en 1901. ${idx("faro", "Otra")} ${idx("Ábaco", "vez")}.</p><p>${frase}${idx("faro", "faro")}</p>` + p(40) + `<p>${idx("faro", "Fin")}</p>`));
  const m = componer(uno, a, fam), pag = (s: string) => m.paginas.findIndex((x) => x.apertura && dice(x).startsWith(s)), indice = m.paginas[pag("Índice analítico")];
  dentro(m, a, "index");
  const filas = new Map<string, string[]>();
  for (const t of indice.textos) filas.set(`${Math.round(t.y)}`, [...(filas.get(`${Math.round(t.y)}`) ?? []), t.s]);
  const lineas = [...filas.values()].map((x) => x.join("")).slice(1, 4), en = (e: string) => m.paginas.flatMap((x) => (x.idx?.has(e) ? [x.folio!] : []));
  assert.deepEqual([lineas[0], lineas[2]], [`Ábaco,${en("Ábaco")}`, `historia,${en("faro!historia")}`]);
  const f = en("faro");
  assert.ok(f[1] === f[0] + 1 && f[2] > f[1] + 1 && lineas[1] === `faro,${f[0]}-${f[1]},${f[2]}`, `pages that follow go together: ${lineas[1]}`);
  assert.ok(indice.enlaces!.every((e) => m.paginas.some((x) => x.anclas?.some((q) => `#${q.id}` === e.href))), "each page number is a link");
  assert.deepEqual(finales(a, "es")[0].terminos!.map((x) => x[0]), ["ábaco", "Zafiro"]);
  assert.ok(dice(m.paginas[pag("Glosario")]).includes("ábaco : Para contar."), dice(m.paginas[pag("Glosario")]));
}
console.log("paginas ok");
