// Ejecutar: node plugins/herramientas/herramientas.test.ts  (lógica pura de las herramientas; fichas-auto tiene su propio test)
import assert from "node:assert/strict";
import { tipografia } from "./dialogo-auto/tipografia.ts";
import { lint } from "./linter-estilo/reglas.ts";
import { fallos, palabrasDe } from "./ortografia/revisar.ts";
import { muletillas, repeticiones } from "./repeticiones/reglas.ts";
import { inconsistencias } from "./inconsistencias/reglas.ts";
import { PASO, colocar, familia } from "./arbol-genealogico/familia.ts";
import { docxBloques, estructura, mdBloques } from "../../src/importar.ts";
import { toFountain, toLatex } from "../../src/formatos.ts";
import { aplicar, bloques, corregirSeguras, informe, revisarLibro } from "./mesa-edicion/analisis.ts";
import { carta, dossierMd } from "./kit-publicacion/dossier.ts";
import { revisarEscena, separar, voces } from "./mesa-edicion/narracion.ts";
import { generar } from "./_comun/nombres.ts";
import { cardToMd, nombreArchivo } from "./obsidian-sync/obsidian.ts";
import { resumir } from "./resumen-escenas/resumen.ts";
import { csv, limite, resumen as resumenEnvios, vencidos } from "./envios/envios.ts";
import type { Envio } from "./envios/envios.ts";
import { calendario, formatear } from "./serial/serial.ts";
import { anotar, huella, informeHtml, totales } from "./proceso/proceso.ts";

// ortografía (corrector simulado: solo conoce estas palabras)
const dicc = { correct: (w: string) => ["hola", "mundo", "casa", "la", "es", "de"].includes(w.toLowerCase()) };
const mal = (t: string, ok: string[] = []) => fallos(t, dicc, palabrasDe(ok)).map((f) => f.word);
assert.deepEqual(mal("Hola mundoo, la casa."), ["mundoo"]);
assert.deepEqual(mal("Hola Véronique. Casa de Vero."), [], "mayúscula a mitad de frase = nombre propio");
assert.deepEqual(mal("Véronique es casa."), ["Véronique"], "al abrir frase sí se revisa");
assert.deepEqual(mal("Véronique es casa.", ["Véronique Dupont"]), [], "nombres de fichas conocidos");
assert.deepEqual(mal("la ONU y a"), [], "siglas y una letra no cuentan");

// diálogo
assert.deepEqual(tipografia("", '"'), { borrar: 0, texto: "«" });
assert.deepEqual(tipografia("dijo «hola", '"'), { borrar: 0, texto: "»" });
assert.deepEqual(tipografia("a -", "-"), { borrar: 1, texto: "—" });
assert.equal(tipografia("hola", "x"), null);

// linter
const tipos = (t: string) => lint(t).map((x) => x.tipo).sort();
assert.deepEqual(tipos("Caminó lentamente. Fue robada por todos."), ["adverbio", "pasiva"]);
assert.ok(lint(Array(45).fill("palabra").join(" ") + ".").some((t) => t.tipo === "larga"));
// adverbios: sí en -mente reales, no en palabras que solo terminan igual
assert.deepEqual(tipos("Habló rápidamente y felizmente."), ["adverbio", "adverbio"]);
assert.deepEqual(tipos("Su mente era vehemente. Que no se aumente."), []);
// pasiva: hecho -> siempre; estado (es/era) solo con «por»
assert.deepEqual(tipos("La puerta fue abierta."), ["pasiva"]);
assert.deepEqual(tipos("Era un hombre cansado y estaba aburrido. Es sabido."), [], "adjetivos no son pasiva");
assert.deepEqual(tipos("El ladrón era perseguido por la policía."), ["pasiva"]);
assert.deepEqual(tipos("Fue escrita por ella y también fue hecha."), ["pasiva", "pasiva"]);
assert.deepEqual(tipos("Siempre había sido tranquila."), []);
// gramática
assert.deepEqual(tipos("Pienso de que vendrá."), ["gramatica"]);
assert.deepEqual(tipos("Me di cuenta que mentía."), ["gramatica"]);
assert.deepEqual(tipos("Quiso subir arriba."), ["gramatica"]);
assert.deepEqual(tipos("Pienso que vendrá."), []);
// tipografía
assert.deepEqual(tipos("Hola  mundo ."), ["tipografia", "tipografia"]);
assert.deepEqual(tipos("Espera... ¿sí?"), [], "los tres puntos están bien");
// inicios repetidos
assert.deepEqual(tipos("Él llegó. Él miró. Él calló. Ella rió."), ["inicio"]);
assert.deepEqual(tipos("Él llegó. Él miró. Ella calló."), []);

// repeticiones
const r = repeticiones("Dijo algo grande y luego dijo otra cosa.");
assert.deepEqual(r.map((x) => x.palabra), ["dijo"]);
assert.ok(r[0].sugerencias.length > 0 && r[0].distancia > 0);
assert.deepEqual(repeticiones("casa " + "x ".repeat(30) + "casa"), [], "fuera de ventana");
assert.deepEqual(repeticiones("La puerta crujió y otra puerta más lejos.").map((x) => x.palabra), ["puerta"]);
assert.deepEqual(repeticiones("Los zapatos y el zapato").map((x) => x.palabra), ["zapato"], "plural = singular");
assert.deepEqual(repeticiones("Vio a Marcos. Luego Marcos rió.").map((x) => x.palabra), [], "nombre propio a mitad de frase");
assert.deepEqual(repeticiones("la puerta cruje", "otra puerta cerrada").map((x) => x.palabra), ["puerta"], "entre párrafos");
assert.deepEqual(repeticiones("era un hombre que era alto y estaba cerca").map((x) => x.palabra), [], "auxiliares ignorados");
assert.deepEqual(muletillas("Es, o sea, básicamente un problema.").map((m) => m.frase), ["o sea", "básicamente"]);

// inconsistencias
const cards = [{ id: "1", name: "Elena", notes: "Ojos azules. Tiene 30 años." }];
const sc = [{ id: "s", title: "Uno", text: "Elena abrió sus ojos verdes. Más tarde Elena, de 30 años, rió." }];
assert.deepEqual(inconsistencias(cards, sc).map((i) => [i.attr, i.escena]), [["ojos", "verdes"]]);

