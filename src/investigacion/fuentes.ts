// The sources, the research notes and the citation settings of a project (INV-01, INV-04, INV-05). Pure.
// They live in `ext.fuentes`, `ext.notasInv` and `ext.citas`. What comes from a file is checked here before the app uses it.
// Test: node src/investigacion/fuentes.test.ts
import { countWords, type Formato, type Node } from "../tree.ts";
import { htmlFinal, nfc } from "../texto.ts";

export const TIPOS = ["libro", "capitulo", "articulo", "web", "tesis", "prensa", "audiovisual", "otro"] as const;
export type TipoFuente = (typeof TIPOS)[number];
export const ROLES = ["autor", "editor", "traductor"] as const;
export type Rol = (typeof ROLES)[number];
export interface Autor { apellido: string; nombre?: string; rol?: Rol } // without `nombre`: an institution, or a person with one name
// `contenedor`: the book of a chapter, the journal, the newspaper or the web site. `fecha` and `consultado`: 2024, 2024-05 or 2024-05-31.
// `editorial`: also the university of a thesis. `adjunto`: the PDF (adjuntos.ts).
const TEXTOS = ["contenedor", "editorial", "lugar", "edicion", "fecha", "volumen", "numero", "paginas", "doi", "isbn", "url", "consultado", "idioma", "adjunto"] as const;
export type CampoTexto = (typeof TEXTOS)[number];
export interface Fuente extends Partial<Record<CampoTexto, string>> { id: string; tipo: TipoFuente; autores: Autor[]; titulo: string; etiquetas?: string[] }
// The fields that the form shows for each type. A field that has data is always on the screen.
const COMUNES: CampoTexto[] = ["fecha", "url", "consultado", "doi", "idioma"];
export const CAMPOS: Record<TipoFuente, CampoTexto[]> = {
  libro: ["editorial", "lugar", "edicion", "volumen", "isbn", ...COMUNES],
  capitulo: ["contenedor", "paginas", "editorial", "lugar", "edicion", "volumen", "isbn", ...COMUNES],
  articulo: ["contenedor", "volumen", "numero", "paginas", ...COMUNES],
  web: ["contenedor", "editorial", "fecha", "url", "consultado", "idioma"],
  tesis: ["editorial", "lugar", "contenedor", ...COMUNES],
  prensa: ["contenedor", "paginas", "lugar", "fecha", "url", "consultado", "idioma"],
  audiovisual: ["contenedor", "editorial", "fecha", "url", "consultado", "idioma"],
  otro: [...TEXTOS].filter((x) => x !== "adjunto"),
};

export const TIPOS_NOTA = ["cita", "parafrasis", "idea"] as const;
export type TipoNota = (typeof TIPOS_NOTA)[number];
export interface NotaInv { id: string; tipo: TipoNota; fuenteId?: string; pagina?: string; texto: string; comentario?: string; capitulos: string[]; etiquetas?: string[] }

// The module is on the screen for these formats. For the others, «Todas las herramientas» turns it on, and a project with sources always has it.
const FORMATOS_INV: Formato[] = ["essay", "article", "novel"];
export const conInvestigacion = (formato: Formato | undefined, ext: Record<string, any> | undefined) => !formato || FORMATOS_INV.includes(formato) || leerFuentes(ext).length > 0 || leerNotas(ext).length > 0;

type Ext = Record<string, any> | undefined;
const objetos = (x: unknown): any[] => (Array.isArray(x) ? x.filter((v) => v && typeof v === "object") : []);
const texto = (x: unknown) => (typeof x === "string" ? nfc(x) : typeof x === "number" ? String(x) : "");
const uno = <T extends string>(x: unknown, de: readonly T[], def: T): T => (de.includes(x as T) ? (x as T) : def);
const cadenas = (x: unknown): string[] => (Array.isArray(x) ? x.map(texto).filter((s) => s.trim()) : []);
const opcionales = <K extends string>(x: any, ks: readonly K[]) => Object.fromEntries(ks.flatMap((k) => (texto(x[k]) ? [[k, texto(x[k])]] : []))) as Partial<Record<K, string>>;

