// Publicación (PUB-01 perfiles de salida, PUB-02 control previo). Todo puro, para probarlo con node.
// Test: node src/publicacion.test.ts
import { controlCitas, usaFuentes, type Hallazgo } from "./investigacion/control.ts";
import { t } from "./i18n.ts";
import type { Ajustes } from "./maqueta/ajustes.ts";
import type { Fallo } from "./maqueta/componer.ts";
import { conRotulos } from "./maqueta/preliminares.ts";
import { textoDe } from "./texto.ts";
import { find, obraFinal, type Formato, type Node } from "./tree.ts";

export type Salida = "pdf" | "docx" | "epub" | "md" | "html" | "fountain";
// Un perfil recuerda cómo se exporta: formato de salida y preajuste de maquetación. Los propios viven en `project.ext.perfiles`.
export interface Perfil { id: string; nombre: string; salida: Salida; preajuste?: string; propio?: boolean }

// `para`: tipos de obra a los que sirve; sin él, a todos los libros en prosa o verso (no a los guiones).
const NARRATIVA: Formato[] = ["novel", "short"], GUIONES: Formato[] = ["film", "theatre", "comic", "audio"];
export const PERFILES_BASE: { id: string; es: string; en: string; salida: Salida; preajuste?: string; para?: Formato[] }[] = [
  { id: "novela-pdf", es: "Novela impresa (PDF 5,5 × 8,5\")", en: "Printed novel (PDF 5.5 × 8.5\")", salida: "pdf", preajuste: "novela", para: NARRATIVA },
  { id: "comercial-pdf", es: "Novela comercial (PDF 6 × 9\")", en: "Trade novel (PDF 6 × 9\")", salida: "pdf", preajuste: "comercial", para: NARRATIVA },
  { id: "poemario-pdf", es: "Poemario (PDF A5)", en: "Poetry collection (PDF A5)", salida: "pdf", preajuste: "a5", para: ["poetry"] },
  { id: "ensayo-pdf", es: "Ensayo impreso (PDF 6 × 9\")", en: "Printed essay (PDF 6 × 9\")", salida: "pdf", preajuste: "comercial", para: ["essay"] },
  { id: "articulo-html", es: "Artículo para la web (HTML)", en: "Web article (HTML)", salida: "html", para: ["article"] },
  { id: "diario-pdf", es: "Diario impreso (PDF 5 × 8\")", en: "Printed diary (PDF 5 × 8\")", salida: "pdf", preajuste: "pequeno", para: ["diary"] },
  { id: "cartas-pdf", es: "Epistolario (PDF A5)", en: "Collected letters (PDF A5)", salida: "pdf", preajuste: "a5", para: ["letters"] },
  { id: "guion-pdf", es: "Guion con formato de industria (PDF)", en: "Industry-format script (PDF)", salida: "pdf", para: GUIONES },
  { id: "guion-docx", es: "Guion para editar (Word)", en: "Editable script (Word)", salida: "docx", para: GUIONES },
  { id: "guion-fountain", es: "Guion en Fountain", en: "Fountain script", salida: "fountain", para: ["film"] },
  { id: "manuscrito-docx", es: "Manuscrito para editorial (Word)", en: "Submission manuscript (Word)", salida: "docx", preajuste: "manuscrito-a4" },
  { id: "ebook", es: "Libro electrónico (EPUB)", en: "E-book (EPUB)", salida: "epub" },
];
// Una saga o un universo no tienen formato propio: se tratan como novela.
export const perfilesPara = (f: Formato = "novel") => PERFILES_BASE.filter((p) => (p.para ? p.para.includes(f) : !GUIONES.includes(f)));

export const leerPerfiles = (ext: Record<string, any> | undefined): Perfil[] =>
  Array.isArray(ext?.perfiles) ? ext!.perfiles.filter((p: any) => p && typeof p.id === "string" && typeof p.nombre === "string" && ["pdf", "docx", "epub", "md", "html", "fountain"].includes(p.salida)).map((p: Perfil) => ({ ...p, propio: true })) : [];

// Nombre repetido (sin mayúsculas): reemplaza el perfil anterior en vez de duplicarlo.
export function guardarPerfil(ps: Perfil[], nombre: string, salida: Salida, preajuste?: string, id = crypto.randomUUID()): Perfil[] {
  const n = nombre.trim();
  if (!n) return ps;
  const previo = ps.find((p) => p.nombre.toLowerCase() === n.toLowerCase());
  const nuevo: Perfil = { id: previo?.id ?? id, nombre: n, salida, ...(preajuste ? { preajuste } : {}) };
  return previo ? ps.map((p) => (p === previo ? nuevo : p)) : [...ps, nuevo];
}
export const quitarPerfil = (ps: Perfil[], id: string): Perfil[] => ps.filter((p) => p.id !== id);

