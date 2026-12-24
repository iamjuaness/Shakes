import { strFromU8, unzipSync } from "fflate";
import { t } from "./i18n.ts";
import { esc, inline, mdBloques, plano } from "./leerMarkdown.ts";
import { cabe, enZip } from "./limites.ts";
import { leerWord, type ComentarioDocx } from "./leerWord.ts";
import type { Cambio } from "./registro.ts";
// Puro: Markdown / texto de DOCX -> escenas. Un título (#, o estilo Título/Heading) abre una escena nueva.
// n = nivel del título (1 = el más alto); html: texto de un párrafo ya con formato; bloque: elemento completo (lista, tabla, cita, imagen)
// The text of a title is `t`: the final one, or empty if the revision deleted the title. original: its text before the revision. html: its formats.
// coms: the comments of the chapter that have no words in the text.
export interface Bloque { h: boolean; t: string; n?: number; html?: string; bloque?: string; original?: string; coms?: string[] }
export type Tipo = "part" | "chapter" | "scene";
export interface Est { tipo: Tipo; titulo: string; html: string; hijos: Est[]; coms?: string[] }

export { mdBloques } from "./leerMarkdown.ts";

const ORDEN: Tipo[] = ["part", "chapter", "scene"];
const PALABRA: [RegExp, Tipo][] = [[/^(?:(?:primera|segunda|tercera|cuarta|quinta|sexta|última|first|second|third|fourth|fifth|last) )?(?:parte|part)\b/i, "part"], [/^(cap[ií]tulo|cap\.|chapter)\b/i, "chapter"], [/^(escena|scene)\b/i, "scene"]];

// Qué es cada nivel de título: por la palabra («Parte», «Capítulo», «Escena») y, si no, por cuántos niveles hay:
// 1 nivel = capítulos; 2 = capítulos y escenas; 3+ = partes, capítulos y escenas. Las escenas no son nodos: son
// cambios de escena (<hr>) dentro del capítulo. `conTitulo`: el documento traía además el título de la obra; entonces 2 = partes y
// capítulos (así exporta Shakes, y así no se pierde ningún nombre). `capitulo`: the level of a chapter, if the file says it.
export function tiposPorNivel(bloques: Bloque[], conTitulo = false, capitulo?: number): Map<number, Tipo> {
  const hs = bloques.filter((b) => b.h);
  const niveles = [...new Set(hs.map((b) => b.n ?? 1))].sort((a, b) => a - b);
  if (capitulo) return new Map(niveles.map((n) => [n, n < capitulo ? "part" : n === capitulo ? "chapter" : "scene"]));
  const out = new Map<number, Tipo>();
  for (const n of niveles) {
    const t = hs.find((b) => (b.n ?? 1) === n && PALABRA.some(([re]) => re.test(b.t)));
    if (t) out.set(n, PALABRA.find(([re]) => re.test(t.t))![1]);
  }
  niveles.forEach((n, i) => {
    if (out.has(n)) return;
    const prev = [...niveles.slice(0, i)].reverse().find((m) => out.has(m));
    const next = niveles.slice(i + 1).find((m) => out.has(m));
    const k = prev !== undefined ? ORDEN.indexOf(out.get(prev)!) + (i - niveles.indexOf(prev)) : next !== undefined ? ORDEN.indexOf(out.get(next)!) - (niveles.indexOf(next) - i) : (niveles.length === 1 ? 1 : niveles.length === 2 && !conTitulo ? i + 1 : i);
    out.set(n, ORDEN[Math.min(2, Math.max(0, k))]);
  });
  return out;
}

// Un documento que empieza por el título de la obra (un solo título del nivel más alto, con otros debajo): ese título no es un capítulo.
function sinTitulo(bs: Bloque[], capitulo?: number): Bloque[] {
  const hs = bs.filter((b) => b.h), alto = Math.min(...hs.map((b) => b.n ?? 1));
  const solo = bs[0]?.h && (bs[0].n ?? 1) === alto && hs.length > 1 && hs.filter((b) => (b.n ?? 1) === alto).length === 1 && (capitulo ? alto === 1 && alto < capitulo : !PALABRA.some(([re]) => re.test(bs[0].t)));
  return solo ? bs.slice(1) : bs;
}