export function sanearFuente(x: any, id: string): Fuente {
  const etiquetas = cadenas(x.etiquetas);
  return {
    id, tipo: uno(x.tipo, TIPOS, "otro"), titulo: texto(x.titulo), ...opcionales(x, TEXTOS), ...(etiquetas.length ? { etiquetas } : {}),
    autores: objetos(x.autores).map((a) => ({ apellido: texto(a.apellido), ...(texto(a.nombre) ? { nombre: texto(a.nombre) } : {}), ...(a.rol === "editor" || a.rol === "traductor" ? { rol: a.rol as Rol } : {}) })),
  };
}
// The same list for the same data: a page that uses it in a `useMemo` does not calculate again.
const cache = new WeakMap<object, unknown[]>();
function leer<T>(x: unknown, f: (x: any, id: string) => T): T[] {
  if (!Array.isArray(x)) return [];
  if (!cache.has(x)) cache.set(x, objetos(x).map((v, i) => f(v, texto(v.id) || `${i}`)));
  return cache.get(x) as T[];
}
export const leerFuentes = (ext: Ext): Fuente[] => leer(ext?.fuentes, sanearFuente);
export const leerNotas = (ext: Ext): NotaInv[] => leer(ext?.notasInv, (x, id) => {
  const etiquetas = cadenas(x.etiquetas);
  return { id, tipo: uno(x.tipo, TIPOS_NOTA, "idea"), texto: texto(x.texto), ...opcionales(x, ["fuenteId", "pagina", "comentario"]), capitulos: cadenas(x.capitulos), ...(etiquetas.length ? { etiquetas } : {}) };
});

// ---------- Search, order and duplicates ----------
export const partesFecha = (s = ""): { a: string; m?: number; d?: number } => {
  const x = s.trim().match(/^(-?\d{1,4})(?:-(0[1-9]|1[0-2])(?:-(0[1-9]|[12]\d|3[01]))?)?$/);
  return x ? { a: x[1], ...(x[2] ? { m: +x[2] } : {}), ...(x[3] ? { d: +x[3] } : {}) } : { a: s.trim() }; // «c. 1850» stays as it is
};
export const doiDe = (s = ""): string => s.trim().match(/10\.\d{4,9}\/\S+/)?.[0].replace(/[.,;)\]]+$/, "") ?? "";
// An ISBN of 10 numbers and its form of 13 are the same book: the control number is not part of the comparison.
export const isbnDe = (s = ""): string => { const n = s.replace(/[^\dXx]/g, ""); return n.length === 10 ? "978" + n.slice(0, 9) : n.length === 13 ? n.slice(0, 12) : ""; };

export const quienes = (f: Fuente, rol: Rol = "autor") => f.autores.filter((a) => (a.rol ?? "autor") === rol && a.apellido.trim());
export const resumenDe = (f: Fuente): string => { // «García y López 2020», for the lists of the app
  const as = quienes(f).length ? quienes(f) : quienes(f, "editor");
  return [as.length > 2 ? `${as[0].apellido} et al.` : as.map((a) => a.apellido).join(" / "), partesFecha(f.fecha).a].filter(Boolean).join(" ");
};
const plano = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

// Each source that has another one with the same DOI or ISBN, and which one. A chapter has the ISBN of its book, so it is not a duplicate of it.
export function repetidas(fs: Fuente[]): Map<string, string[]> {
  const grupos = new Map<string, string[]>(), out = new Map<string, string[]>();
  for (const f of fs) for (const k of [doiDe(f.doi) && "d" + doiDe(f.doi).toLowerCase(), isbnDe(f.isbn) && f.tipo !== "capitulo" && "i" + isbnDe(f.isbn) + (f.volumen ?? "")]) if (k) grupos.set(k, [...(grupos.get(k) ?? []), f.id]);
  for (const ids of grupos.values()) if (ids.length > 1) for (const id of ids) out.set(id, [...new Set([...(out.get(id) ?? []), ...ids.filter((x) => x !== id)])]);
  return out;
}
// The source of the project that is already the one that arrives from a file: the same DOI or ISBN, or the same title, author and year.
const huella = (f: Fuente) => plano([f.titulo, f.tipo, quienes(f)[0]?.apellido ?? "", partesFecha(f.fecha).a].join("|")).replace(/[^\p{L}\p{N}|]/gu, "");
export const yaEsta = (fs: Fuente[], f: Fuente) => fs.some((x) => huella(x) === huella(f)) || repetidas([...fs, f]).has(f.id);

