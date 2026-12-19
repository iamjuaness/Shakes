// Publicación (PUB-01 perfiles de salida, PUB-02 control previo). Todo puro, sin imports de ejecución, para probarlo con node.
// Test: node src/publicacion.test.ts
import type { Node } from "./tree.ts";

export type Salida = "pdf" | "docx" | "epub" | "md" | "html";
// Un perfil recuerda cómo se exporta: formato de salida y preajuste de maquetación. Los propios viven en `project.ext.perfiles`.
export interface Perfil { id: string; nombre: string; salida: Salida; preajuste?: string; propio?: boolean }

export const PERFILES_BASE: { id: string; es: string; en: string; salida: Salida; preajuste?: string }[] = [
  { id: "novela-pdf", es: "Novela impresa (PDF 5,5 × 8,5\")", en: "Printed novel (PDF 5.5 × 8.5\")", salida: "pdf", preajuste: "novela" },
  { id: "comercial-pdf", es: "Novela comercial (PDF 6 × 9\")", en: "Trade novel (PDF 6 × 9\")", salida: "pdf", preajuste: "comercial" },
  { id: "manuscrito-docx", es: "Manuscrito para editorial (Word)", en: "Submission manuscript (Word)", salida: "docx", preajuste: "manuscrito-a4" },
  { id: "ebook", es: "Libro electrónico (EPUB)", en: "E-book (EPUB)", salida: "epub" },
];

export const leerPerfiles = (ext: Record<string, any> | undefined): Perfil[] =>
  Array.isArray(ext?.perfiles) ? ext!.perfiles.filter((p: any) => p && typeof p.id === "string" && typeof p.nombre === "string" && ["pdf", "docx", "epub", "md", "html"].includes(p.salida)).map((p: Perfil) => ({ ...p, propio: true })) : [];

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
export interface Problema { id: string; gravedad: Gravedad; mensaje: string; nodoId?: string }

const texto = (html = "") => html.replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").trim();

// Problemas que conviene ver ANTES de exportar. Los de gravedad «error» producirían un archivo roto o vacío.
export function controlPrevio(obra: Node, salida: Salida, en = false): Problema[] {
  const out: Problema[] = [];
  const p = (id: string, gravedad: Gravedad, es: string, ing: string, nodoId?: string) => out.push({ id, gravedad, mensaje: en ? ing : es, ...(nodoId ? { nodoId } : {}) });
  const hojas: Node[] = [];
  const ver = (n: Node) => { if (n.kind === "chapter" || n.kind === "scene") hojas.push(n); n.children.forEach(ver); };
  ver(obra);
  const conTexto = hojas.filter((h) => texto(h.content));
  if (!conTexto.length) p("sin-texto", "error", "La obra no tiene texto que exportar.", "The work has no text to export.");
  for (const h of hojas) {
    if (!h.title.trim()) p("sin-titulo", "aviso", "Hay un capítulo sin título.", "A chapter has no title.", h.id);
    else if (!texto(h.content)) p("vacio", "aviso", `«${h.title}» está vacío.`, `“${h.title}” is empty.`, h.id);
    const alt = [...(h.content ?? "").matchAll(/<img\b[^>]*>/gi)].filter((m) => !/\balt="[^"]+"/i.test(m[0])).length;
    if (alt) p("sin-alt", "aviso", `«${h.title}» tiene ${alt} imagen(es) sin texto alternativo.`, `“${h.title}” has ${alt} image(s) without alt text.`, h.id);
  }
  if (!obra.title.trim() || /^(untitled|sin título)$/i.test(obra.title.trim())) p("titulo-obra", "aviso", "La obra no tiene título.", "The work has no title.");
  if (salida !== "md" && !obra.meta?.author?.trim()) p("autor", "aviso", "Falta el autor en los datos de la obra.", "The author is missing from the work details.");
  if (salida === "epub" && !obra.meta?.cover) p("portada", "aviso", "El EPUB saldrá sin portada.", "The EPUB will have no cover.");
  return out;
}
