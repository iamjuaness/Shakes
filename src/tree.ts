// Modelo del manuscrito: [universo ->] [saga ->] libro -> [partes ->] capítulos (con el texto).
// Un guion (plugin «Guion») es la otra obra posible: guion -> [actos ->] escenas (con el texto).
// La raíz del proyecto es una obra, o una saga/universo que agrupa obras (las fichas son compartidas por todas).
// "blank": raíz sin tipo (proyecto en blanco o raíz borrada): admite cualquier nivel como hijo directo.
import { limpiar, type DatosEscena } from "./escena.ts";
import { getLang, t } from "./i18n.ts";
import { reciprocar } from "./relations.ts";
import { contar, htmlFinal, mapaDe, textoDe } from "./texto.ts";
import { nombreTramo, primera, tramos } from "./tramos.ts";
export { htmlFinal } from "./texto.ts"; // the tools get this module as `shakes/tree`
export { listaEscenas } from "./tramos.ts";
export { idTipo, leerTipos, valoresDe } from "./fichas.ts";
export type Kind = "blank" | "universe" | "saga" | "book" | "script" | "part" | "act" | "chapter" | "scene";

// Tipo de obra: decide cómo se llaman sus piezas (capítulo, poema, entrada, página…) y cómo se edita.
// Las de base "book" se escriben en prosa o verso; las de base "script", por elementos (plugin Guion).
export type Formato = "novel" | "short" | "poetry" | "essay" | "article" | "diary" | "letters" | "film" | "theatre" | "comic" | "audio";
export const FORMATOS: Record<Formato, { base: "book" | "script"; u: [string, string]; g: [string, string] }> = {
  novel: { base: "book", u: ["Capítulo", "Chapter"], g: ["Parte", "Part"] },
  short: { base: "book", u: ["Sección", "Section"], g: ["Parte", "Part"] },
  poetry: { base: "book", u: ["Poema", "Poem"], g: ["Sección", "Section"] },
  essay: { base: "book", u: ["Capítulo", "Chapter"], g: ["Parte", "Part"] },
  article: { base: "book", u: ["Artículo", "Article"], g: ["Serie", "Series"] },
  diary: { base: "book", u: ["Entrada", "Entry"], g: ["Cuaderno", "Notebook"] },
  letters: { base: "book", u: ["Carta", "Letter"], g: ["Parte", "Part"] },
  film: { base: "script", u: ["Escena", "Scene"], g: ["Acto", "Act"] },
  theatre: { base: "script", u: ["Escena", "Scene"], g: ["Acto", "Act"] },
  comic: { base: "script", u: ["Página", "Page"], g: ["Número", "Issue"] },
  audio: { base: "script", u: ["Escena", "Scene"], g: ["Episodio", "Episode"] },
};

// Datos editoriales de un libro (o saga/universo): salen en la portada de las exportaciones. formato: tipo de obra (libro o guion).
export interface Meta { author?: string; year?: string; blurb?: string; cover?: string; cw?: number; ch?: number; formato?: Formato } // cover = data URL de la imagen (cw×ch px)

export interface Node {
  id: string;
  kind: Kind;
  title: string;
  content?: string; // HTML del texto (solo capítulos y escenas)
  summary?: string; // sinopsis breve (corcho)
  goal?: number; // meta de palabras de la escena
  meta?: Meta; // solo universo/saga/libro/guion
  status?: Status; // estado del capítulo/escena (borrador/revisada/final)
  escenas?: Record<string, DatosEscena>; // the data of each scene of the chapter, by the id of the scene (tramos.ts)
  inicial?: string; // the id of the first scene, if it is not the id of the chapter
  children: Node[];
}

// Qué tipos de hijo admite cada nivel (el primero es el que crea «+»). Un libro tiene capítulos, sueltos o en partes;
// las escenas solo existen en los guiones. Un universo admite sagas, libros y guiones sueltos.
export const ACEPTA: Record<Kind, Kind[]> = {
  blank: ["chapter", "part", "book", "script", "saga", "universe"], universe: ["saga", "book", "script"], saga: ["book"],
  book: ["chapter", "part"], part: ["chapter"], script: ["scene", "act"], act: ["scene"], chapter: [], scene: [],
};
export const childKind = Object.fromEntries(Object.entries(ACEPTA).map(([k, v]) => [k, v[0] ?? null])) as Record<Kind, Kind | null>;
export const esContenedor = (k: Kind) => k === "universe" || k === "saga";
export const esObra = (k: Kind) => k === "book" || k === "script"; // tiene datos editoriales y se exporta sola
// The work as the reader gets it: each exporter starts here. A page break (MAQ-03) is not on the page yet, and it is never «* * *».
export const obraFinal = (n: Node): Node => ({ ...n, ...(n.content === undefined ? {} : { content: htmlFinal(n.content).replace(/<hr\b[^>]* data-salto[^>]*>/gi, "") }), children: n.children.map(obraFinal) });
export const conTexto = (k: Kind) => k === "chapter" || k === "scene"; // donde se escribe

// Nombre de un tipo de nodo según el tipo de obra («Poema», «Entrada», «Página»…); sin formato, el genérico.
export function etiqueta(kind: Kind, formato?: Formato, mayus = true): string {
  const f = formato && FORMATOS[formato];
  const par = f && (conTexto(kind) ? f.u : kind === "part" || kind === "act" ? f.g : null);
  const s = par ? par[getLang() === "en" ? 1 : 0] : t(`kindT.${kind}`);
  return mayus ? s : s.toLowerCase();
}
// Same titles, order, status and scenes. The text can be different: the tree on the left shows only the first words of a scene.
const mismasEscenas = (a: Node, b: Node) => { const x = tramos(a), y = tramos(b); return x.length === y.length && (x.length < 2 || x.every((e, i) => e.id === y[i].id && nombreTramo(e) === nombreTramo(y[i]))); };
export const mismoArbol = (a: Node, b: Node): boolean => a === b || (a.id === b.id && a.title === b.title && a.kind === b.kind && a.status === b.status && a.meta?.formato === b.meta?.formato && mismasEscenas(a, b)
  && a.children.length === b.children.length && a.children.every((x, i) => mismoArbol(x, b.children[i])));