export const ORDENES = ["autor", "titulo", "fecha", "tipo", "anadida"] as const;
export type Orden = (typeof ORDENES)[number];
export interface Filtro { q?: string; tipo?: TipoFuente | ""; etiqueta?: string; orden?: Orden }
export function filtrar(fs: Fuente[], { q = "", tipo, etiqueta, orden = "autor" }: Filtro, lang = "es"): Fuente[] {
  const palabras = plano(q).split(/\s+/).filter(Boolean);
  const todo = (f: Fuente) => plano([f.titulo, ...f.autores.map((a) => `${a.nombre ?? ""} ${a.apellido}`), ...TEXTOS.map((k) => (k === "adjunto" ? "" : f[k] ?? "")), ...(f.etiquetas ?? [])].join(" "));
  const clave = (f: Fuente) => (orden === "titulo" ? "" : orden === "fecha" ? partesFecha(f.fecha).a.padStart(6, "0") : orden === "tipo" ? String(TIPOS.indexOf(f.tipo)) : (quienes(f)[0] ?? f.autores[0])?.apellido ?? "\uffff");
  const r = fs.filter((f) => (!tipo || f.tipo === tipo) && (!etiqueta || f.etiquetas?.includes(etiqueta)) && (!palabras.length || ((s) => palabras.every((p) => s.includes(p)))(todo(f))));
  return orden === "anadida" ? r.reverse() : r.sort((a, b) => clave(a).localeCompare(clave(b), lang, { numeric: true }) || a.titulo.localeCompare(b.titulo, lang));
}
export const etiquetasDe = (xs: { etiquetas?: string[] }[]) => [...new Set(xs.flatMap((x) => x.etiquetas ?? []))].sort((a, b) => a.localeCompare(b));

// ---------- The citations of the text ----------
const CITA = /<cite\b[^>]*\bdata-f="([^"]*)"[^>]*>/g;
// The sources that a chapter cites, in order and with repetition. A node does not change, so its answer stays.
const citadas = new WeakMap<Node, string[]>();
export function citadasEn(n: Node): string[] {
  let r = citadas.get(n);
  if (!r) citadas.set(n, (r = n.content?.includes("<cite") ? [...htmlFinal(n.content).matchAll(CITA)].map((m) => m[1]) : []));
  return r;
}
export const citadasDe = (n: Node): string[] => [...citadasEn(n), ...n.children.flatMap(citadasDe)];
// Where the book cites each source: the chapters, and how many times.
export function usosDe(book: Node): Map<string, { n: number; caps: Node[] }> {
  const out = new Map<string, { n: number; caps: Node[] }>();
  const ir = (n: Node) => { for (const id of citadasEn(n)) { const u = out.get(id) ?? { n: 0, caps: [] }; u.n++; if (!u.caps.includes(n)) u.caps.push(n); out.set(id, u); } n.children.forEach(ir); };
  ir(book);
  return out;
}

// ---------- Changes ----------
export const ponerFuentes = (ext: Ext, f: (fs: Fuente[]) => Fuente[]) => ({ ...ext, fuentes: f(leerFuentes(ext)) });
export const ponerNotas = (ext: Ext, f: (ns: NotaInv[]) => NotaInv[]) => ({ ...ext, notasInv: f(leerNotas(ext)) });
export const nuevaFuente = (tipo: TipoFuente = "libro"): Fuente => ({ id: crypto.randomUUID(), tipo, titulo: "", autores: [{ apellido: "" }] });
// A field without text is not in the file. The next `leerFuentes` or `leerNotas` gives the ones that must always be there.
export const cambiar = <T extends object>(x: T, patch: Partial<T>): T => Object.fromEntries(Object.entries({ ...x, ...patch }).filter(([, v]) => v !== undefined && v !== "")) as T;

// A literal quote is a block when it is longer than the limit of the style (`Estilo.bloque`).
export const enBloque = (s: string, limite: number) => countWords(s) >= limite;
