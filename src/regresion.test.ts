// Regresión de las salidas (PUB-08): una obra fija de cada tipo se exporta a todos los formatos y se compara con lo guardado
// en regresion.json. Se compara la estructura (estilos, etiquetas, texto y reparto en páginas), no los bytes.
// Ejecutar: node src/regresion.test.ts. Si el cambio es querido: node src/regresion.test.ts --actualizar, y revisar el diff.
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { componer } from "./maqueta/componer.ts";
import { ajustesDe, preajuste } from "./maqueta/ajustes.ts";
import { leerFuente } from "./maqueta/fuentes.ts";
import { guionPdf } from "./guion/pdf.ts";
import { printHtml, toDocxFiles, toEpubFiles } from "./export.ts";
import { toFountain, toLatex } from "./formatos.ts";
import { perfilesPara } from "./publicacion.ts";
import { FORMATOS, type Formato, type Node } from "./tree.ts";
import { toMarkdown } from "./markdown.ts";
import { validarDocx, validarEpub, validarPdf } from "./validar.ts";

const PROSA = `<h2>Un apartado</h2><p>La lluvia <em>no</em> paraba &amp; <strong>nadie</strong> miraba el reloj.</p><p>—¿Quién es? —dijo ella—. Nadie contesta.<span data-pie="${encodeURIComponent("Una nota al pie.")}"></span></p><hr><blockquote><p>Una cita.</p></blockquote><ul><li><p>pan</p></li><li><p>sal</p></li></ul><ol><li><p>uno</p></li><li><p>dos</p></li></ol><pre><code>let x = 1;</code></pre><table><tbody><tr><th><p>Día</p></th><th><p>Hora</p></th></tr><tr><td><p>lunes</p></td><td><p>6</p></td></tr></tbody></table>`;
const VERSO = "<p>La sal en la ventana,<br>la sal en la palabra,</p><p>y nadie que la nombre.</p>";
const GUION = '<p data-sp="heading">int. faro - noche</p><p data-sp="action">Suena la lluvia.</p><p data-sp="character">Irene</p><p data-sp="paren">en voz baja</p><p data-sp="dialogue">¿Quién es?</p><p data-sp="transition">corte a:</p>';
const obra = (f: Formato): Node => {
  const guion = FORMATOS[f].base === "script";
  const hoja = (n: number): Node => ({ id: `h${n}`, kind: guion ? "scene" : "chapter", title: `${FORMATOS[f].u[0]} ${n}`, content: guion ? GUION : f === "poetry" ? VERSO : PROSA, children: [] });
  return { id: "o", kind: guion ? "script" : "book", title: "La obra", meta: { formato: f, author: "Autoría", year: "2026", blurb: "Una sinopsis." }, children: [hoja(1), hoja(2)] };
};
const archivo = (e: string, s: string) => new Uint8Array(readFileSync(`node_modules/@fontsource/eb-garamond/files/eb-garamond-${s}-${e}.woff`));
const fuente = (e: string) => leerFuente(...["latin", "latin-ext"].map((s) => archivo(e, s)));
const familia = { r: fuente("400-normal"), i: fuente("400-italic"), b: fuente("700-normal"), bi: fuente("700-italic") };
const plano = (x: string) => x.replace(/<[^>]+>/g, "");

const hecho: Record<string, Record<string, unknown>> = {};
for (const f of Object.keys(FORMATOS) as Formato[]) {
  const o = obra(f), a = ajustesDe(), dx = toDocxFiles(o, "A4", a, "es"), ep = toEpubFiles(o, "es", a);
  assert.deepEqual([validarDocx(dx), validarEpub(ep)], [[], []], f);
  const r: Record<string, unknown> = {
    md: toMarkdown(o).split("\n"), tex: toLatex(o).split("\n"), fountain: toFountain(o).split("\n"),
    html: printHtml(o).replace(/^[\s\S]*<body[^>]*>/, "").replace(/(<\/(?:p|h\d|li|tr|section|div)>)/g, "$1\n").split("\n"),
    docx: [...String(dx["word/document.xml"]).matchAll(/<w:p[ >][\s\S]*?<\/w:p>/g)].map(([p]) => `${p.match(/<w:pStyle w:val="([^"]+)"/)?.[1] ?? "-"}|${plano(p)}`),
    epub: Object.fromEntries(Object.entries(ep).filter(([k]) => k.endsWith(".xhtml")).map(([k, v]) => [k, String(v).replace(/^[\s\S]*<body[^>]*>/, "").replace(/<\/body>[\s\S]*$/, "").trim()])),
  };
  if (o.kind === "script") {
    const pdf = await guionPdf(o, "A4", "es");
    assert.deepEqual(validarPdf(pdf), [], f);
    r.pdf = { paginas: new TextDecoder("latin1").decode(pdf).match(/\/Type\s*\/Page\b/g)?.length ?? 0 };
  } else for (const p of perfilesPara(f)) if (p.salida === "pdf") {
    const m = componer(o, p.preajuste ? preajuste(a, p.preajuste) : a, familia, "es");
    // Por renglón: posición redondeada a puntos enteros y texto; así un cambio de una décima no hace ruido.
    r[p.id] = m.paginas.map((pag) => { const ls = new Map<number, string>(); for (const t of pag.textos) ls.set(Math.round(t.y), (ls.get(Math.round(t.y)) ?? "") + t.s); return [...ls].map(([y, s]) => `${y} ${s}`); });
  }
  hecho[f] = r;
}

const RUTA = new URL("./regresion.json", import.meta.url);
if (process.argv.includes("--actualizar")) {
  writeFileSync(RUTA, JSON.stringify(hecho, null, 1) + "\n");
  console.log("regresion.json actualizado: revisa el diff antes de guardarlo.");
} else {
  const antes = JSON.parse(readFileSync(RUTA, "utf8"));
  for (const f of Object.keys(hecho)) for (const k of Object.keys(hecho[f])) assert.deepEqual(JSON.parse(JSON.stringify(hecho[f][k])), antes[f]?.[k], `${f} · ${k}: la salida cambió`);
  console.log("regresion ok");
}