export const formatoDe = (root: Node, id: string): Formato | undefined => { const o = bookOf(root, id); return o?.meta?.formato ?? (o?.kind === "script" ? "film" : o ? "novel" : undefined); };

// Un diario titula cada entrada con la fecha del día.
export function newNode(kind: Kind, n: number, formato?: Formato): Node {
  const title = formato === "diary" && conTexto(kind) ? new Date().toLocaleDateString(getLang(), { day: "numeric", month: "long", year: "numeric" }) : `${etiqueta(kind, formato)} ${n}`;
  return { id: crypto.randomUUID(), kind, title, content: conTexto(kind) ? "" : undefined, children: [] };
}

export function find(root: Node, id: string): Node | undefined {
  if (root.id === id) return root;
  for (const c of root.children) {
    const hit = find(c, id);
    if (hit) return hit;
  }
}

// Keeps the identity of each node with no change below it (REN-01). The caches per node and `React.memo` depend on this.
const conHijos = (n: Node, children: Node[]): Node => (children.length === n.children.length && children.every((c, i) => c === n.children[i]) ? n : { ...n, children });

// Devuelve un árbol nuevo con el nodo `id` modificado por `fn` (inmutable, para React).
export function update(root: Node, id: string, fn: (n: Node) => Node): Node {
  return root.id === id ? fn(root) : conHijos(root, root.children.map((c) => update(c, id, fn)));
}

export function addChild(root: Node, parentId: string, want?: Kind): [Node, Node | null] {
  const parent = find(root, parentId);
  const kind = parent && (want && ACEPTA[parent.kind].includes(want) ? want : childKind[parent.kind]);
  if (!kind) return [root, null];
  const child = newNode(kind, parent.children.length + 1, formatoDe(root, parentId));
  return [update(root, parentId, (p) => ({ ...p, children: [...p.children, child] })), child];
}

export function remove(root: Node, id: string): Node {
  return conHijos(root, root.children.filter((c) => c.id !== id).map((c) => remove(c, id)));
}

// El padre de un nodo y su posición entre los hermanos. null: es la raíz o no está.
export function lugarDe(root: Node, id: string): { padreId: string; indice: number } | null {
  const indice = root.children.findIndex((c) => c.id === id);
  if (indice >= 0) return { padreId: root.id, indice };
  for (const c of root.children) { const x = lugarDe(c, id); if (x) return x; }
  return null;
}
export const en = <T,>(l: T[], i: number, x: T): T[] => [...l.slice(0, i), x, ...l.slice(i)];
// Pone un nodo en su sitio. Si su padre ya no existe, va al final del último grupo que admite ese tipo (en un libro, el libro).
export function insertar(root: Node, nodo: Node, padreId?: string, indice = Infinity): Node {
  const admite = (n: Node): Node | undefined => (ACEPTA[n.kind].includes(nodo.kind) ? n : n.children.map(admite).filter((x) => x).pop());
  const padre = padreId ? find(root, padreId) : undefined, destino = padre ?? admite(root) ?? root;
  return update(root, destino.id, (n) => ({ ...n, children: en(n.children, padre ? indice : Infinity, nodo) }));
}

export const countWords = (html = ""): number => contar(textoDe(html));

// The tree is immutable, thus the total of a node never changes (REN-02). Do not write in a node after you count it.
const totales = new WeakMap<Node, number>();
export function totalWords(n: Node): number {
  let s = totales.get(n);
  if (s === undefined) totales.set(n, (s = countWords(n.content) + n.children.reduce((a, c) => a + totalWords(c), 0)));
  return s;
}

// Libro nuevo: un capítulo (o poema, entrada…) listo para escribir; las partes se añaden si se quieren.
export function sampleBook(formato?: Formato): Node {
  const book: Node = { ...newNode("book", 1), title: t("new.story"), ...(formato && formato !== "novel" ? { meta: { formato } } : {}) };
  return addChild(book, book.id)[0];
}

export function sampleScript(formato?: Formato): Node {
  const s: Node = { ...newNode("script", 1), title: t("kindT.script"), ...(formato && formato !== "film" ? { meta: { formato } } : {}) };
  return addChild(s, s.id)[0];
}

function insertBefore(root: Node, targetId: string, n: Node): Node {
  return conHijos(root, root.children.flatMap((c) => (c.id === targetId ? [n, c] : [insertBefore(c, targetId, n)])));
}

// Mueve `id` sobre `targetId`: dentro si el destino acepta ese tipo de hijo, antes si es del mismo tipo; si no, no hace nada.
export function move(root: Node, id: string, targetId: string): Node {
  const node = find(root, id);
  const target = find(root, targetId);
  if (!node || !target || id === root.id || id === targetId || find(node, targetId)) return root;
  if (ACEPTA[target.kind].includes(node.kind)) {
    return update(remove(root, id), targetId, (t) => ({ ...t, children: [...t.children, node] }));
  }
  if (target.kind === node.kind) return insertBefore(remove(root, id), targetId, node);
  return root;
}