// genealogía
const f = familia([{ from: "a", to: "b", label: "padre de" }, { from: "c", to: "b", label: "madre de" }, { from: "d", to: "b", label: "hijo de" }, { from: "a", to: "c", label: "esposo de" }]);
assert.deepEqual([f.gen.get("a"), f.gen.get("c"), f.gen.get("b"), f.gen.get("d")], [0, 0, 1, 2], "pareja misma generación; «d hijo de b» queda bajo b");
{
  const r = (from: string, label: string, to: string) => ({ from, label, to });
  const g = familia([
    r("abu", "abuelo de", "n1"), r("abu", "padre de", "papa"), r("papa", "papa de", "n1"), r("papa", "papá de", "n2"), r("mama", "mamá de", "n1"), r("mama", "madre de", "n2"),
    r("papa", "esposo de", "mama"), r("mama", "esposa de", "papa"), r("suegro", "padre de", "mama"), r("x", "mata a", "papa"),
    r("z1", "madre de", "z2"), r("h1", "hermano de", "h2"),
  ]);
  assert.deepEqual(["abu", "suegro", "papa", "mama", "n1", "n2"].map((i) => g.gen.get(i)), [0, 0, 1, 1, 2, 2], "abuelos, padres e hijos por generación; el suegro baja junto al abuelo");
  assert.equal(g.parejas.length, 1, "la pareja dicha dos veces cuenta una");
  assert.equal(g.familias.length, 3);
  assert.ok(!g.gen.has("x"), "una relación que no es de parentesco no entra");
  const { pos, marcos } = colocar(g);
  const x = (i: string) => pos.get(i)!.x;
  assert.equal(Math.abs(x("papa") - x("mama")), PASO, "la pareja va junta");
  assert.ok(Math.abs((x("n1") + x("n2")) / 2 - (x("papa") + x("mama")) / 2) <= 2, "los hijos van centrados bajo sus padres");
  assert.ok(Math.sign(x("abu") - x("suegro")) === Math.sign(x("papa") - x("mama")), "cada abuelo del lado de su hijo");
  for (const [a, p] of pos) for (const [b, q] of pos) if (a < b && p.y === q.y) assert.ok(Math.abs(p.x - q.x) >= PASO - 1, `${a} y ${b} se pisan`);
  for (const a of marcos) for (const b of marcos) if (a !== b) assert.ok(a.x + a.w < b.x || b.x + b.w < a.x || a.y + a.h < b.y || b.y + b.h < a.y, "familias separadas");
  // bucles (Dark): quien cierra el ciclo se aparta y el resto queda siempre por debajo de sus padres
  const d = familia([
    r("agnes", "madre de", "tronte"), r("tronte", "padre de", "ulrich"), r("ulrich", "padre de", "mikkel"), r("mikkel", "padre de", "jonas"), r("jonas", "padre de", "desc"), r("desc", "padre de", "tronte"),
    r("char", "madre de", "elis"), r("elis", "madre de", "char"), r("hannah", "madre de", "agnes"), r("hannah", "madre de", "jonas"), r("mikkel", "esposo de", "hannah"),
  ]);
  assert.equal(d.paradojas.length, 2);
  const e = familia([r("bernd", "padre de", "peter"), r("peter", "esposo de", "char"), r("peter", "padre de", "elis"), r("char", "madre de", "elis"), r("noah", "padre de", "char"), r("elis", "madre de", "char"), r("noah", "pareja de", "elis")]);
  assert.equal(e.gen.get("peter"), e.gen.get("char"), "el bucle se corta donde el matrimonio sigue junto");
  for (const [p, h] of d.padres) assert.ok(d.gen.get(h)! > d.gen.get(p)!, `${h} no queda bajo ${p}`);
  assert.ok(Math.max(...d.gen.values()) <= 6, "sin estirarse");
  assert.equal(d.familias.length, 2);
  const c = colocar(d);
  assert.equal(c.pos.size, d.gen.size);
}

// importar
const md = "Intro suelta\n\n# Alfa\n\nTexto **fuerte** y *suave*.\n\n## Beta\nOtra";
const imp = estructura(mdBloques(md), "x.md");
assert.deepEqual(imp.map((e) => [e.tipo, e.titulo]), [["chapter", "x.md"], ["chapter", "Alfa"]], "2 niveles = capítulos y escenas; el texto suelto inicial es un capítulo");
assert.equal(imp[1].html, "<p>Texto <strong>fuerte</strong> y <em>suave</em>.</p><hr><p>Otra</p>", "la escena Beta es un cambio de escena dentro de Alfa");
assert.equal(imp[1].hijos.length, 0);
const solo = estructura(mdBloques("# Uno\n\nHola **fuerte**\n\n# Dos\n\nAdios"), "x");
assert.deepEqual(solo.map((e) => [e.tipo, e.titulo, e.html.includes("<p>")]), [["chapter", "Uno", true], ["chapter", "Dos", true]], "solo capítulos: sin partes");
const tres = estructura(mdBloques("# L1\n## C1\n### E1\ntexto\n### E2\notro\n## C2\n### E3\nx\n# L2\n## C3\n### E4\ny"), "x");
assert.deepEqual(tres.map((p) => [p.tipo, p.hijos.map((c) => c.html.split("<hr>").length)]), [["part", [2, 1]], ["part", [1]]]);
const kw = estructura(mdBloques("# Capítulo 1\n\n## Escena 1\nhola\n# Capítulo 2\ntexto suelto"), "x");
assert.deepEqual(kw.map((c) => [c.tipo, c.html]), [["chapter", "<p>hola</p>"], ["chapter", "<p>texto suelto</p>"]], "«Escena 1» al empezar el capítulo no deja separador");
assert.deepEqual(docxBloques('<w:p><w:pPr><w:pStyle w:val="Heading1"/></w:pPr><w:r><w:t>Cap &amp; 1</w:t></w:r></w:p><w:p><w:r><w:t>Hola</w:t></w:r><w:r><w:t> mundo</w:t></w:r></w:p>'), [{ h: true, n: 1, t: "Cap & 1" }, { h: false, t: "Hola mundo", html: "Hola mundo" }]);

// formatos
const book: any = { id: "b", kind: "book", title: "Mi_libro & Co", children: [{ id: "p", kind: "part", title: "P1", children: [{ id: "c", kind: "chapter", title: "C1", content: "<p>Hola 50% listo.</p><hr><p>Luego.</p>", children: [] }] }] };
assert.ok(toFountain(book).includes("## C1") && toFountain(book).includes("==="), "capítulo con su texto y salto de escena");
assert.ok(toLatex(book).includes(String.raw`50\% listo`) && toLatex(book).includes(String.raw`Mi\_libro \& Co`));

// nombres
const n = generar("vikinga", 5);
assert.equal(n.length, 5);
assert.equal(new Set(n).size, 5);
assert.deepEqual(generar("Marciana", 3), []);

// obsidian
assert.equal(nombreArchivo("A/B: C"), "A-B- C.md");
const md2 = cardToMd({ id: "1", type: "character", name: "Elena", notes: "Hola", links: [{ to: "2", label: "hermana de" }] }, [{ id: "2", type: "character", name: "Rosa", notes: "" } as any], ["Esc 1"]);
assert.ok(md2.includes("hermana de: [[Rosa]]") && md2.includes("- Esc 1") && md2.startsWith("---"));

// resumen
assert.equal(resumir("Uno. Dos. Tres."), "Uno. Dos.");
assert.ok(resumir("x".repeat(500)).length <= 200);
console.log("herramientas ok");

