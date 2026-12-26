// The PDF for a printer and for a screen, and its fonts (MAQ-06, MAQ-07, MAQ-08). Run: node src/imprenta.test.ts
// With PDF_SALIDA=folder it writes the files, to check them with other programs.
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { inflateSync } from "node:zlib";
import { leerProyecto } from "./core/format/archivo.ts";
import { ajustesDe, type Ajustes } from "./maqueta/ajustes.ts";
import { PT, componer } from "./maqueta/componer.ts";
import { cubierta } from "./maqueta/cubierta.ts";
import { conCifras, infoFuente, leerFuente, tieneVersalitas, type Familia } from "./maqueta/fuentes.ts";
import { leerIcc, sRgb } from "./maqueta/icc.ts";
import { maquetaPdf } from "./maqueta/pdf.ts";
import { recortar } from "./maqueta/recorte.ts";
import type { Node } from "./tree.ts";

const archivo = (e: string, s: string) => new Uint8Array(readFileSync(`node_modules/@fontsource/eb-garamond/files/eb-garamond-${s}-${e}.woff`));
const fuente = (e: string, ...s: string[]) => leerFuente(...s.map((x) => archivo(e, x)));
const fam: Familia = { r: fuente("400-normal", "latin"), i: fuente("400-italic", "latin"), b: fuente("700-normal", "latin"), bi: fuente("700-italic", "latin") };
// A small font with CFF outlines, small capitals and old-style figures. Its letters (a, b, A, 1) are rectangles that this project drew.
const OTF = Uint8Array.from(atob("T1RUTwAKAIAAAwAgQ0ZGICS5EpMAAAI8AAAA4EdTVUItqR+hAAADHAAAAGpPUy8yRu9BjgAAARAAAABgY21hcADgAKYAAAHQAAAATGhlYWQwdsAEAAAArAAAADZoaGVhBd4CMAAAAOQAAAAkaG10eBEcAcIAAAOIAAAAJG1heHAACVAAAAABCAAAAAZuYW1l8pkHjQAAAXAAAABdcG9zdAADAAAAAAIcAAAAIAABAAAAAQAA9vhlkF8PPPUAAwPoAAAAAOdSPjQAAAAA51I+NAAyAAACigK8AAAAAwACAAAAAAAAAAEAAAMg/zgAAAK8ADIAMgKKAAEAAAAAAAAAAAAAAAAAAAAJAABQAAAJAAAAAwHnAZAABQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAPz8/PwAAACAAYgMgAAAAAAAAAAAAAAAAAAAAAAAAArwAAAAgAAEAAAAEADYAAQAAAAAAAQAGAAAAAQAAAAAAAgAHAAYAAwABBAkAAQAMAA0AAwABBAkAAgAOABlQcnVlYmFSZWd1bGFyAFAAcgB1AGUAYgBhAFIAZQBnAHUAbABhAHIAAAAAAAACAAAAAwAAABQAAwABAAAAFAAEADgAAAAKAAgAAgACACAAMQBBAGL//wAAACAAMQBBAGH////h/9P/xP+hAAEAAAAAAAAAAAAAAAMAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABAAQBAAEBAQ9QcnVlYmEtUmVndWxhcgABAQEX+B4C+B8DvYv5HvlQBesPi/d0EvcEEQAFAQEFCRAeJGEuc2NiLnNjb25lLm9zZlBydWViYSBSZWd1bGFyUHJ1ZWJhAAABAAEAAEIBABIAACIAAYcCAAkBAQ0QHCg0QExYZPiIvRb4JPh0/CQGDveODvh0vRb4EPh0/BAGDviIvRb4JPh0/CQGDvhWvRb38vlQ+/IGDvlQvRb47PlQ/OwGDvicvRb4OPh0/DgGDviwvRb4TPh0/EwGDvhMvRb36Ph0++gGDgABAAAACgAgADoAAURGTFQACAAEAAAAAP//AAIAAAABAAJvbnVtAA5zbWNwABQAAAABAAEAAAABAAAAAgAGABwAAQAAAAEACAABAAYABAABAAIAAgADAAEAAAABAAgAAQAGAAQAAQABAAQAAAH0ADIA+gAyAeAAMgH0ADIBwgAyArwAMgIIADICHAAyAbgAMg=="), (c) => c.charCodeAt(0));
const JPG = "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDABsSFBcUERsXFhceHBsgKEIrKCUlKFE6PTBCYFVlZF9VXVtqeJmBanGQc1tdhbWGkJ6jq62rZ4C8ybqmx5moq6T/2wBDARweHigjKE4rK06kbl1upKSkpKSkpKSkpKSkpKSkpKSkpKSkpKSkpKSkpKSkpKSkpKSkpKSkpKSkpKSkpKSkpKT/wAARCAAMAAgDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAT/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFAEBAAAAAAAAAAAAAAAAAAAABP/EABQRAQAAAAAAAAAAAAAAAAAAAAD/2gAMAwEAAhEDEQA/AIQDRX//2Q==";
const cap = (id: string, title: string, content: string): Node => ({ id, kind: "chapter", title, content, children: [] });
const pie = (s: string) => `<span data-pie="${encodeURIComponent(s)}"></span>`;
const obra: Node = { id: "o", kind: "book", title: "El faro", meta: { author: "Ana Pérez", year: "2026" }, children: [
  { id: "p", kind: "part", title: "Primera parte", children: [cap("a", "Uno", `<p>Había un <strong>faro</strong> en la <em>isla</em>${pie("Una nota.")}. <a href="https://faro.example/">Enlace</a> áé.</p><img src="${JPG}" alt="Faro" data-w="2400" data-h="3600" data-tam="pagina">`), cap("b", "Dos", "<p>Fin.</p>")] },
] };
const crudo = (x: Uint8Array) => Buffer.from(x).toString("latin1"), guardar = (n: string, x: Uint8Array) => { if (process.env.PDF_SALIDA) writeFileSync(`${process.env.PDF_SALIDA}/${n}.pdf`, x); return crudo(x); };
const flujos = (s: string) => [...s.matchAll(/\/Length (\d+) \/Filter \/FlateDecode ([^\n]*)>>\nstream\n/g)].map((m) => ({ dic: m[2], data: inflateSync(Buffer.from(s.slice(m.index! + m[0].length, m.index! + m[0].length + +m[1]), "latin1")) }));
const utf16 = (x: string) => "<FEFF" + [...x].map((c) => c.charCodeAt(0).toString(16).padStart(4, "0")).join("") + ">";
const cajaDe = (s: string, k: string) => s.match(new RegExp(`/${k} \\[([^\\]]+)\\]`))![1].split(" ").map(Number), medida = (c: number[]) => [c[2] - c[0], c[3] - c[1]];
const igual = (x: number[], y: number[], que: string) => x.forEach((v, i) => assert.ok(Math.abs(v - y[i]) < 0.03, `${que}: ${x} ${y}`));
const a: Ajustes = ajustesDe({ glosario: false });