// Notas al pie (texto cifrado en el atributo), imágenes y tablas, en Markdown.
export const NOTA = /<span\b[^>]*data-pie="([^"]*)"[^>]*>(?:<\/span>)?/g;
export const textoNota = (s: string) => { try { return decodeURIComponent(s); } catch { return s; } };
export function htmlToMd(html = ""): string {
  const listas: (number | null)[] = []; // una entrada por lista abierta: su número actual, o null si es de viñetas
  return htmlFinal(html)
    .replace(NOTA, (_, n) => `^[${textoNota(n).replace(/[<>]/g, "")}]`)
    .replace(/<img\b[^>]*>/gi, (m) => `*[${m.match(/alt="([^"]*)"/)?.[1] || "imagen"}]*\n\n`)
    .replace(/<table\b[^>]*>([\s\S]*?)<\/table>/gi, (_, t: string) => [...t.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)].map((f, i) => {
      const celdas = [...f[1].matchAll(/<t[dh]\b[^>]*>([\s\S]*?)<\/t[dh]>/gi)].map((c) => c[1].replace(/<\/p>\s*<p[^>]*>/gi, " ").replace(/<\/?p[^>]*>/gi, "").replace(/\|/g, "\\|"));
      return `| ${celdas.join(" | ")} |` + (i ? "" : `\n|${" --- |".repeat(celdas.length)}`);
    }).join("\n") + "\n\n")
    .replace(/<h([1-6])[^>]*>(.*?)<\/h\1>/gis, (_, l, t) => `${"#".repeat(Math.min(6, +l + 4))} ${t}\n\n`)
    .replace(/<\/?(strong|b)>/gi, "**")
    .replace(/<\/?(em|i)>/gi, "*")
    .replace(/<pre\b[^>]*>([\s\S]*?)<\/pre>/gi, (_, c: string) => "\n\n```\n" + c.replace(/<br\s*\/?>/gi, "\n").replace(/<[^>]+>/g, "").replace(/\n$/, "") + "\n```\n\n")
    .replace(/<(\/?)(ol|ul|li)\b([^>]*)>/gi, (m, cierra, tag: string, attrs: string) => {
      const esLi = tag.toLowerCase() === "li", i = listas.length - 1;
      if (cierra) { if (!esLi) listas.pop(); return m; }
      if (!esLi) { listas.push(tag.toLowerCase() === "ol" ? Number(attrs.match(/start="(\d+)"/)?.[1] ?? 1) : null); return m; }
      const n = listas[i];
      if (n == null) return "- ";
      listas[i] = n + 1;
      return `${n}. `;
    })
    .replace(/<blockquote\b[^>]*>/gi, "\u0001").replace(/<\/blockquote>/gi, "\u0002\n\n")
    .replace(/<br\s*\/?>/gi, "  \n")
    .replace(/<hr\b[^>]*>/gi, "\n\n* * *\n\n")
    .replace(/<\/(p|li|ul|ol)>/gi, "\n\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&amp;/g, "&")
    .replace(/\u0001([^\u0001\u0002]*)\u0002/g, (_, c: string) => c.trim().replace(/\n{3,}/g, "\n\n").split("\n").map((l) => (l ? "> " + l : ">")).join("\n"))
    .replace(/[\u0001\u0002]/g, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export const level: Record<Kind, number> = { blank: 0, universe: 1, saga: 2, book: 3, script: 3, part: 4, act: 4, chapter: 5, scene: 5 };

// «de Autor · 2024» y la sinopsis de un nodo con metadatos.
export const lineaMeta = (m?: Meta) => [m?.author && `${getLang() === "en" ? "by" : "de"} ${m.author}`, m?.year].filter(Boolean).join(" · ");

// El encabezado de la raíz es # y los demás bajan según su nivel; un libro suelto sigue empezando en #.
export function toMarkdown(n: Node, base = level[n.kind] - 1): string {
  const own = `${"#".repeat(Math.min(6, level[n.kind] - base))} ${n.title}\n\n${n.meta ? [lineaMeta(n.meta) && `*${lineaMeta(n.meta)}*`, n.meta.blurb && "> " + n.meta.blurb.replace(/\n+/g, " ")].filter(Boolean).join("\n\n") + "\n\n" : ""}${conTexto(n.kind) ? htmlToMd(n.content) + "\n\n" : ""}`;
  return own + n.children.map((c) => toMarkdown(c, base)).join("");
}

// Ficha del mundo (personaje, lugar...).
export type CardType = "character" | "place" | "object" | "faction";
export const CARD_TYPES: CardType[] = ["character", "place", "object", "faction"];
// Los proyectos antiguos guardaban el tipo en español: se migra al leer (normalize).
const OLD_TYPE: Record<string, CardType> = { Personaje: "character", Lugar: "place", Objeto: "object", "Facción": "faction" };
export const fixCards = (cs: any[] | undefined): Card[] => (cs ?? []).map((c) => (CARD_TYPES.includes(c?.type) ? c : { ...c, type: OLD_TYPE[c?.type] ?? "character" }));
export const STATUSES = ["draft", "revised", "final"] as const; // estado de una escena
export type Status = (typeof STATUSES)[number];
export interface Link { to: string; label: string }
// Ficha de personaje: además de nombre y apodos lleva los campos de CHAR_FIELDS (solo se muestran si type === "character").
export const CHAR_SHORT = ["age", "job", "origin"] as const; // una línea
export const CHAR_LONG = ["virtues", "flaw", "backstory", "lie", "arc", "trait"] as const; // varias líneas
export type CharField = (typeof CHAR_SHORT)[number] | (typeof CHAR_LONG)[number];
export interface Card extends Partial<Record<CharField, string>> { id: string; type: CardType; name: string; alias?: string; sex?: "f" | "m"; notes: string; links?: Link[]; x?: number; y?: number; tipo?: string; campos?: Record<string, string>; etiquetas?: string[]; imagen?: string } // alias: apodos o nombres cortos separados por comas
// tipo: the id of a type that the user made (FIC-01, fichas.ts). `type` is then the base of that type. imagen: a JPEG as a data URL.
export interface Version { id: string; at: string; label: string; auto?: boolean; book: Node; cards: Card[] }
export interface DayLog { start: number; end: number }
// ext: datos de plugins, por id de herramienta. lang: idioma en que está escrita la obra (corrector); last: lo último que se abrió.
// file: identidad del proyecto en disco (formato 2.x). `revision` es la última que se escribió; las versiones viven en un almacén aparte (D3).
// esquema: the format of the data in memory and in IndexedDB. Without it, the project is from the 2.x: the migration must run (migrar.ts).
export const ESQUEMA = 3;
export interface FileMeta { projectId: string; revision: number; extensions: Record<string, unknown>; esquema?: number }
export const nuevaMeta = (): FileMeta => ({ projectId: crypto.randomUUID(), revision: 0, extensions: {}, esquema: ESQUEMA });
const metaValida = (m: any): FileMeta | undefined => (m && typeof m.projectId === "string" && m.projectId && Number.isInteger(m.revision) && m.extensions && typeof m.extensions === "object" ? m : undefined);
export interface Project { book: Node; cards: Card[]; goal: number; versions: Version[]; log: Record<string, DayLog>; dailyGoal: number; ext?: Record<string, any>; lang?: string; last?: string; file?: FileMeta }

export type Tipo = "blank" | "book" | "script" | "saga" | "universe";

// `tipo`: en blanco (raíz vacía), libro suelto, o saga/universo con un primer libro dentro; `tpl`: libro con esa estructura. `title` nombra la raíz (vacío = nombre por defecto).
// `formato`: tipo de obra (poemario, diario, teatro…); el de base guion crea un guion aunque `tipo` sea "book".
export function newProject(tipo: Tipo = "book", title = "", tpl?: Template, lang: string = getLang(), formato?: Formato): Project {
  let root: Node;
  if (formato && FORMATOS[formato].base === "script") tipo = "script";
  if (tipo === "blank") root = { id: crypto.randomUUID(), kind: "blank", title: title || t("kindT.blank"), children: [] };
  else if (tipo === "script") root = { ...sampleScript(formato), ...(title ? { title } : {}) };
  else if (tpl) root = applyTemplate({ ...newNode("book", 1), title: title || t("new.story") }, tpl);
  else root = sampleBook(formato);
  if (tipo === "blank" || tipo === "script" || tpl) { /* ya está */ }
  else if (tipo === "book") { if (title) root.title = title; }
  else { root.title = t("new.book1"); root = wrapIn(root, tipo as "saga" | "universe", title || (tipo === "saga" ? t("new.saga") : t("new.universe"))); }
  return { book: root, cards: [], goal: 0, versions: [], log: {}, dailyGoal: 0, lang, file: nuevaMeta() };
}

// Proyectos antiguos: los capítulos de los libros tenían escenas. Ahora el capítulo guarda el texto: sus escenas se
// funden en él, separadas con <hr> («* * *» al exportar). Devuelve el mismo nodo si no había nada que fundir.
const AVANCE: Record<Status, number> = { draft: 0, revised: 1, final: 2 };
function fundir(ch: Node): Node {
  const ss = ch.children.filter((c) => c.kind === "scene");
  if (!ss.length) return ch;
  const conLetra = (h?: string) => !!h && h.replace(/<[^>]+>/g, "").trim() !== "";
  const st = ss.map((s) => s.status).filter((x): x is Status => !!x).sort((a, b) => AVANCE[a] - AVANCE[b])[0]; // el menos avanzado
  const goal = ss.reduce((n, s) => n + (s.goal ?? 0), ch.goal ?? 0);
  // Each old scene stays a scene, with its id, its title and its data. One without text does not: its data go to the first scene.
  const todas = [ch, ...ss], partes = todas.filter((s) => conLetra(s.content)), lista = partes.length ? partes : [ch], inicial = primera(lista[0]);
  const suyos = (s: Node): DatosEscena => ({ ...(s === ch ? {} : { titulo: s.title, resumen: s.summary, estado: s.status, meta: s.goal }), ...s.escenas?.[primera(s)] });
  const escenas: Record<string, DatosEscena> = Object.assign({}, ...lista.map((s) => ({ ...s.escenas, [primera(s)]: suyos(s) })));
  escenas[inicial] = Object.assign({}, ...todas.filter((s) => !lista.includes(s)).reverse().map((s) => s.escenas?.[primera(s)]), limpiar(escenas[inicial]));
  const { inicial: _, escenas: __, ...base } = ch, llenas = Object.entries(escenas).flatMap(([k, d]) => { const x = limpiar(d); return x ? [[k, x]] : []; });
  return {
    ...base, ...(inicial !== ch.id ? { inicial } : {}), ...(llenas.length ? { escenas: Object.fromEntries(llenas) } : {}),
    content: partes.map((s, i) => (i ? `<hr data-escena="${primera(s).replace(/["&<>]/g, "")}">` : "") + s.content).join(""),
    summary: [ch.summary, ...ss.map((s) => s.summary)].filter((x) => x?.trim()).join("\n") || undefined,
    goal: goal || undefined, status: ch.status ?? st,
    children: ch.children.filter((c) => c.kind !== "scene"),
  };
}
export function aCapitulos(n: Node, guion = false): Node {
  if (n.kind === "script") guion = true;
  if (n.kind === "chapter" && !guion) return fundir(n);
  const cs = n.children.map((c) => aCapitulos(c, guion));
  return cs.some((c, i) => c !== n.children[i]) ? { ...n, children: cs } : n;
}

// ¿Tiene `raw` forma de proyecto (o del formato v0, solo el libro)? Si no, normalize devuelve uno vacío.
export const esProyecto = (raw: any): boolean => raw?.kind === "book" || ["blank", "book", "script", "saga", "universe"].includes(raw?.book?.kind);

// Acepta proyectos guardados con el formato v0 (solo el libro).
export function normalize(raw: any): Project {
  if (raw?.kind === "book") return normalize({ book: raw });
  if (!esProyecto(raw)) return newProject();
  const p: Project = { book: raw.book, cards: reciprocar(fixCards(raw.cards)), goal: raw.goal ?? 0, versions: (raw.versions ?? []).map((v: any) => ({ ...v, cards: fixCards(v.cards) })), log: raw.log ?? {}, dailyGoal: raw.dailyGoal ?? 0, ext: raw.ext ?? {}, lang: typeof raw.lang === "string" ? raw.lang : undefined, last: typeof raw.last === "string" ? raw.last : undefined, file: metaValida(raw.file) ?? nuevaMeta() };
  const b = aCapitulos(p.book);
  return b === p.book ? p : { ...snapshot(p, t("snap.beforeChapters"), true), book: b };
}

// Versiones: snapshots del libro y fichas (inmutables, así que se comparte estructura en memoria).
// Retención (spec 11.5): las manuales nunca se podan. De las automáticas se guardan las 20 últimas, luego una por día
// (14 días), una por semana (8 semanas) y una por mes (6 meses). El resto se descarta.
const DIA = 86_400_000;
export function podar(versions: Version[], ahora = Date.now()): Version[] {
  const dias = new Set<number>(), semanas = new Set<number>(), meses = new Set<string>();
  let n = 0;
  return versions.filter((v) => {
    if (!v.auto) return true;
    const t = Date.parse(v.at), edad = (ahora - t) / DIA, d = Math.floor(t / DIA), s = Math.floor(d / 7), m = v.at.slice(0, 7);
    if (Number.isNaN(t)) return ++n <= 20;
    if (++n <= 20) { dias.add(d); semanas.add(s); meses.add(m); return true; }
    if (edad <= 14 && !dias.has(d)) { dias.add(d); semanas.add(s); meses.add(m); return true; }
    if (edad <= 56 && !semanas.has(s)) { semanas.add(s); meses.add(m); return true; }
    if (edad <= 186 && !meses.has(m)) { meses.add(m); return true; }
    return false;
  });
}

export function snapshot(p: Project, label: string, auto = false): Project {
  const v: Version = { id: crypto.randomUUID(), at: new Date().toISOString(), label, auto, book: p.book, cards: p.cards };
  return { ...p, versions: podar([v, ...p.versions]) };
}

export function restore(p: Project, id: string): Project {
  const v = p.versions.find((x) => x.id === id);
  if (!v) return p;
  return { ...snapshot(p, t("snap.beforeRestore"), true), book: aCapitulos(v.book), cards: v.cards };
}

// Trae un solo capítulo de una versión: su título y su texto. Si se había borrado, vuelve a su sitio.
export function restaurarCapitulo(p: Project, version: string, id: string): Project {
  const v = p.versions.find((x) => x.id === version), n = v && find(v.book, id);
  if (!n) return p;
  const lugar = lugarDe(v.book, id);
  const book = find(p.book, id) ? update(p.book, id, (x) => ({ ...x, title: n.title, content: n.content, ...(n.inicial ? { inicial: n.inicial } : {}), ...(n.escenas ? { escenas: { ...n.escenas, ...x.escenas } } : {}) })) : insertar(p.book, { ...n, children: [] }, lugar?.padreId, lugar?.indice);
  return { ...snapshot(p, t("snap.beforeRestore"), true), book };
}
export function restaurarFichas(p: Project, version: string): Project {
  const v = p.versions.find((x) => x.id === version);
  return v ? { ...snapshot(p, t("snap.beforeRestore"), true), cards: v.cards } : p;
}

export interface Scene { scene: Node; path: string }

// Unidades de texto en orden de lectura: capítulos de un libro o escenas de un guion (el nombre viene de cuando todo eran escenas).
export function scenes(n: Node, path = "", raiz = true): Scene[] {
  const here = raiz && (esObra(n.kind) || esContenedor(n.kind)) ? "" : path ? `${path} › ${n.title}` : n.title; // el título de la raíz no va en la ruta
  return conTexto(n.kind) ? [{ scene: n, path }] : n.children.flatMap((c) => scenes(c, here, false));
}

// From the root to the parent of the node.
export function ancestros(n: Node, id: string): Node[] {
  for (const c of n.children) {
    if (c.id === id) return [n];
    const r = ancestros(c, id);
    if (r.length) return [n, ...r];
  }
  return [];
}

export const firstScene = (n: Node): Node | undefined => (conTexto(n.kind) ? n : n.children.map(firstScene).find(Boolean));
export const books = (n: Node): Node[] => (esObra(n.kind) ? [n] : n.children.flatMap(books));
// Obra (libro o guion) que contiene (o es) el nodo `id`; undefined si cuelga de una saga sin libro.
export function bookOf(root: Node, id: string): Node | undefined {
  if (esObra(root.kind)) return find(root, id) ? root : undefined;
  return root.children.map((c) => bookOf(c, id)).find(Boolean);
}
// Convierte el proyecto en una saga/universo: la raíz actual pasa a ser su primer libro.
export const wrapIn = (root: Node, kind: "saga" | "universe", title: string): Node => ({ ...newNode(kind, 1), title, children: [root] });

const STOP = new Set(("para como pero porque cuando donde desde entre hasta sobre este esta esto estos estas aquel aquella aquello tenía había fue era son muy más también sino cada todo toda todos todas hacia sin con por los las del que una uno unos unas ese esa eso esos esas ellos ellas ella él nos les sus mis tus nuestro vuestro alguno alguna ninguno otro otra otros otras mismo misma así aún ahora antes después luego entonces siempre nunca todavía bien mal solo sola tan tanto cuanto quien quién cual cuál qué cómo dónde cuándo ser estar tener haber hacer poder decir ir ver dar saber querer llegar pasar deber poner parecer quedar creer hablar llevar dejar seguir encontrar llamar venir pensar salir volver tomar conocer vivir sentir tratar mirar contar empezar esperar buscar existir entrar trabajar escribir perder producir ocurrir entender pedir recibir recordar terminar permitir aparecer conseguir comenzar servir sacar necesitar mantener resultar leer caer cambiar presentar crear abrir considerar oír acabar convertir ganar formar traer partir morir aceptar realizar suponer comprender lograr explicar preguntar tocar reconocer estudiar alcanzar nacer dirigir correr utilizar pagar ayudar gustar jugar escuchar cumplir ofrecer descubrir levantar intentar the and that with have this from they were their there what when which").split(" "));

export interface Style { words: number; sentences: number; avgSentence: number; longest: number; adverbs: number; top: [string, number][]; near: [string, number][]; readability: number }

// Sílabas aproximadas en español: grupos de vocales; dos vocales fuertes o una débil acentuada hacen hiato.
function syllables(word: string): number {
  const strong = "aeoáéó", vow = "aeiouáéíóúü";
  let n = 0;
  for (let i = 0; i < word.length; i++) {
    const c = word[i];
    if (!vow.includes(c)) continue;
    const p = word[i - 1];
    if (!p || !vow.includes(p) || (strong.includes(p) && strong.includes(c)) || "íú".includes(c) || "íú".includes(p)) n++;
  }
  return Math.max(n, 1);
}

// `names`: nombres de fichas; se excluyen de "más repetidas" (los personajes siempre dominan).
export function analyze(text: string, names: string[] = []): Style {
  const words = text.toLowerCase().match(/[\p{L}']+/gu) ?? [];
  const sentences = text.split(/[.!?…]+/).map((x) => x.trim()).filter(Boolean).map((x) => (x.match(/[\p{L}']+/gu) ?? []).length);
  const skip = new Set(names.flatMap((n) => n.toLowerCase().match(/[\p{L}']+/gu) ?? []));
  const freq = new Map<string, number>();
  const near = new Map<string, number>();
  const last = new Map<string, number>();
  words.forEach((w, i) => {
    if (w.length <= 3 || STOP.has(w) || skip.has(w)) return;
    freq.set(w, (freq.get(w) ?? 0) + 1);
    // repetición cercana: misma palabra dentro de las 25 anteriores
    if (w.length > 4 && i - (last.get(w) ?? -99) <= 25) near.set(w, (near.get(w) ?? 0) + 1);
    last.set(w, i);
  });
  const syl = words.reduce((t, w) => t + syllables(w), 0);
  const top = (m: Map<string, number>, n: number) => [...m].sort((a, b) => b[1] - a[1]).slice(0, n);
  const avg = sentences.length ? words.length / sentences.length : 0;
  return {
    words: contar(text), // el mismo número que la barra de estado
    sentences: sentences.length,
    avgSentence: Math.round(avg * 10) / 10,
    longest: Math.max(0, ...sentences),
    adverbs: words.filter((w) => w.length > 6 && w.endsWith("mente")).length,
    top: top(freq, 10),
    near: top(near, 6),
    // Szigriszt-Pazos (INFLESZ): 206.835 − 62.3·sílabas/palabra − palabras/frase. 0-100, más alto = más fácil.
    readability: words.length && avg ? Math.round(206.835 - 62.3 * (syl / words.length) - avg) : 0,
  };
}

// Texto para `analyze`: cada bloque termina en punto, para que un título o un verso no se una a la frase siguiente.
export const prosa = (n: Node): string => [conTexto(n.kind) ? textoDe(htmlFinal(n.content).replace(/(?=<\/(?:p|h\d|li)>)/gi, ".")) : "", ...n.children.map(prosa)].join("\n");

// No cambies esta función: la huella SHA-256 de los informes del plugin «proceso» sale de su resultado. Para lo demás usa `textoDe`.
// `htmlFinal` only takes out the marks of the format 3. The result for a text of the 2.x is the same, before and after its migration.
export const plainText = (n: Node): string => [conTexto(n.kind) ? htmlFinal(n.content).replace(/<\/(p|h\d|li)>/gi, ". ").replace(/<[^>]+>/g, " ") : "", ...n.children.map(plainText)].join(" ");

// Porcentaje de palabras en párrafos de diálogo (empiezan por raya o comillas).
export function dialogueShare(n: Node): number {
  let dlg = 0, all = 0;
  for (const { scene } of scenes(n)) {
    for (const m of htmlFinal(scene.content).matchAll(/<p[^>]*>([\s\S]*?)<\/p>/gi)) {
      const t = textoDe(m[1]).trim();
      const c = contar(t);
      all += c;
      if (/^[—–\-«“"]/.test(t)) dlg += c;
    }
  }
  return all ? Math.round((dlg / all) * 100) : 0;
}

// ---------- Búsqueda y reemplazo ----------
const esc = (q: string) => q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// Búsqueda con opciones (panel Buscar). `palabra`: solo palabras completas; `caso`: distingue mayúsculas.
export interface BuscarOpc { caso?: boolean; palabra?: boolean }
export function patron(q: string, o: BuscarOpc = {}): RegExp | null {
  if (!q) return null;
  return new RegExp(o.palabra ? `(?<![\\p{L}\\p{N}_])${esc(q)}(?![\\p{L}\\p{N}_])` : esc(q), o.caso ? "gu" : "giu");
}
// Texto de cada párrafo (o título, elemento de lista…) de un HTML, como lo ve el editor: así el n-ésimo resultado coincide.
export const bloquesTexto = (html: string): string[] =>
  htmlFinal(html).split(/<\/(?:p|h\d|li|pre)>/i).map((b) => textoDe(b).replace(/^\n+/, "")).filter(Boolean);
export interface Coincidencia { scene: Node; path: string; n: number; antes: string; texto: string; despues: string }
// Todas las coincidencias del libro, en orden; `n` = número de la coincidencia dentro de su capítulo.
export function coincidencias(book: Node, q: string, o: BuscarOpc = {}, max = 1000): Coincidencia[] {
  const re = patron(q, o), out: Coincidencia[] = [];
  if (!re) return out;
  for (const { scene, path } of scenes(book)) {
    let n = 0;
    for (const b of bloquesTexto(scene.content ?? "")) for (const m of b.matchAll(re)) {
      if (out.length >= max) return out;
      const i = m.index!;
      out.push({ scene, path, n: n++, antes: (i > 40 ? "…" : "") + b.slice(Math.max(0, i - 40), i), texto: m[0], despues: b.slice(i + m[0].length, i + m[0].length + 60) });
    }
  }
  return out;
}

// Reemplaza solo en el texto, nunca dentro de etiquetas HTML. Devuelve [libro nuevo, nº de reemplazos].
// El texto se compara ya decodificado (como lo ve el panel Buscar) y el reemplazo se escapa: «<» o «&» no rompen el HTML.
// A result can have tags inside (half of it in italics, or with a comment): the tags stay, and the new text goes where the old one started.
// `marca`: the ids of the change when the revision is on (REV-01). The old text stays as deleted, and the new one is marked as inserted.
const aHtml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/\u00a0/g, "&nbsp;");
export function replaceAll(book: Node, q: string, r: string, o: BuscarOpc = {}, marca?: () => { del: string; ins: string }): [Node, number] {
  const re = patron(q, o), nuevo = aHtml(r);
  if (!re) return [book, 0];
  let count = 0;
  const enBloque = (html: string) => {
    if (!textoDe(html).match(re)) return html; // sin coincidencias, el tramo queda tal cual
    const { texto, origen } = mapaDe(html);
    let out = "", i = 0;
    for (const m of texto.matchAll(re)) {
      if (!m[0]) continue;
      count++;
      const ids = marca?.();
      out += html.slice(i, (i = origen[m.index!])) + (ids ? "" : nuevo);
      let viejo = "";
      const cerrar = () => { if (viejo) out += `<del data-r="${ids!.del}">${viejo}</del>`; viejo = ""; };
      for (let k = m.index!; k < m.index! + m[0].length; k++) {
        const p = origen[k], fin = p + (html[p] === "<" ? 0 : html.slice(p, p + 12).match(/^&[#\w]+;/)?.[0].length ?? 1);
        if (p > i) { cerrar(); out += html.slice(i, p); }
        if (ids) viejo += html.slice(p, fin);
        i = Math.max(i, fin);
      }
      cerrar();
      if (ids && nuevo) out += `<ins data-r="${ids.ins}">${nuevo}</ins>`;
    }
    return out + html.slice(i);
  };
  const go = (n: Node): Node => {
    if (!conTexto(n.kind)) return conHijos(n, n.children.map(go));
    const antes = count, content = (n.content ?? "").split(/(?<=<\/(?:p|h\d|li|pre)>)/i).map(enBloque).join("");
    return count === antes ? n : { ...n, content };
  };
  return [go(book), count];
}

// Nombre + apodos de una ficha (separados por comas), sin vacíos ni repetidos.
export const namesOf = (c: { name: string; alias?: string }): string[] =>
  [...new Set([c.name, ...(c.alias ?? "").split(",")].map((s) => s.trim()).filter(Boolean))];

// Escenas donde aparece una ficha (por nombre o apodo, palabra completa).
// The answer stays with the chapter, one for each pattern. The plain text of the last chapter stays too: one chapter is asked for all the cards.
const vistas = new WeakMap<Node, Map<string, boolean>>();
let ultimo: { n: Node; texto: string } | undefined;
export function mentions(book: Node, name: string, alias = ""): Scene[] {
  const names = namesOf({ name, alias });
  if (!names.length) return [];
  const fuente = `(?<![\\p{L}\\d])(?:${names.map(esc).join("|")})(?![\\p{L}\\d])`, re = new RegExp(fuente, "iu");
  return scenes(book).filter(({ scene }) => {
    let m = vistas.get(scene);
    if (!m) vistas.set(scene, (m = new Map()));
    let si = m.get(fuente);
    if (si === undefined) {
      if (ultimo?.n !== scene) ultimo = { n: scene, texto: textoDe(scene.content) };
      m.set(fuente, (si = re.test(ultimo.texto)));
    }
    return si;
  });
}

// ---------- Estructura ----------
// Intercambia el nodo con su hermano anterior (-1) o siguiente (1): alternativa de teclado al arrastrar.
export function shift(root: Node, id: string, dir: -1 | 1): Node {
  const go = (n: Node): Node => {
    const i = n.children.findIndex((c) => c.id === id);
    if (i < 0) return conHijos(n, n.children.map(go));
    const j = i + dir;
    if (j < 0 || j >= n.children.length) return n;
    const cs = [...n.children];
    [cs[i], cs[j]] = [cs[j], cs[i]];
    return { ...n, children: cs };
  };
  return go(root);
}

export interface Template { name: string; parts: { title: string; chapters: string[] }[] }

export const TEMPLATES: Template[] = [
  { name: "Tres actos", parts: [
    { title: "Acto I: Planteamiento", chapters: ["Mundo ordinario", "Incidente incitador", "Primer punto de giro"] },
    { title: "Acto II: Confrontación", chapters: ["Obstáculos", "Punto medio", "Todo está perdido"] },
    { title: "Acto III: Resolución", chapters: ["Clímax", "Desenlace"] } ] },
  { name: "Viaje del héroe", parts: [
    { title: "Partida", chapters: ["Mundo ordinario", "Llamada a la aventura", "Rechazo de la llamada", "Encuentro con el mentor", "Cruce del umbral"] },
    { title: "Iniciación", chapters: ["Pruebas, aliados y enemigos", "Acercamiento a la caverna", "Calvario", "Recompensa"] },
    { title: "Retorno", chapters: ["Camino de regreso", "Resurrección", "Regreso con el elixir"] } ] },
  { name: "Save the Cat", parts: [
    { title: "Acto I", chapters: ["Imagen de apertura", "Tema", "Planteamiento", "Catalizador", "Debate", "Paso al acto II"] },
    { title: "Acto II", chapters: ["Trama B", "Diversión y juegos", "Punto medio", "Los malos se acercan", "Todo está perdido", "Noche oscura del alma", "Paso al acto III"] },
    { title: "Acto III", chapters: ["Final", "Imagen final"] } ] },
  { name: "Siete puntos", parts: [
    { title: "Historia", chapters: ["Gancho", "Primer punto de giro", "Primera presión", "Punto medio", "Segunda presión", "Segundo punto de giro", "Resolución"] } ] },
  { name: "Fábula", parts: [{ title: "Fábula", chapters: ["Presentación", "Nudo", "Desenlace", "Moraleja"] }] },
  { name: "Cuento", parts: [{ title: "Cuento", chapters: ["Inicio", "Conflicto", "Clímax", "Final"] }] },
];

const TEMPLATES_EN: Template[] = [
  { name: "Three acts", parts: [
    { title: "Act I: Setup", chapters: ["Ordinary world", "Inciting incident", "First plot point"] },
    { title: "Act II: Confrontation", chapters: ["Obstacles", "Midpoint", "All is lost"] },
    { title: "Act III: Resolution", chapters: ["Climax", "Denouement"] } ] },
  { name: "Hero's journey", parts: [
    { title: "Departure", chapters: ["Ordinary world", "Call to adventure", "Refusal of the call", "Meeting the mentor", "Crossing the threshold"] },
    { title: "Initiation", chapters: ["Tests, allies and enemies", "Approach to the inmost cave", "Ordeal", "Reward"] },
    { title: "Return", chapters: ["The road back", "Resurrection", "Return with the elixir"] } ] },
  { name: "Save the Cat", parts: [
    { title: "Act I", chapters: ["Opening image", "Theme stated", "Set-up", "Catalyst", "Debate", "Break into two"] },
    { title: "Act II", chapters: ["B story", "Fun and games", "Midpoint", "Bad guys close in", "All is lost", "Dark night of the soul", "Break into three"] },
    { title: "Act III", chapters: ["Finale", "Final image"] } ] },
  { name: "Seven points", parts: [
    { title: "Story", chapters: ["Hook", "Plot turn 1", "Pinch 1", "Midpoint", "Pinch 2", "Plot turn 2", "Resolution"] } ] },
  { name: "Fable", parts: [{ title: "Fable", chapters: ["Introduction", "Knot", "Outcome", "Moral"] }] },
  { name: "Short story", parts: [{ title: "Short story", chapters: ["Beginning", "Conflict", "Climax", "Ending"] }] },
];
// Estructuras integradas en el idioma de la interfaz (mismo orden y número que TEMPLATES).
export const templates = (): Template[] => (getLang() === "en" ? TEMPLATES_EN : TEMPLATES);

// Añade las partes de la plantilla al final del libro; cada capítulo, vacío y listo para escribir.
export function applyTemplate(book: Node, t: Template): Node {
  const parts = t.parts.map((p) => {
    const part = newNode("part", 0);
    part.title = p.title;
    part.children = p.chapters.map((title) => {
      const chapter = newNode("chapter", 0);
      chapter.title = title;
      return chapter;
    });
    return part;
  });
  return { ...book, children: [...book.children, ...parts] };
}

// ---------- Progreso diario ----------
export const today = () => new Date().toLocaleDateString("sv"); // AAAA-MM-DD

// Registra las palabras totales del día: `start` la primera vez que se ve ese día, `end` siempre. Devuelve el mismo objeto si nada cambia.
export function logWords(log: Record<string, DayLog>, day: string, words: number): Record<string, DayLog> {
  const d = log[day];
  if (d && d.end === words) return log;
  return { ...log, [day]: { start: d?.start ?? words, end: words } };
}

// The project with the words of today. On the first change of a day, the day starts with the words that the book had before it.
export function conDia(q: Project, antes: Project, day = today()): Project {
  const log = logWords(q.log[day] ? q.log : logWords(q.log, day, totalWords(q.log === antes.log ? antes.book : q.book)), day, totalWords(q.book));
  return log === q.log ? q : { ...q, log };
}

export const writtenOn = (log: Record<string, DayLog>, day: string) => Math.max(0, (log[day]?.end ?? 0) - (log[day]?.start ?? 0));

// ---------- Comparar versiones ----------
export interface Diff { added: Scene[]; removed: Scene[]; changed: Scene[]; wordDelta: number }

// `old` es la versión guardada, `cur` el libro actual.
export function diffVersions(old: Node, cur: Node): Diff {
  const a = new Map(scenes(old).map((s) => [s.scene.id, s]));
  const b = new Map(scenes(cur).map((s) => [s.scene.id, s]));
  return {
    added: [...b].filter(([id]) => !a.has(id)).map(([, s]) => s),
    removed: [...a].filter(([id]) => !b.has(id)).map(([, s]) => s),
    changed: [...b].filter(([id, s]) => a.has(id) && (htmlFinal(a.get(id)!.scene.content) !== htmlFinal(s.scene.content) || a.get(id)!.scene.title !== s.scene.title)).map(([, s]) => s),
    wordDelta: totalWords(cur) - totalWords(old),
  };
}