// The blocks with the title of the work apart, and the type of each level. Shakes writes the titles of the text four levels below the title of the
// work, and «*by Author · year*» after it.
interface Preparado { bloques: Bloque[]; tipos: Map<number, Tipo>; obra: DatosObra }
export interface DatosObra { titulo?: string; autor?: string; descripcion?: string; idioma?: string }
export function preparar(entrada: Bloque[], capitulo?: number): Preparado {
  const todos = entrada.filter((b) => !b.h || b.t); // a title that the revision deleted
  let bloques = sinTitulo(todos, capitulo);
  const conTitulo = bloques !== todos, obra: DatosObra = conTitulo ? { titulo: todos[0].t } : {};
  if (conTitulo) {
    const ficha = /^<em>(?:(?:de|by) (.+?))?(?: · )?(\d{4})?<\/em>$/.exec(bloques[0]?.html ?? ""), cita = /^<blockquote><p>([^]*)<\/p><\/blockquote>$/.exec(bloques[1]?.bloque ?? "");
    if (ficha && (ficha[1] || ficha[2])) { if (ficha[1]) obra.autor = plano(ficha[1]); if (cita) obra.descripcion = plano(cita[1]); bloques = bloques.slice(cita ? 2 : 1); }
    const sub = capitulo ?? (todos[0].n ?? 1) + 3;
    bloques = bloques.map((b) => (b.h && (b.n ?? 1) > sub ? { h: false, t: b.t, bloque: `<h${Math.min(6, (b.n ?? 1) - sub)}>${b.html ?? esc(b.t)}</h${Math.min(6, (b.n ?? 1) - sub)}>` } : b));
  }
  return { bloques, tipos: tiposPorNivel(bloques, conTitulo, capitulo), obra };
}

// Arma el árbol del libro (partes y capítulos) con lo que el documento trae. El texto va en los capítulos: si una
// parte trae texto suelto se crea un «Capítulo 1» dentro. `titulo` nombra el texto anterior al primer título.
export function estructura(todos: Bloque[], titulo: string, nivelCapitulo?: number): Est[] {
  const { bloques, tipos } = preparar(todos, nivelCapitulo);
  const escena = Math.min(...[...tipos].filter(([, x]) => x === "scene").map(([n]) => n)); // los títulos por debajo de la escena son subtítulos del texto
  const raiz: Est[] = [];
  const pila: Est[] = []; // camino abierto, de fuera adentro
  const rango = (t: Tipo) => ORDEN.indexOf(t);
  let cap: Est | null = null;
  const nuevo = (tipo: Tipo, t: string): Est => ({ tipo, titulo: t, html: "", hijos: [] });
  const capitulo = () => {
    if (cap) return cap;
    cap = nuevo("chapter", pila.length ? `${t("kindT.chapter")} 1` : titulo);
    (pila.length ? pila[pila.length - 1].hijos : raiz).push(cap);
    return cap;
  };
  for (const b of bloques) {
    const tipo = b.h ? tipos.get(b.n ?? 1)! : null;
    const anotar = (e: Est) => { if (b.coms) e.coms = [...(e.coms ?? []), ...b.coms]; return e; };
    if (tipo === "scene" && (b.n ?? 1) > escena) { anotar(capitulo()).html += `<h2>${b.html ?? esc(b.t)}</h2>`; continue; }
    if (tipo === "scene") { const c = anotar(capitulo()); if (c.html) c.html += "<hr>"; continue; }
    if (tipo) {
      const e = anotar(nuevo(tipo, b.t));
      while (pila.length && rango(pila[pila.length - 1].tipo) >= rango(e.tipo)) pila.pop();
      (pila.length ? pila[pila.length - 1].hijos : raiz).push(e);
      pila.push(e);
      cap = tipo === "chapter" ? e : null;
    } else if (/^(?:\*\s*){3}$/.test(b.t)) { const c = capitulo(); if (c.html) c.html += "<hr>"; }
    else anotar(capitulo()).html += b.bloque ?? `<p>${b.html ?? inline(b.t)}</p>`;
  }
  return raiz;
}

// ---------- Leer un documento ----------
// capitulo: the level of the titles of a chapter, if the file says it. cambios: the recorded changes, whose marks are in the text (REV-04).
export interface Documento extends DatosObra { bloques: Bloque[]; capitulo?: number; comentarios: ComentarioDocx[]; cambios: Cambio[]; avisos: Aviso[] }
export interface Aviso { que: "escenas" | "imagenes" | "objetos" | "codificacion" | "filas"; n: number }