// ---------- Control previo ----------
export type Gravedad = "error" | "aviso";
// The place of the problem: a chapter (`nodoId`), the data of the work, or the page «Maquetar».
// `sitio`: the place in the text of the chapter: a selector for the editor, or a position.
export interface Problema { id: string; gravedad: Gravedad; mensaje: string; nodoId?: string; lugar?: "datos" | "maqueta" | "fuentes"; sitio?: string | Hallazgo["lugar"] }
const laImagen = (alt?: string) => (alt ? `img[alt=${JSON.stringify(alt)}]` : 'img[alt=""]');
// What the control needs to know about the pages: the Worker gives it with the PDF, and the page «Maquetar» has it for its preview (MAQ-11).
// licencia: a font that its license does not let the app embed. sinPerfil: a color profile that is not on this computer.
export interface Compuesta { paginas: number; fallos: Fallo[]; licencia?: string; sinPerfil?: string }

// How a list on the screen shows the problems: the errors first.
export const ordenados = (ps: Problema[]) => [...ps].sort((x, y) => Number(y.gravedad === "error") - Number(x.gravedad === "error"));
export const lineaDe = (x: Problema) => ({ texto: x.mensaje, grave: x.gravedad === "error", ir: !!(x.nodoId || x.lugar) });

export function isbnValido(x: string): boolean {
  const s = x.replace(/[\s-]/g, "").toUpperCase(), suma = (peso: (i: number) => number) => [...s].reduce((n, c, i) => n + (c === "X" ? 10 : Number(c)) * peso(i), 0);
  return /^\d{9}[\dX]$/.test(s) ? suma((i) => 10 - i) % 11 === 0 : /^97[89]\d{10}$/.test(s) && suma((i) => (i % 2 ? 3 : 1)) % 10 === 0;
}

const texto = (html?: string) => textoDe(html).trim();