// ---------- MAQ-06: fonts ----------
{
  const s = guardar("pantalla", await maquetaPdf(componer(obra, a, fam), fam, { titulo: obra.title }));
  const suyas = flujos(s).filter((f) => f.dic.includes("/Length1")), enteras = [fam.r, fam.i, fam.b].map((f) => f.partes[0].sfnt.length);
  assert.ok(suyas.length >= 3 && suyas.every((f) => f.data.length < Math.min(...enteras) * 0.45), `only the glyphs of the text: ${suyas.map((f) => f.data.length)} of ${enteras}`);
  const d = fam.r.partes[0], g = fam.r.formar("á")[0].g, { data } = recortar(d, new Set([g])), v = new DataView(data.buffer), de = (tag: string) => { for (let i = 0; i < v.getUint16(4); i++) if (crudo(data.subarray(12 + i * 16, 16 + i * 16)) === tag) return v.getUint32(20 + i * 16); return 0; };
  const largo = (x: number) => v.getUint32(de("loca") + (x + 1) * 4) - v.getUint32(de("loca") + x * 4);
  assert.ok(largo(g) > 0 && largo(fam.r.formar("m")[0].g) === 0, "the glyph of the text is there, and the others are empty");
  if (v.getInt16(de("glyf") + v.getUint32(de("loca") + g * 4)) < 0) assert.ok(largo(v.getUint16(de("glyf") + v.getUint32(de("loca") + g * 4) + 12)) > 0, "the parts of a glyph go with it");

  assert.deepEqual(infoFuente(OTF), { familia: "Prueba", estilo: "r", error: undefined });
  const con = (permiso: number) => { const x = OTF.slice(), w = new DataView(x.buffer); for (let i = 0; i < w.getUint16(4); i++) if (crudo(x.subarray(12 + i * 16, 16 + i * 16)) === "OS/2") w.setUint16(w.getUint32(20 + i * 16) + 8, permiso); return x; };
  assert.deepEqual([2, 0x200, 4, 8, 6].map((n) => infoFuente(con(n)).error), ["licencia", "licencia", undefined, undefined, undefined]);
  const p = leerFuente(OTF), otra: Familia = { r: p, i: p, b: p, bi: p };
  assert.ok(tieneVersalitas(otra) && !tieneVersalitas(fam) && p.con!("smcp")!.ancho("ab") === 1.06 && conCifras(otra).r.ancho("1") === 0.44 && p.ancho("1") === 0.45);
  const m = componer({ ...obra, children: [cap("a", "", "<p>ab ba ab ba ab ba 1</p>")] }, ajustesDe({ versalitas: true, capitular: false, numerar: false, anteportada: false, portada: false, creditos: false, indice: false, par: false, folio: "ninguno", cabecera: "ninguna" }), otra);
  assert.deepEqual([m.paginas[0].textos[0].f, m.paginas[0].textos[6].f], ["v", "r"]);
  const c = guardar("cff", await maquetaPdf(m, otra, { titulo: "ab" })), cff = flujos(c).filter((f) => f.dic.includes("/CIDFontType0C"));
  assert.ok(cff.length === 2 && c.includes("/CIDFontType0 ") && c.includes("/FontFile3") && !c.includes("/FontFile2"), "the CFF outlines are embedded");
  assert.ok(recortar(con(0x104).length ? leerFuente(con(0x104)).partes[0] : p.partes[0], new Set([1])).data.every((x, i, xs) => x === xs[i]) && leerFuente(con(0x104)).partes[0].entera);

  // A character that is missing comes from the reserve font. If it is not there either, the preflight lists it.
  const raro: Node = { ...obra, children: [cap("a", "Uno", "<p>Un faro φάρος y <em>φάρος</em> ☃.</p>")] }, sin = componer(raro, a, fam), reserva: Familia = { ...fam, reserva: { ...fam, r: fuente("400-normal", "greek"), i: fuente("400-italic", "greek") } }, ya = componer(raro, a, reserva);
  assert.ok(sin.faltan.length >= 5 && ya.faltan.join() === "☃" && ya.fallos!.some((f) => f.que === "glifo" && f.dato === "☃" && f.nodo === "a"));
  const textos = ya.paginas.flatMap((q) => q.textos).filter((t) => t.s === "φάρος");
  assert.deepEqual(textos.map((t) => t.f), ["xr", "xi"]);
  guardar("reserva", await maquetaPdf(ya, reserva, { titulo: "x" }));
}