// Texto de un archivo: UTF-8, UTF-16 con marca o, si no es UTF-8 válido, Windows-1252 (Bloc de notas antiguo).
export function textoDe(b: Uint8Array): { texto: string; antiguo: boolean } {
  if ((b[0] === 0xff && b[1] === 0xfe) || (b[0] === 0xfe && b[1] === 0xff)) return { texto: new TextDecoder(b[0] === 0xff ? "utf-16le" : "utf-16be").decode(b), antiguo: false };
  try { return { texto: new TextDecoder("utf-8", { fatal: true }).decode(b), antiguo: false }; }
  catch { return { texto: new TextDecoder("windows-1252").decode(b), antiguo: true }; }
}
const MIME: Record<string, string> = { jpg: "jpeg", jpeg: "jpeg", png: "png", gif: "gif", bmp: "bmp", webp: "webp" };
const enBase64 = (b: Uint8Array) => { let s = ""; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000)); return btoa(s); };

// The properties of a Word file (EXP-07): `dc:title` and the others of docProps/core.xml.
const propiedad = (xml: string | undefined, n: string) => plano(new RegExp(`<${n}(?: [^>]*)?>([^<]*)</${n}>`).exec(xml ?? "")?.[1] ?? "") || undefined;

// Lee Markdown, texto o Word. Los avisos dicen lo que el documento trae y Shakes no puede conservar.
export function leerDocumento(nombre: string, datos: Uint8Array): Documento {
  const avisos: Aviso[] = [];
  const avisa = (que: Aviso["que"], n: number) => { if (n) avisos.push({ que, n }); };
  let d: Omit<Documento, "avisos">;
  cabe(datos.length);
  if (/\.docx$/i.test(nombre)) {
    const z = unzipSync(datos, { filter: enZip((n) => /^(?:word|docProps)\//.test(n)) });
    const leer = (n: string) => (z[n] ? strFromU8(z[n]) : undefined), doc = leer("word/document.xml");
    if (!doc) throw new Error("sin documento");
    let perdidas = 0;
    const imagen = (ruta: string) => {
      const b = z[ruta.startsWith("/") ? ruta.slice(1) : "word/" + ruta], mime = MIME[ruta.split(".").pop()!.toLowerCase()];
      if (b && mime) return `data:image/${mime};base64,${enBase64(b)}`;
      perdidas++;
    };
    const capitulo = Number(/name="ShakesCapitulo"[^>]*>\s*<vt:i4>(\d)</.exec(leer("docProps/custom.xml") ?? "")?.[1]) || undefined, core = leer("docProps/core.xml");
    const w = leerWord(doc, { capitulo, imagen, notas: leer("word/footnotes.xml"), finales: leer("word/endnotes.xml"), estilos: leer("word/styles.xml"), numeracion: leer("word/numbering.xml"), relaciones: leer("word/_rels/document.xml.rels"), comentarios: leer("word/comments.xml"), hilos: leer("word/commentsExtended.xml") });
    d = { ...w, capitulo, titulo: propiedad(core, "dc:title"), autor: propiedad(core, "dc:creator"), idioma: propiedad(core, "dc:language"), descripcion: propiedad(core, "dc:description") };
    avisa("imagenes", perdidas);
    avisa("filas", w.filas);
    avisa("objetos", (doc.match(/<m:oMath>|<w:object[ >]|<c:chart /g) ?? []).length);
  } else {
    const { texto, antiguo } = textoDe(datos);
    d = { bloques: mdBloques(texto), comentarios: [], cambios: [] };
    avisa("codificacion", antiguo ? 1 : 0);
  }
  return terminar(d, avisos);
}
// The data of the work that the text itself says, and the warnings that all the formats share. The HTML pages end here too (leerPagina.ts).
export function terminar(d: Omit<Documento, "avisos">, avisos: Aviso[]): Documento {
  // El nombre de una escena no se guarda (es un cambio de escena dentro del capítulo): se avisa si decía algo.
  const { bloques: util, tipos, obra } = preparar(d.bloques, d.capitulo), nivel = Math.min(...[...tipos].filter(([, x]) => x === "scene").map(([n]) => n));
  const n = util.filter((b) => b.h && (b.n ?? 1) === nivel && !/^(escena|scene)?\s*[\divxlc.]*$/i.test(b.t)).length;
  if (n) avisos.push({ que: "escenas", n });
  return { ...obra, ...Object.fromEntries(Object.entries(d).filter(([, v]) => v !== undefined)), avisos } as Documento;
}