// ---- sustitutos ----
import { sinonimos, usarTesauro } from "./_comun/sinonimos.ts";
import { readFileSync } from "node:fs";
{
  const s = (w: string) => sinonimos(w);
  assert.ok(s("dijo").includes("afirmó"), "irregular -> pretérito 3s");
  assert.ok(s("dijeron").includes("afirmaron"), "plural");
  assert.ok(s("miró").includes("observó"), "regular");
  assert.ok(s("caminaba").includes("avanzaba"), "imperfecto");
  assert.ok(s("grandes").includes("enormes"), "plural adj");
  assert.ok(s("pequeña").includes("diminuta"), "femenino");
  assert.ok(s("casas").includes("hogares") || s("casas").includes("viviendas"), "plural nombre");
  assert.ok(s("Miró").includes("Observó"), "mayúscula inicial");
  assert.ok(!s("paso").some((x) => /ó$/.test(x)), "«paso» no es verbo");
  const pas = (t: string) => lint(t).find((x) => x.tipo === "pasiva")!.sug;
  assert.deepEqual(pas("La casa fue construida."), ["se construyó"], "irregular -ido");
  assert.deepEqual(pas("Las puertas fueron abiertas."), ["se abrieron"]);
  assert.deepEqual(pas("La carta ha sido escrita."), ["se ha escrito"]);
  assert.deepEqual(pas("El pacto será hecho."), ["se hará"]);
  assert.deepEqual(pas("La carta era hecha por Ana.") ?? [], [], "con agente no se propone");
  assert.ok(sinonimos("abrazó").includes("estrechó"), "diccionario ampliado");
  assert.ok(sinonimos("tarde").length > 0 && sinonimos("rostro").length > 0);
  assert.deepEqual(s("xyzzy"), []);
  assert.ok(repeticiones("Miró la puerta y luego miró otra vez.").some((r) => r.sugerencias.includes("observó")), "repe con sustitutos");
  assert.ok(muletillas("Digamos que no.").every((m) => m.sugerencias.length > 0), "muletillas con sustitutos");
  const l = lint("Caminó rápidamente hacia la casa.");
  assert.ok(l.find((x) => x.tipo === "adverbio")!.sug!.includes("deprisa"), "adverbio");
  assert.ok(lint("Era muy grande.").some((x) => x.tipo === "vago" && x.sug![0] === "enorme"), "muy grande");
  assert.deepEqual(lint("La carta fue enviada.").find((x) => x.tipo === "pasiva")!.sug, ["se envió"]);
  assert.deepEqual(lint("Las cartas fueron enviadas.").find((x) => x.tipo === "pasiva")!.sug, ["se enviaron"]);
  assert.deepEqual(lint("Pienso de que es tarde.").find((x) => x.tipo === "gramatica")!.sug, ["Pienso que"]);
  assert.deepEqual(lint("Hay  dos espacios.").find((x) => x.tipo === "tipografia")!.sug, [" "]);
  const larga = Array(22).fill("uno").join(" ") + ", y " + Array(22).fill("dos").join(" ") + ".";
  assert.ok(lint(larga).find((x) => x.tipo === "larga")!.sug![0].includes(". "), "dividir frase larga");
  // Tesauro grande y contexto
  usarTesauro(readFileSync(new URL("../../public/tesauro-es.txt", import.meta.url), "utf8"));
  const c = (w: string, antes: string, despues: string) => sinonimos(w, { antes, despues });
  assert.ok(sinonimos("susurró").includes("murmuró"), "tesauro: verbo fuera de la lista propia");
  assert.ok(sinonimos("tristeza").length >= 5, "tesauro: sustantivo");
  assert.ok(sinonimos("prestada").every((x) => /a$/.test(x)), "participio femenino");
  assert.equal(c("abrió", "Ana ", " los ojos.")[0], "entreabrió", "sentido: abrir los ojos");
  assert.ok(c("abrió", "Ana ", " la carta.").includes("rasgó") && !c("abrió", "Ana ", " la carta.").includes("entreabrió"), "sentido: abrir la carta");
  assert.ok(c("dio", "Ana ", " un paso atrás.").includes("avanzó"), "colocación con irregular");
  assert.ok(c("miró", "Ana ", " el reloj.").includes("consultó"), "mirar el reloj");
  const cara = c("cara", "Le vi la ", " de pena.");
  assert.ok(cara.includes("faz") && !cara.includes("rostro") && !cara.includes("semblante"), "concordancia: la cara → femeninos");
  assert.ok(c("enorme", "Vio una casa ", ".").includes("gigantesca"), "adjetivo invariable concuerda con el sustantivo");
  assert.ok(!c("miró", "Ana lo ", ".").some((x) => x.includes(" ")), "régimen: pronombre delante");
  assert.ok(!c("miró", "Ana ", " a Juan.").some((x) => / en$/.test(x)), "régimen: preposición repetida");
  assert.ok(!c("miró", "Ana ", ".").some((x) => / en$/.test(x)), "régimen: sin complemento");
  assert.ok(repeticiones("Abrió la puerta y luego abrió los ojos.").at(-1)!.sugerencias[0] === "entreabrió", "repeticiones usan el contexto");
  console.log("sustitutos ok");
}

{
  const md = cardToMd({ id: "1", type: "character", name: "Ana", notes: "", age: "30", job: "Farera", flaw: "Orgullo" }, [], []);
  assert.ok(md.includes("**Edad:** 30") && md.includes("### Defecto central\nOrgullo"), "personaje: campos en el md");
  assert.ok(!cardToMd({ id: "2", type: "place", name: "X", notes: "", age: "9" }, [], []).includes("Edad"), "solo personajes");
}