// ---------- MAQ-08: for a screen ----------
{
  const m = componer(obra, a, fam), s = guardar("lectura", await maquetaPdf(m, fam, { titulo: "El faro (1)", autor: "Ana Pérez", idioma: "es", resumen: "Un <faro> & una isla", materias: "mar, faro" }));
  igual(medida(cajaDe(s, "MediaBox")), [a.ancho * PT, a.alto * PT], "MediaBox");
  assert.deepEqual(cajaDe(s, "MediaBox"), cajaDe(s, "TrimBox"));
  assert.ok(s.includes("/Outlines") && s.includes("/DisplayDocTitle true") && s.includes("/Lang <FEFF00650073>") && s.includes("&lt;faro&gt; &amp; una isla") && !s.includes("GTS_PDFX"));
  const utf = (x: string) => "<FEFF" + [...x].map((c) => c.charCodeAt(0).toString(16).padStart(4, "0")).join("") + ">", num = (re: RegExp) => +s.match(re)![1];
  const parte = num(new RegExp(`(\\d+) 0 obj\\n<< /Title ${utf("Primera parte")}`));
  assert.ok(new RegExp(`<< /Title ${utf("Capítulo 1. Uno")} /Parent ${parte} 0 R /Next`).test(s), "a chapter is inside its part");
  const destinos = [...s.matchAll(/\/Subtype \/Link[^>]*\/Dest \[(\d+) 0 R \/XYZ/g)].map((x) => +x[1]);
  assert.equal(destinos.length, 3 + 2, "the three lines of the index, the call of the note and the note");
  assert.ok(destinos.every((d) => new RegExp(`(?:^|\\n)${d} 0 obj\\n<< /Type /Page `).test(s)) && s.includes("/URI (https://faro.example/)"));
}

// ---------- MAQ-07: for a printer ----------
{
  const icc = sRgb().slice(); // the profile of a printer has the class «prtr»
  assert.equal(leerIcc(icc), null, "the profile of a screen is not the one of a printer");
  icc.set([..."prtr"].map((c) => c.charCodeAt(0)), 12);
  assert.deepEqual(leerIcc(icc), { n: 3, nombre: "sRGB" });
  assert.equal(leerIcc(icc.slice(0, 500)), null, "a file that is not complete");
  const m = componer(obra, { ...a, cubSangrado: 3 }, fam), info = { titulo: "El faro", autor: "Ana Pérez", idioma: "es" };
  let s = guardar("imprenta", await maquetaPdf(m, fam, info, { sangrado: 3, marcas: true, icc }));
  igual(medida(cajaDe(s, "TrimBox")), [a.ancho * PT, a.alto * PT], "TrimBox");
  igual(medida(cajaDe(s, "BleedBox")), [(a.ancho + 6) * PT, (a.alto + 6) * PT], "BleedBox");
  igual(medida(cajaDe(s, "MediaBox")), [(a.ancho + 16) * PT, (a.alto + 16) * PT], "MediaBox");
  assert.ok(s.includes("/S /GTS_PDFX") && s.includes("<pdfxid:GTS_PDFXVersion>PDF/X-4<") && s.includes("<pdf:Trapped>False<") && s.includes("/Trapped /False") && /\/ID \[</.test(s));
  assert.ok(!/\/Annot|\/Outlines|DeviceRGB \/Bits/.test(s) && /\[\/ICCBased \d+ 0 R\] \/BitsPerComponent/.test(s), "no links, and the images have a profile");
  const paginas = flujos(s).map((f) => f.data.toString("latin1")).filter((x) => x.includes("BT\n"));
  assert.ok(paginas.length === m.paginas.length && paginas.every((x) => !/ rg\b/.test(x) && (x.match(/ l S/g) ?? []).length === 8) && paginas.some((x) => x.includes("0 g")), "the text is gray, and each corner has two marks");
  s = crudo(await maquetaPdf(m, fam, info, { sangrado: 3 }));
  assert.ok(!s.includes("GTS_PDFX") && !s.includes("/Outlines"), "without a profile, it is not a PDF/X-4");
  igual(medida(cajaDe(s, "MediaBox")), medida(cajaDe(s, "BleedBox")), "without marks");

  const c = cubierta(obra, { ...a, cubSangrado: 3 }, fam, 200);
  s = guardar("cubierta", await maquetaPdf(c.m, fam, info, { sangrado: 3, marcas: true, icc }));
  igual(medida(cajaDe(s, "TrimBox")), [(c.ancho - 6) * PT, a.alto * PT], "the cover: TrimBox");
  igual(medida(cajaDe(s, "BleedBox")), [c.ancho * PT, c.alto * PT], "the cover: BleedBox");
  assert.ok(flujos(s).some((f) => /\/CS0 cs [\d. ]+ sc/.test(f.data.toString("latin1"))));
  await assert.rejects(maquetaPdf(m, fam, info, { sangrado: 3, icc: new Uint8Array(200) }), /ICC/);

  // QA-05: the inside and the cover of the example project, read back from their bytes.
  const leido = await leerProyecto(readFileSync("ejemplos/La_ultima_farola.shks", "utf8"));
  assert.ok(leido.ok);
  const ejemplo = leido.value.project.book, dentro = componer(ejemplo, a, fam), fuera = cubierta(ejemplo, { ...a, cubSangrado: 3 }, fam, dentro.paginas.length).m;
  for (const [nombre, que] of [["ejemplo", dentro], ["ejemplo-cubierta", fuera]] as const) {
    const s = guardar(nombre, await maquetaPdf(que, fam, { titulo: ejemplo.title, autor: "Ana Pérez", idioma: "es" }, { sangrado: 3, marcas: true, icc })), cuantas = (re: RegExp) => (s.match(re) ?? []).length;
    assert.ok(cuantas(/\/Type \/FontDescriptor/g) > 0 && cuantas(/\/Type \/FontDescriptor/g) === cuantas(/\/FontFile[23]? \d+ 0 R/g) && !/\/Subtype \/(?:Type1|TrueType) /.test(s), `${nombre}: each font is in the file`);
    assert.ok(Buffer.from(s, "latin1").toString("utf8").includes(`<rdf:li xml:lang="x-default">${ejemplo.title}</rdf:li>`) && s.includes(`/Title ${utf16(ejemplo.title)}`), `${nombre}: the XMP and the dictionary have the same title`);
    const [salida] = [...s.matchAll(/\/OutputIntents \[<< [^\]]*\/DestOutputProfile (\d+) 0 R/g)];
    assert.ok(new RegExp(`(?:^|\\n)${salida[1]} 0 obj\\n<< /Length \\d+ /Filter /FlateDecode /N 3 >>`).test(s), `${nombre}: the output intent has its profile`);
    const caja = cajaDe(s, "TrimBox"), letras = flujos(s).map((f) => f.data.toString("latin1")).filter((x) => x.includes("BT\n")).flatMap((x) => { const m = x.match(/1 0 0 1 ([\d.]+) ([\d.]+) cm/)!; return [...x.matchAll(/1 0 0 1 ([\d.-]+) ([\d.-]+) Tm/g)].map((t) => [+t[1] + +m[1], +t[2] + +m[2]]); });
    assert.ok(letras.length > (que === dentro ? 500 : 0), `${nombre}: ${letras.length}`);
    for (const [x, y] of letras) assert.ok(x >= caja[0] && x <= caja[2] && y >= caja[1] && y <= caja[3], `${nombre}: text out of the page: ${x} ${y}, ${caja}`);
  }
}
console.log("imprenta ok");