// Problemas que conviene ver ANTES de exportar. Los de gravedad «error» producirían un archivo roto o vacío.
// `proyecto`: what the control of the citations needs (INV-06).
// `original`: with its recorded changes: a change without a decision is an error. `diseno`: the settings of the pages, and the pages of a PDF.
export function controlPrevio(original: Node, salida: Salida, proyecto?: { ext?: Record<string, any>; lang: string; raiz: Node }, diseno?: { a: Ajustes; m?: Compuesta }): Problema[] {
  const out: Problema[] = [], obra = obraFinal(original);
  const p = (id: string, gravedad: Gravedad, mensaje: string, nodoId?: string, lugar?: Problema["lugar"], sitio?: Problema["sitio"]) => out.push({ id, gravedad, mensaje, ...(nodoId ? { nodoId } : {}), ...(lugar ? { lugar } : {}), ...(sitio ? { sitio } : {}) });
  const hojas: Node[] = [];
  const ver = (n: Node) => { if (n.kind === "chapter" || n.kind === "scene") hojas.push(n); n.children.forEach(ver); };
  ver(obra);
  const conTexto = hojas.filter((h) => texto(h.content));
  if (!conTexto.length) p("sin-texto", "error", t("ctl.sinTexto"));
  for (const h of hojas) {
    if (!h.title.trim()) p("sin-titulo", "aviso", t("ctl.sinTitulo"), h.id);
    else if (!texto(h.content)) p("vacio", "aviso", t("ctl.vacio", { t: h.title }), h.id);
    const alt = [...(h.content ?? "").matchAll(/<img\b[^>]*>/gi)].filter((m) => !/\balt="[^"]+"/i.test(m[0])).length;
    if (alt) p("sin-alt", "aviso", t("ctl.sinAlt", { t: h.title, n: alt }), h.id, undefined, laImagen());
    // The export makes a JPEG of each picture before this control: what is not one is not readable.
    if (salida === "pdf" || salida === "docx" || salida === "epub") for (const [img] of (h.content ?? "").matchAll(/<img\b(?![^>]*\ssrc="data:image\/jpeg)[^>]*>/gi)) p("imagen", "error", t("ctl.imagen", { t: h.title, d: /\salt="([^"]+)"/.exec(img)?.[1] ?? "?" }), h.id, undefined, laImagen(/\salt="([^"]+)"/.exec(img)?.[1]));
    // Word can have the changes: the export asks for it.
    const sin = salida === "docx" ? 0 : new Set([...(find(original, h.id)?.content ?? "").matchAll(/\sdata-r(?:f|p)?="([^"]+)"/g)].flatMap((m) => m[1].split(" ").map((x) => x.replace(/^(?:ins|del):/, "")))).size;
    if (sin) p("revision", "error", t("ctl.revision", { t: h.title, n: sin }), h.id, undefined, "[data-r],[data-rf],[data-rp]");
  }
  if (!obra.title.trim() || /^(untitled|sin título)$/i.test(obra.title.trim())) p("titulo-obra", "aviso", t("ctl.tituloObra"), undefined, "datos");
  if (salida !== "md" && !obra.meta?.author?.trim()) p("autor", "aviso", t("ctl.autor"), undefined, "datos");
  if (proyecto && usaFuentes(proyecto.raiz, proyecto.ext)) {
    const c = controlCitas(obra, proyecto.ext, proyecto.lang, proyecto.raiz);
    const porCapitulo = (hs: Hallazgo[], que: string, gravedad: Gravedad, clave: "ctl.citaBorrada" | "ctl.sinFuente" | "ctl.sinPagina") => { const caps = new Map<Node, Hallazgo[]>(); for (const h of hs) caps.set(h.cap, [...(caps.get(h.cap) ?? []), h]); caps.forEach((suyos, cap) => p(que, gravedad, t(clave, { t: cap.title, n: suyos.length }), cap.id, undefined, suyos[0].lugar)); };
    porCapitulo(c.borradas, "cita-borrada", "error", "ctl.citaBorrada");
    porCapitulo(c.sinFuente, "cita-sin-fuente", "aviso", "ctl.sinFuente");
    porCapitulo(c.sinPagina, "cita-sin-pagina", "aviso", "ctl.sinPagina");
    if (c.sinCitar.length) p("fuentes-sin-citar", "aviso", t("ctl.sinCitar", { n: c.sinCitar.length }), undefined, "fuentes");
  }
  if (salida === "epub" && !obra.meta?.cover) p("portada", "aviso", t("ctl.portada"), undefined, "datos");
  if (diseno && (salida === "pdf" || salida === "docx" || salida === "epub") && obra.kind !== "script") out.push(...controlDiseno(obra, diseno.a, proyecto?.lang ?? "es", diseno.m));
  return out;
}

// The part of the control that comes from the settings and from the pages. The page «Maquetar» shows it below its preview.
export function controlDiseno(obra: Node, a: Ajustes, lang: string, m?: Compuesta): Problema[] {
  const out: Problema[] = [], p = (id: string, gravedad: Gravedad, mensaje: string, lugar: Partial<Problema> = { lugar: "maqueta" }) => { out.push({ id, gravedad, mensaje, ...lugar }); };
  const isbn = a.isbn || obra.meta?.isbn || "", manuscrito = a.cabecera === "manuscrito", imprenta = a.uso === "imprenta";
  if (isbn.trim() && !isbnValido(isbn)) p("isbn", "aviso", t("ctl.isbn", { n: isbn }), { lugar: a.isbn ? "maqueta" : "datos" });
  if (!conRotulos(lang)) p("rotulos", "aviso", t("ctl.rotulos", { n: lang }));
  if (!m) return out;
  // One line for each kind of problem of a chapter.
  const grupos = new Map<string, { f: Fallo; datos: Set<string> }>();
  for (const f of m.fallos) { const k = `${f.que}|${f.que === "glifo" ? "" : f.nodo ?? ""}`; (grupos.get(k) ?? grupos.set(k, { f, datos: new Set() }).get(k)!).datos.add(f.dato); }
  for (const { f, datos } of grupos.values()) {
    const nodo = f.nodo ? find(obra, f.nodo) : undefined, d = [...datos].slice(0, f.que === "glifo" ? 20 : 3).join(f.que === "glifo" ? " " : "», «");
    p(f.que === "pobre" ? "ppp" : f.que, f.que === "pobre" ? "aviso" : "error", t(`ctl.${f.que}`, { t: nodo?.title ?? obra.title, d, n: datos.size }), nodo && f.que !== "glifo" ? { nodoId: nodo.id, ...(f.que === "imagen" || f.que === "pobre" ? { sitio: laImagen(f.dato) } : {}) } : { lugar: "maqueta" });
  }
  if (m.licencia) p("licencia", "error", t("mq.f.licencia", { n: m.licencia }));
  if (m.sinPerfil) p("perfil", "aviso", t("ctl.perfil", { n: m.sinPerfil }));
  if (a.fuente === "courier" && !manuscrito) p("courier", imprenta ? "error" : "aviso", t("ctl.courier"));
  if (manuscrito) return out;
  // What a print shop usually asks for, for example KDP.
  const n = m.paginas, minimo = n <= 150 ? 9.6 : n <= 300 ? 12.7 : n <= 500 ? 15.9 : n <= 700 ? 19.1 : 22.3;
  if (a.int < minimo) p("margen-int", "aviso", t("ctl.margenInt", { n, m: String(minimo).replace(".", t("ctl.coma")) }));
  if (Math.min(a.sup, a.inf, a.ext) < 6.4) p("margen-ext", "aviso", t("ctl.margenExt"));
  if (n < 24) p("pocas", "aviso", t("ctl.pocas"));
  if (n > 828) p("muchas", "aviso", t("ctl.muchas"));
  return out;
}