// guion
{
  const g = await import("./guion/guion.ts");
  assert.equal(g.detectar("int. casa de ana - noche", "action"), "heading");
  assert.equal(g.detectar("CORTE A:", "action"), "transition");
  assert.equal(g.detectar("MAÑANA:", "action"), "action", "una palabra acabada en A: no es transición");
  assert.equal(g.detectar("(en voz baja)", "dialogue"), "paren");
  assert.equal(g.detectar("(nota)", "action"), "action", "paréntesis en la acción sigue siendo acción");
  assert.deepEqual([g.siguiente("character"), g.siguiente("dialogue"), g.siguiente("heading")], ["dialogue", "action", "action"]);
  assert.equal(g.ciclo("heading", 1), "action", "Tab da la vuelta");
  assert.equal(g.ciclo("action", -1), "heading");
  const html = '<p data-sp="heading">INT. FARO - NOCHE</p><p>Ana sube.</p><p data-sp="character">Ana (V.O.)</p><p data-sp="paren">susurra</p><p data-sp="dialogue">No mires &amp; calla.</p><p data-sp="transition">CORTE A:</p>';
  assert.deepEqual(g.reparto(html), ["ANA"]);
  assert.equal(g.encabezado(html), "INT. FARO - NOCHE");
  assert.ok(g.paginas(html) > 0 && g.paginas(html) < 1);
  const obra: any = { id: "g", kind: "script", title: "Faro", meta: { author: "Ana" }, children: [{ id: "a", kind: "act", title: "Acto 1", children: [{ id: "s", kind: "scene", title: "E", content: html, children: [] }] }] };
  const fo = g.fountain(obra);
  assert.ok(fo.includes("Title: Faro") && fo.includes("# Acto 1") && fo.includes("INT. FARO - NOCHE\n\nAna sube."), "encabezado y acción");
  assert.ok(fo.includes("@ANA (V.O.)\n(susurra)\nNo mires & calla.") || fo.includes("ANA (V.O.)\n(susurra)\nNo mires & calla."), "personaje, acotación y diálogo seguidos");
  assert.ok(fo.includes("CORTE A:"), "transición");
  { const { guionPdf } = await import("./guion/pdf.ts"); const t = new TextDecoder("latin1").decode(guionPdf(obra)); assert.ok(t.includes(String.raw`(\(susurra\)) Tj`) && t.includes("(No mires & calla.) Tj"), "PDF: acotación con paréntesis escapados"); }
  console.log("guion ok");
}
{
  const g = await import("./guion/guion.ts");
  assert.equal(g.detectar("fundido a negro", "action"), "transition");
  assert.equal(g.detectar("Corte a:", "action"), "transition");
  assert.ok(g.encabezadoOk("INT. CASA DE ANA - NOCHE") && g.encabezadoOk("EXT. PLAYA – DÍA"));
  assert.ok(!g.encabezadoOk("INT. CASA") && !g.encabezadoOk("CASA - NOCHE"), "faltan momento o INT./EXT.");
  assert.equal(g.completar("an", ["ANA", "ANDRÉS"]), "ANA", "el más usado primero");
  assert.equal(g.completar("ANA", ["ANA"]), null, "ya completo");
  assert.equal(g.completar("zz", ["ANA"]), null);
  const obra: any = { id: "o", kind: "script", title: "T", children: [{ id: "1", kind: "scene", title: "a", children: [], content: '<p data-sp="character">LUIS</p>' }, { id: "2", kind: "scene", title: "b", children: [], content: '<p data-sp="character">LUIS</p><p data-sp="character">ANA</p>' }] };
  assert.deepEqual(g.personajes(obra, ["Marta"]), ["LUIS", "ANA", "MARTA"]);
  assert.equal(g.papelPara("en-US"), "letter");
  assert.equal(g.papelPara("es-MX"), "A4");
  const { guionPdf } = await import("./guion/pdf.ts");
  const txt = (o: any, p?: any) => new TextDecoder("latin1").decode(guionPdf(o, p));
  const pdf = txt({ ...obra, children: [{ id: "3", kind: "scene", title: "c", children: [], content: '<p data-sp="heading">int. casa - día</p><p>Se oye un <strong>DISPARO</strong><span>.</span></p>' }] }, "A4");
  assert.ok(pdf.startsWith("%PDF-1.4") && pdf.includes("/BaseFont /Courier ") && pdf.includes("/MediaBox [0 0 595.28 841.89]"), "PDF, Courier y A4");
  assert.ok(pdf.includes("/Count 2") && pdf.includes("(2.) Tj") && !pdf.includes("(1.) Tj"), "portada sin número; «2.» en la primera hoja del guion");
  assert.ok(pdf.includes("1 0 0 1 108.00") && pdf.includes("(INT. CASA - DÍA) Tj"), "margen izquierdo 1,5\" y encabezado en mayúsculas");
  assert.ok(pdf.includes("/F2 12 Tf (DISPARO) Tj") && !pdf.includes("span"), "negrita en la acción; otras etiquetas fuera");
  const largo = { ...obra, children: [{ id: "4", kind: "scene", title: "d", children: [], content: '<p data-sp="character">ANA</p><p data-sp="dialogue">' + "palabra ".repeat(800) + "</p>" }] };
  const multi = txt(largo);
  assert.ok(multi.includes(String.raw`(\(MÁS\)) Tj`) && multi.includes(String.raw`(ANA \(CONT.\)) Tj`), "diálogo partido con (MÁS) y (CONT.)");
  const xref = Number(multi.match(/startxref\n(\d+)/)![1]);
  assert.ok(multi.slice(xref).startsWith("xref"), "tabla xref en su sitio");
  console.log("guion estándar ok");
}

{
  const { enEspanol } = await import("./_comun/texto.ts");
  assert.ok(enEspanol({ bookLang: "es" }) && enEspanol({ bookLang: "es-MX" }) && enEspanol({}), "español o host antiguo sin idioma");
  assert.ok(!enEspanol({ bookLang: "en" }) && !enEspanol({ bookLang: "eu" }) && !enEspanol({ bookLang: "et" }), "otros idiomas no");
  console.log("idioma ok");
}
{
  const g = await import("./guion/guion.ts");
  const o: any = { id: "o", kind: "script", title: "T", children: [{ id: "1", kind: "scene", title: "a", children: [], content: '<p data-sp="character">ANA SUBE LA ESCALERA. SE OYE UN TRUENO.</p><p data-sp="character">DR. LÓPEZ</p>' }] };
  assert.deepEqual(g.personajes(o), ["DR. LÓPEZ"], "una frase no es un personaje; DR. LÓPEZ sí");
  console.log("personajes ok");
}
{
  const g = await import("./guion/guion.ts");
  assert.deepEqual(g.elementos("comic"), ["action", "character", "dialogue", "caption", "sfx", "heading"]);
  assert.equal(g.ciclo("sfx", 1, "comic"), "heading");
  assert.equal(g.detectar("Viñeta 3", "action", "comic"), "heading");
  assert.equal(g.detectar("INT. CASA - DÍA", "action", "comic"), "action", "INT. solo es encabezado en cine");
  assert.equal(g.detectar("Escena II", "action", "theatre"), "heading");
  assert.equal(g.detectar("Música: piano suave", "action", "audio"), "music");
  assert.equal(g.siguiente("dialogue", "comic"), "character", "cómic: tras un globo, otro personaje");
  assert.equal(g.nombreElem("action", "theatre"), "Acotación");
  assert.equal(g.nombreElem("heading", "comic", true), "Panel");
  const { guionPdf } = await import("./guion/pdf.ts");
  const c: any = { id: "c", kind: "script", title: "C", meta: { formato: "comic" }, children: [{ id: "p", kind: "scene", title: "P", children: [], content: '<p data-sp="heading">Viñeta 1</p><p data-sp="sfx">bum</p><p data-sp="caption">Mientras tanto</p>' }] };
  const t = new TextDecoder("latin1").decode(guionPdf(c));
  assert.ok(t.includes("/F2 12 Tf (BUM) Tj") && t.includes("/F3 12 Tf (Mientras tanto) Tj"), "onomatopeya en negrita y mayúsculas; cartela en cursiva");
  console.log("formatos de guion ok");
}
{
  const N = await import("./_comun/nombres.ts");
  let k = 0; const r = () => ((k = (k * 9301 + 49297) % 233280) / 233280); // aleatorio con semilla
  assert.ok(N.CULTURAS.length >= 60, "muchas culturas");
  for (const c of N.CULTURAS) {
    assert.ok(c.modo === "mezcla" || (c.f.length >= 6 && c.m.length >= 6), `${c.id}: listas de nombres`);
    assert.ok(!N.CULTURAS.some((x) => x !== c && x.id === c.id), `${c.id}: id único`);
    const n = N.generar(c.id, 3, "x", r);
    assert.equal(n.length, 3, `${c.id}: genera`);
    assert.ok(n.every((x) => x && !x.includes("_") && !x.includes("undefined")), `${c.id}: ${n.join(" / ")}`);
  }
  assert.equal(N.femEslavo("Volkov"), "Volkova");
  assert.equal(N.femEslavo("Kowalski"), "Kowalska");
  assert.match(N.nombreCompleto(N.cultura("rusia")!, "f", r).completo, /a$/, "apellido ruso en femenino");
  assert.equal(N.nombreCompleto(N.cultura("espana")!, "m", r).completo.split(" ").length >= 3, true, "dos apellidos");
  assert.match(N.nombreCompleto(N.cultura("vikinga")!, "f", r).completo, /dóttir$/, "patronímico");
  const jp = N.nombreCompleto(N.cultura("japon")!, "f", r);
  assert.ok(N.cultura("japon")!.ap.includes(jp.completo.split(" ")[0]), "apellido delante en Japón");
  assert.match(N.nombreCompleto(N.cultura("grecia")!, "m", r, true).completo, /, son of /);
  assert.match(N.nombreCompleto(N.cultura("futuro")!, "x", r).completo, /\S+ \S+-\S+/, "futuro: apellidos mestizos");
  assert.ok(N.EPOCAS.every(([e]) => N.culturasDe(e).length > 0), "cada época tiene culturas");
  console.log("nombres ok");
}
{
  const C = await import("./taller-creativo/crear.ts");
  let k = 7; const rnd = () => ((k = (k * 9301 + 49297) % 233280) / 233280);
  assert.equal(C.oficioEs("programadora", "m"), "programador");
  assert.equal(C.oficioEs("enfermero de urgencias", "f"), "enfermera de urgencias");
  assert.equal(C.oficioEs("ladrona de reliquias", "m"), "ladrón de reliquias");
  assert.equal(C.oficioEs("aprendiz de maga", "m"), "aprendiz de mago");
  assert.equal(C.oficioEs("princesa exiliada", "m"), "príncipe exiliado");
  assert.equal(C.oficioEs("soldado sin paga", "f"), "soldado sin paga");
  assert.equal(C.conGenero("fue traicionad{o} y {lo} expulsaron; {el} hij{o} de {ella}", "m"), "fue traicionado y lo expulsaron; el hijo de él");
  const prota: any = { id: "p1", type: "character", name: "Elena Marín", notes: "" };
  const ctx = { genero: "historica" as const, epoca: "s19" as const, en: false, cards: [prota], premisa: "Una farera guarda un secreto", rnd };
  for (let i = 0; i < 30; i++) {
    const p = C.personaje(ctx, "antagonista");
    const cd = p.card;
    assert.ok(cd.name && cd.age && cd.job && cd.virtues && cd.flaw && cd.backstory && cd.lie && cd.arc && cd.trait && cd.notes, "ficha completa");
    assert.ok(!/[{}|]/.test(Object.values(cd).filter((x) => typeof x === "string").join(" ")), "sin marcas sin resolver: " + JSON.stringify(cd));
    assert.equal(cd.links?.[0].to, "p1", "se relaciona con el protagonista");
    assert.ok(Number(cd.age) >= 30 && Number(cd.age) <= 65, "edad de antagonista");
    assert.ok(p.preguntas.some((q) => q.includes("farera")), "pregunta sobre la premisa");
  }
  const en = C.personaje({ genero: "scifi", epoca: "actual", en: true, cards: [], rnd }, "protagonista", "f");
  assert.ok(en.card.notes.includes("Wants:") && !en.card.links, "inglés y sin protagonista previo");
  assert.ok(/-/.test(en.card.name), "ciencia ficción: nombres de las colonias");
  assert.equal(C.rolSugerido([]), "protagonista");
  assert.equal(C.rolSugerido([prota]), "antagonista");
  const fant = C.personaje({ genero: "fantasia", epoca: "medieval", en: false, cards: [], rnd }, "mentor");
  assert.ok(Number(fant.card.age) >= 50, "mentor mayor");
  const lu = C.lugar({ ...ctx, rnd }), ob = C.objeto({ ...ctx, rnd });
  assert.equal(lu.type, "place"); assert.equal(ob.type, "object");
  assert.ok(!/[{}|]/.test(lu.name + lu.notes + ob.name + ob.notes));
  for (const t of ["conflicto", "giro", "chispa", "ejercicio", "titulo"] as const) assert.ok(!/[{}|]/.test(C.idea(ctx, t)), t);
  assert.ok(C.idea({ ...ctx, cards: [] }, "conflicto").length > 10, "sin fichas también");
  assert.equal(C.atasco(ctx).length, 3);
  console.log("taller ok");
}

// cada herramienta del catálogo tiene icono para la barra derecha
{
  const { readdirSync, existsSync, readFileSync } = await import("node:fs");
  const { TOOL_ICONS } = await import("../../src/toolIcons.ts");
  const dir = new URL(".", import.meta.url);
  for (const d of readdirSync(dir)) {
    const m = new URL(`${d}/plugin.json`, dir);
    if (existsSync(m)) assert.ok(TOOL_ICONS[JSON.parse(readFileSync(m, "utf8")).tool], `${d}: sin icono`);
  }
  console.log("iconos ok");
}

// arcos de personaje y tramas
{
  const arco = await import("./arcos-personaje/logica.ts");
  const orden = ["a", "b", "c", "d", "e", "f", "g"];
  const r = arco.revisar({ tipo: "positivo", hitos: { inicio: { scene: "a" }, medio: { scene: "e" }, crisis: { scene: "b", valor: 2 }, final: { scene: "borrado" } } }, orden, [0, 2, 0, 0, 0, 1, 0]);
  assert.deepEqual(r.puestos.map((p) => [p.id, p.i, p.valor]), [["inicio", 0, -1], ["medio", 4, 0], ["crisis", 1, 2]]);
  assert.deepEqual(r.faltan, ["detonante", "climax", "final"], "un capítulo borrado cuenta como sin situar");
  assert.deepEqual(r.desorden, [["medio", "crisis"]]);
  assert.deepEqual(r.ausencias, [[2, 4]], "antes de aparecer no es ausencia; un solo capítulo tampoco");
  assert.equal(arco.revisar({ tipo: "plano", hitos: {} }, orden, orden.map(() => 0)).nunca, true);
  assert.deepEqual(arco.revisar({ tipo: "plano", hitos: {} }, orden, [1, 0, 0, 0, 0, 0, 0]).ausencias, [[1, 6]], "desaparecer hasta el final avisa");

  const tr = await import("./tramas/logica.ts");
  let d: import("./tramas/logica.ts").Datos = { plots: [{ id: "p", name: "P", color: "red" }, { id: "q", name: "Q", color: "blue" }], map: { a: ["p", "q"], f: ["p"] } };
  assert.deepEqual(tr.revisar(tr.marcas(d, "p", orden), 7), [{ tipo: "hueco", de: 1, a: 4 }, { tipo: "sinResolver" }], "los datos de la versión anterior siguen valiendo");
  assert.deepEqual(tr.revisar(tr.marcas(d, "q", orden), 7), [{ tipo: "sinResolver" }, { tipo: "abandonada", de: 0 }]);
  d = { ...d, notas: { [tr.clave("a", "p")]: { fase: "resolucion", texto: "fin" } } };
  assert.ok(tr.revisar(tr.marcas(d, "p", orden), 7).some((a) => a.tipo === "tras"));
  assert.equal(tr.alternar(d, "a", "p").notas![tr.clave("a", "p")], undefined, "quitar el punto quita su nota");
  assert.deepEqual(tr.alternar(d, "b", "q").map.b, ["q"]);
  const sin = tr.borrar(d, "p");
  assert.deepEqual([sin.plots.length, sin.map.a, sin.map.f, Object.keys(sin.notas!)], [1, ["q"], [], []]);
  assert.deepEqual(tr.revisar([], 7), [{ tipo: "vacia" }]);
  console.log("arcos y tramas ok");
}

// creador de idiomas y sistemas de magia
{
  const l = await import("./idiomas/logica.ts");
  const { leerBase } = await import("./idiomas/base.ts");
  const tr = await import("./idiomas/traductor.ts");
  const { readFileSync } = await import("node:fs");
  const azar = l.azarDe("prueba");
  const i0 = { ...l.nuevoIdioma("1", "Prueba"), consonantes: "k t", vocales: "a", silabas: "CV", prohibidas: "kaka", minimo: 2, maximo: 2 };
  const vistas = new Set<string>();
  for (let n = 0; n < 40; n++) { const w = l.generar(i0, azar, vistas); if (!w) break; assert.match(w, /^([kt]a){2}$/); assert.ok(!w.includes("kaka") && !vistas.has(w)); vistas.add(w); }
  assert.equal(vistas.size, 3, "solo caben tata, kata y taka");
  assert.equal(l.generar({ ...i0, vocales: "" }, azar), "", "sin vocales no hay palabras");
  assert.match(l.generar({ ...i0, silabas: "C(V)n", prohibidas: "", minimo: 1, maximo: 1 }, azar), /^[kt]a?n$/);

  // diccionario completo desde el idioma base real
  const leer = (p: string) => readFileSync(new URL(`../../node_modules/${p}`, import.meta.url), "utf8");
  const base = leerBase(leer("dictionary-es/index.aff"), leer("dictionary-es/index.dic"), "es");
  assert.ok(base.lemas.length > 40000);
  assert.ok(base.origen("cantaban").includes("cantar") && base.origen("casas").includes("casa"), "de la forma a la palabra del diccionario");
  let i = l.nuevoIdioma("idioma-1", "Veyrano");
  const t0 = Date.now();
  const lex = l.lexicoCompleto(i, base.lemas, tr.GRAMATICALES);
  assert.ok(Date.now() - t0 < 5000, "el diccionario entero se calcula rápido");
  assert.equal(base.lemas.filter((x) => !lex.get(x)).length, 0, "todas las palabras tienen la suya");
  assert.ok(new Set(lex.values()).size > lex.size * 0.995, "casi sin homónimos");
  assert.equal(l.lexicoCompleto(i, base.lemas, tr.GRAMATICALES).get("dragón"), lex.get("dragón"), "estable");
  assert.notEqual(l.lexicoCompleto({ ...i, semilla: 1 }, ["dragón"]).get("dragón"), l.lexicoCompleto(i, ["dragón"]).get("dragón"));

  const analiza = (f: string) => tr.analizar(f, base, "es").map((x) => `${x.lema}:${x.tipo}${x.rasgos.length ? ":" + x.rasgos.join("+") : ""}`);
  assert.deepEqual(analiza("El rey tiene dos dragones rojos"), ["el:det", "rey:nombre", "tener:verbo", "dos:det", "dragón:nombre:plural", "rojo:adj:plural"]);
  assert.deepEqual(analiza("Nosotros cantábamos"), ["nosotros:pron", "cantar:verbo:imperfecto"]);
  assert.deepEqual(analiza("No he comido"), ["no:neg", "comer:verbo:pasado"]);
  assert.deepEqual(analiza("Voy a matar al rey"), ["matar:verbo:futuro", "a:prep", "el:det", "rey:nombre"]);
  assert.deepEqual(analiza("Ellos dijeron la verdad"), ["ellos:pron", "decir:verbo:pasado", "el:det", "verdad:nombre"]);
  assert.deepEqual(analiza("La niña cuenta una historia"), ["el:det", "niña:nombre", "contar:verbo", "un:det", "historia:nombre"]);

  assert.deepEqual(analiza("Cuando el sol salga iremos al mar"), ["cuando:conj", "el:det", "sol:nombre", "salir:verbo:subjuntivo", "ir:verbo:futuro", "a:prep", "el:det", "mar:nombre"]);
  assert.deepEqual(analiza("Ella puede ver las estrellas"), ["ella:pron", "poder:verbo", "ver:verbo", "el:det", "estrella:nombre:plural"]);
  assert.deepEqual(analiza("El niño perdió su espada"), ["el:det", "niño:nombre", "perder:verbo:pasado", "su:det", "espada:nombre"]);
  assert.deepEqual(analiza("No quiere que vuelvas"), ["no:neg", "querer:verbo", "que:conj", "volver:verbo:subjuntivo"]);

  const af = (rasgo: import("./idiomas/logica.ts").Rasgo, forma: string, tipo: "sufijo" | "prefijo" = "sufijo") => ({ id: rasgo, nombre: rasgo, rasgo, tipo, forma, clase: "verbo" as const });
  const fija = (significado: string, palabra: string) => ({ id: significado, significado, palabra, clase: "otro" as const });
  i = { ...i, orden: "SOV", adjetivo: "antes", articulos: false, afijos: [af("plural", "-i"), af("pasado", "ka-", "prefijo"), af("3s", "-t"), af("1s", "-m")], lexico: [fija("rey", "azor"), fija("ver", "mor"), fija("dragón", "zul"), fija("rojo", "pyr"), fija("no", "ny"), fija("yo", "ao")] };
  const di = (f: string, extra: Partial<import("./idiomas/logica.ts").Idioma> = {}, dialecto?: string) => tr.traducir({ ...i, ...extra }, f, { lang: "es", base, lexico: lex, nombres: new Set(["lucas"]), dialecto }).texto;
  assert.equal(di("El rey vio los dragones rojos."), "Azor pyr zuli kamort.", "reordena a SOV, quita artículos, pone plural, pasado y persona");
  assert.equal(di("El rey vio los dragones rojos.", { orden: "VSO", adjetivo: "después" }), "Kamort azor zuli pyr.");
  assert.equal(di("Yo no veo al rey.", {}, "z > s"), "Ao " + l.cambiar(i, lex.get("a")!, "z > s") + " asor ny morm.");
  assert.ok(di("Lucas vio un dragón.").startsWith("Lucas zul"), "los nombres propios se quedan");
  assert.ok(!di("Xqzt vio blorg.").includes("["), "ninguna palabra queda sin traducir");

  const en = leerBase(leer("dictionary-en/index.aff"), leer("dictionary-en/index.dic"), "en");
  assert.deepEqual(tr.analizar("The king will see two red dragons", en, "en").map((x) => `${x.lema}:${x.tipo}${x.rasgos.length ? ":" + x.rasgos.join("+") : ""}`), ["the:det", "king:nombre", "see:verbo:futuro", "two:det", "red:adj", "dragon:nombre:plural"]);

  const comp = l.completarGramatica(l.nuevoIdioma("2", "Otro"), Object.fromEntries(l.RASGOS.map((r) => [r, r])) as Record<import("./idiomas/logica.ts").Rasgo, string>, () => "x");
  assert.equal(comp.length, l.RASGOS.length);
  assert.equal(new Set(comp.map((a) => a.forma.replace(/-/g, ""))).size, comp.length, "afijos distintos");
  assert.equal(l.cambiar(i, "kaki", "k > ch / _i"), "kachi");
  assert.equal(l.cambiar(i, "pata", "t > d / V_V\nV > 0 / C_#"), "pad");
  assert.equal(l.cambiar(i, "a", "a > 0"), "a", "nunca vacía una palabra");
  assert.ok(l.dialectoAlAzar(i, l.azarDe("d")).split("\n").length >= 3);
  assert.deepEqual(l.enSonidos(i, "rhae"), ["rh", "ae"], "primero los sonidos largos");
  assert.match(l.glifo(i, "a"), /^M\d+ \d+([LQ][\d ]+)+$/);
  assert.ok(l.alfabetoSvg({ ...i, glifos: { a: "M0 0L1 1" } }).includes('d="M0 0L1 1"'));

  const m = await import("./magia/logica.ts");
  const s = m.nuevoSistema("1", "Sangre", "sencillo");
  assert.deepEqual(m.revisar(s).map((a) => a.tipo), ["sinFuente", "sinCoste", "sinLimites"]);
  const c = { ...s, nivel: "complejo" as const, dureza: 80, fuente: "x", coste: "y", limites: "z", debilidades: "w", escuelas: [{ id: "e", nombre: "Hierro", descripcion: "" }], hechizos: [{ id: "h", nombre: "Filo", escuela: "", rango: "", efecto: "", coste: "" }] };
  assert.deepEqual(m.revisar(c).map((a) => a.tipo), ["sinReglas", "hechizoSinCoste", "escuelaVacia"]);
  const idea = m.idea({ ...s, coste: "mío" }, true, () => 0);
  assert.ok(!("coste" in idea) && idea.fuente, "la idea al azar no pisa lo escrito");
  console.log("idiomas y magia ok");
}

// mesa de edición y kit de publicación
{
  const html = '<p>Dijo <strong>hola</strong> &amp; "adiós"...</p><ul><li><p>uno</p></li></ul><p>a<br>b</p>';
  assert.deepEqual(bloques(html).map((b) => b.texto), ['Dijo hola & "adiós"...', "uno", "a\nb"]);
  assert.equal(aplicar(html, 0, 5, 9, "chao"), html.replace("hola", "chao"), "conserva el formato");
  assert.equal(aplicar("<p>ab <em>cd</em> ef</p>", 0, 1, 7, "X"), "<p>aX<em></em>f</p>", "tramo que cruza marcas");
  assert.equal(aplicar("<p>a &lt; b</p>", 0, 0, 1, "<c>"), "<p>&lt;c&gt; &lt; b</p>", "se escapa lo que entra");

  const sucio = '<p>- Hola. —Dijo Ana,mirando "la casa".</p><p>Habían muchos perros...</p>';
  const r = corregirSeguras(sucio);
  assert.equal(r.html, "<p>—Hola —dijo Ana, mirando «la casa».</p><p>Habían muchos perros…</p>", "solo lo seguro; la gramática se decide a mano");
  assert.ok(r.n >= 5);
  assert.equal(corregirSeguras(r.html).n, 0, "estable");
  assert.equal(corregirSeguras("<p>—No sé —dijo—. Ya veremos.</p><p>El 3,5 y la web a.b.com</p>").n, 0, "no toca lo correcto");

  const libro: any = { id: "l", kind: "book", title: "L", children: [{ id: "c1", kind: "chapter", title: "Uno", content: sucio + "<p>Ana estaba triste y vio que llovía, logrando mojarse. —¡Fuera! —espetó.</p>", children: [] }, { id: "c2", kind: "chapter", title: "Dos", content: "", children: [] }] };
  const hs = revisarLibro(libro);
  for (const x of ["habian", "emocion", "filtro", "gerundio", "acotacion-recargada", "raya-inicio"]) assert.ok(hs.some((h) => h.regla === x), x);
  const g = hs.find((h) => h.regla === "habian")!;
  assert.ok(aplicar(libro.children[0].content, g.bloque, g.from, g.to, g.sug[0]).includes("Había muchos"));
  assert.ok(!revisarLibro(libro, "es", [g.id]).some((h) => h.id === g.id), "ignorados");
  assert.ok(revisarLibro(libro, "en").every((h) => !["habian", "filtro", "concordancia", "comillas"].includes(h.regla)), "en inglés, sin reglas de español");
  const inf = informe(libro, hs);
  assert.ok(inf[0].palabras > 10 && inf[0].dialogo > 0 && inf[1].avisos.includes("Vacío."));

  assert.ok(carta({ genero: "thriller" }, "Ruido", "Ana", 81234).includes("81.000 palabras"));
  assert.ok(dossierMd({ logline: "Una frase." }, "Ruido", "Ana").includes("## Logline"));
  console.log("edición ok");
}

// gramática, punto de vista, tiempo verbal, voces y otros idiomas
{
  const de = (texto: string, lang = "es") => revisarLibro({ id: "x", kind: "chapter", title: "", content: `<p>${texto}</p>`, children: [] }, lang);
  const reglas = (t: string, l?: string) => de(t, l).map((h) => h.regla);
  for (const mal of ["Vimos los casa vieja.", "Compró un casa.", "Tenía una perro.", "Miró este ventanas."]) assert.ok(reglas(mal).some((r) => r.startsWith("concordancia")) || mal.startsWith("Vimos"), mal);
  assert.ok(reglas("Hablaban de los casas.").includes("concordancia-prep"));
  for (const bien of ["El agua fría del río.", "Un día en el mapa de la ciudad.", "La mano, la foto y un artista.", "Este sistema de la canción y las ciudades.", "La miraba y los tomaba de la mano.", "Un poco de la otra parte, con la mañana.", "Una vez, al final del camino, en esta casa."]) assert.deepEqual(reglas(bien).filter((r) => r.startsWith("concordancia")), [], bien);
  assert.ok(reglas("Ellos tiene miedo.").includes("sujeto-verbo"));
  assert.equal(de("Ellos tiene miedo.").find((h) => h.regla === "sujeto-verbo")!.sug[0], "Ellos tienen");
  const orto = de("Si tu quieres, es para mi. Claro que si. ¿Que haces? No se.");
  for (const r of ["tu-tilde", "mi-tilde", "si-tilde", "interrogativo", "se-tilde"]) assert.ok(orto.some((h) => h.regla === r), r);
  assert.equal(orto.find((h) => h.regla === "interrogativo")!.sug[0], "Qué");
  assert.equal(corregirSeguras("<p>Es para mi.</p><p>Si tu quieres.</p>").html, "<p>Es para mí.</p><p>Si tú quieres.</p>");
  assert.deepEqual(de("Ayer le vi en la plaza.").find((h) => h.regla === "leismo")!.sug, ["lo vi", "la vi"]);
  assert.ok(!reglas("Le vio la cara.").includes("leismo"));
  assert.ok(reglas("La dije que no.").includes("laismo"));

  assert.deepEqual(separar("—Hola —dijo Ana—. Adiós.").dialogo.trim().replace(/\s+/g, " "), "Hola . Adiós.");
  const escena = (ps: string[], nombres: string[][] = []) => revisarEscena(ps.map((texto, bloque) => ({ texto, bloque })), "es", nombres).map((a) => a.regla);
  const base = ["Ella entró y miró la sala. Estaba vacía, como siempre había estado.", "Su hermano llegó tarde y dejó sus cosas. Ellos se sentaron y hablaron."];
  assert.deepEqual(escena(base), []);
  assert.ok(escena([...base, "Nadie dice nada y todos miran el reloj."]).includes("tiempo"));
  assert.ok(escena([...base, "Yo me levanté y recogí mis llaves."]).includes("narrador"));
  assert.deepEqual(escena([...base, "—Yo me voy, es mi turno —dijo."]), [], "el diálogo no cuenta");
  assert.ok(escena(["Ana pensó en su madre.", "Luis recordó aquel verano."], [["Ana"], ["Luis"]]).includes("cabeza"));
  assert.deepEqual(escena(["Ana pensó en su madre.", "Ana recordó aquel verano."], [["Ana"], ["Luis"]]), []);
  const porEscenas = revisarLibro({ id: "x", kind: "chapter", title: "", content: "<p>Ana pensó en ella.</p><hr><p>Luis recordó algo.</p>", children: [] }, "es", [], [["Ana"], ["Luis"]]);
  assert.ok(!porEscenas.some((h) => h.regla === "cabeza"), "cambiar de escena permite cambiar de personaje");

  const v = voces(["—¿Vienes? —preguntó Ana.", "—No puedo, de verdad que no puedo —dijo Luis.", "—¡Anda! —insistió Ana.", "—Nada.", "No hay diálogo."], [["Ana"], ["Luis"]]);
  assert.deepEqual(v.voces.map((x) => [x.nombre, x.intervenciones]), [["Luis", 1], ["Ana", 2]]);
  assert.equal(v.sinAtribuir, 1);
  assert.equal(v.voces[1].preguntas, 50);

  for (const [mal, regla] of [["I could of done it.", "en-of"], ["It was more then enough.", "en-than"], ["She saw a owl.", "en-an"], ["The the end.", "palabra-doble"], ["He walked really slowly.", "en-flojas"]]) assert.ok(reglas(mal, "en").includes(regla), mal);
  assert.ok(!reglas("A university and a one-off.", "en").includes("en-an"));
  assert.ok(reglas("Le chat chat dort.", "fr").includes("palabra-doble") && !reglas("Quoi ? Rien !", "fr").includes("espacio-signo"));
  assert.ok(reglas("Er kam , sah und ging.", "de").includes("espacio-signo"));

  console.log("edición avanzada ok");
}

// envíos
{
  const e = (x: Partial<Envio>): Envio => ({ id: "x", destino: "Agencia", tipo: "agente", fecha: "2026-10-01", estado: "enviado", semanas: 4, notas: "", ...x });
  const l = [e({ id: "a" }), e({ id: "b", estado: "pidio", semanas: 0 }), e({ id: "c", estado: "rechazo" }), e({ id: "d", fecha: "2026-11-20" })];
  assert.equal(limite(l[0]), "2026-10-29");
  assert.deepEqual(vencidos(l, "2026-12-04").map((x) => x.id), ["a"], "sin plazo o ya respondido no vence");
  assert.deepEqual(resumenEnvios(l), { total: 4, abiertos: 3, respondidos: 2, interes: 1, tasa: 25 });
  assert.equal(csv([e({ notas: 'dijo "sí", luego no' })], ["A"]).split("\n")[1], 'Agencia,agente,2026-10-01,enviado,4,2026-10-29,"dijo ""sí"", luego no"');
}

// publicación por entregas
{
  const html = '<p data-sp="x">Era <em>muy</em> tarde<span data-pie="una%20nota"></span>.</p><hr><p><strong>Fin</strong> &amp; ya</p><p><img src="data:image/jpeg;base64,AAA"></p>';
  assert.equal(formatear(html, "html"), '<p>Era <em>muy</em> tarde<sup>[1]</sup>.</p><p style="text-align:center">* * *</p><p><strong>Fin</strong> &amp; ya</p><p></p><p style="text-align:center">* * *</p><p><sup>[1]</sup> una nota</p>');
  assert.equal(formatear(html, "texto"), "Era muy tarde[1].\n\n* * *\n\nFin & ya\n\n* * *\n\n[1] una nota");
  assert.equal(formatear(html, "markdown"), "Era *muy* tarde[1].\n\n---\n\n**Fin** & ya\n\n---\n\n[1] una nota");
  assert.equal(formatear("<p>Era <em>muy</em></p><blockquote><p>cita</p></blockquote>", "bbcode"), "Era [i]muy[/i]\n\n[quote]cita[/quote]");
  const c = calendario(["1", "2", "3"], { "1": { id: "1", publicado: "2026-12-01" } }, "2026-12-04", 7);
  assert.deepEqual(c, { fechas: { "2": "2026-12-04", "3": "2026-12-11" }, reserva: 2, semanas: 2 });
}

// registro del proceso
{
  let r = anotar(undefined, "2026-12-03", { tecleado: 300, minutos: 5 });
  r = anotar(r, "2026-12-04", { tecleado: 100, pegado: 100, borrado: 7, minutos: 2 }, [{ fecha: "2026-12-04T10:00:00Z", cap: "c", n: 250 }]);
  r = anotar(r, "2026-12-04", { tecleado: 100 });
  assert.equal(r.desde, "2026-12-03");
  assert.deepEqual(r.dias["2026-12-04"], { tecleado: 200, pegado: 100, borrado: 7, minutos: 2 });
  assert.deepEqual(totales(r), { tecleado: 500, pegado: 100, borrado: 7, minutos: 7, dias: 2, pctTecleado: 83 });
  const h = await huella("hola");
  assert.equal(h, "b221d9dbb083a7f33428d7c2a3c3198ae925614d70210e28716ccaa7cd4ddb79");
  const tx = Object.fromEntries(["titulo", "obra", "autor", "palabras", "generado", "periodo", "tecleado", "pegado", "borrado", "minutos", "dias", "porDia", "fecha", "pegados", "huella", "huellaD", "aviso", "capitulo", "car"].map((k) => [k, k])) as any;
  const inf = informeHtml({ obra: "<Mi libro>", autor: "Ana", palabras: 1200, hash: h, registro: r, ahora: "2026-12-04T12:00:00Z", caps: { c: "Capítulo 1" }, tx, lang: "es" });
  assert.ok(inf.includes("&lt;Mi libro&gt;") && inf.includes(h) && inf.includes("Capítulo 1") && inf.includes("(83 %)"));
}
