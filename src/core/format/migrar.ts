// Formato de archivo 2.x y migración desde 1.x. Funciones puras: no leen ni escriben archivos.
// Las versiones (copias) salen del archivo (decisión D3); quien llama las guarda en el almacén de revisiones.
// Test: node src/core/format/migrar.test.ts
import { normalize, nuevaMeta, type Card, type Node, type Project, type Version } from "../../tree.ts";
import { fail, ok, type Result } from "../result.ts";

export const FORMAT = "shakes-project";
export const SCHEMA_VERSION = 2;

// Subconjunto 2.0 de la etapa 1: el árbol `Node` se conserva (D1). Las entidades y relaciones nuevas llegan en 1.7.
export interface ShakesFile {
  format: typeof FORMAT;
  schemaVersion: number;
  appVersion: string;
  projectId: string;
  revision: number; // sube en cada guardado; sirve para detectar escrituras cruzadas
  savedAt: string; // ISO UTC
  book: Node;
  cards: Card[];
  goal: number;
  dailyGoal: number;
  log: Project["log"];
  ext: Record<string, any>;
  lang?: string;
  last?: string;
  extensions: Record<string, unknown>; // lo que esta versión no conoce, por espacio de nombres (`legacy`: campos 1.x desconocidos)
}

export interface Migrado { file: ShakesFile; versions: Version[] }
export interface ErrorFormato { code: "NOT_PROJECT" | "TOO_NEW" | "INVALID"; message: string }
export interface Contexto { appVersion: string; now: string; newId: () => string }

const KINDS = ["blank", "book", "script", "saga", "universe"];
const CONOCIDOS_1X = ["book", "cards", "goal", "versions", "log", "dailyGoal", "ext", "lang", "last", "file"];
const err = (code: ErrorFormato["code"], message: string) => fail<ErrorFormato>({ code, message });
const esObjeto = (x: unknown): x is Record<string, any> => !!x && typeof x === "object" && !Array.isArray(x);

const NODOS = [...KINDS, "part", "act", "chapter", "scene"];
// Arregla un árbol dañado (a mano, por otra app o por una sincronización a medias) sin perder texto: ids que faltan o se repiten,
// listas de hijos rotas, tipos desconocidos. Devuelve el mismo nodo si estaba sano. Sin esto, un nodo roto cierra la app al abrir.
export function sanearArbol(raiz: Node, newId: () => string): Node {
  const vistos = new Set<string>();
  const ir = (n: any, guion: boolean, esRaiz: boolean): Node => {
    guion ||= n.kind === "script";
    const id = typeof n.id === "string" && n.id && !vistos.has(n.id) ? n.id : newId();
    vistos.add(id);
    const hijos: any[] = Array.isArray(n.children) ? n.children.filter(esObjeto) : [];
    const kind = NODOS.includes(n.kind) ? n.kind : esRaiz ? "blank" : typeof n.content === "string" || !hijos.length ? (guion ? "scene" : "chapter") : guion ? "act" : "part";
    const title = typeof n.title === "string" ? n.title : String(n.title ?? "");
    const content = n.content === undefined || typeof n.content === "string" ? n.content : String(n.content ?? "");
    const children = hijos.map((h) => ir(h, guion, false));
    const sano = id === n.id && kind === n.kind && title === n.title && content === n.content && Array.isArray(n.children) && children.length === n.children.length && children.every((c, i) => c === n.children[i]);
    return sano ? n : { ...n, id, kind, title, ...(content !== undefined ? { content } : {}), children };
  };
  return ir(raiz, false, true);
}
export function sanearFichas(cards: unknown[], newId: () => string): Card[] {
  const vistos = new Set<string>();
  return cards.filter(esObjeto).map((c) => {
    const id = typeof c.id === "string" && c.id && !vistos.has(c.id) ? c.id : newId();
    vistos.add(id);
    const links = c.links === undefined ? undefined : Array.isArray(c.links) ? c.links.filter((l: unknown) => esObjeto(l) && typeof l.to === "string").map((l: any) => (typeof l.label === "string" ? l : { ...l, label: "" })) : [];
    return { ...c, id, name: typeof c.name === "string" ? c.name : String(c.name ?? ""), notes: typeof c.notes === "string" ? c.notes : String(c.notes ?? ""), ...(links ? { links } : {}) } as Card;
  });
}

// Comprueba la forma mínima de un archivo 2.x. No repara nada.
export function validarArchivo(f: any): Result<ShakesFile, ErrorFormato> {
  if (!esObjeto(f) || f.format !== FORMAT) return err("NOT_PROJECT", "El archivo no es un proyecto de Shakes.");
  if (typeof f.schemaVersion !== "number") return err("INVALID", "Falta schemaVersion.");
  if (f.schemaVersion > SCHEMA_VERSION) return err("TOO_NEW", `El proyecto usa el formato ${f.schemaVersion}. Actualiza Shakes para abrirlo.`);
  if (!KINDS.includes(f.book?.kind)) return err("INVALID", "El proyecto no tiene una obra válida.");
  if (!Array.isArray(f.cards)) return err("INVALID", "Las fichas no son una lista.");
  if (typeof f.projectId !== "string" || !f.projectId) return err("INVALID", "Falta projectId.");
  if (!Number.isInteger(f.revision) || f.revision < 0) return err("INVALID", "revision no es válida.");
  if (!esObjeto(f.log) || !esObjeto(f.ext)) return err("INVALID", "log o ext no son objetos.");
  return ok({ ...f, extensions: esObjeto(f.extensions) ? f.extensions : {} } as ShakesFile);
}

// Lee cualquier formato conocido. Nunca sustituye un archivo ilegible por un proyecto vacío: devuelve el error.
export function migrar(raw: unknown, ctx: Contexto): Result<Migrado, ErrorFormato> {
  if (!esObjeto(raw)) return err("NOT_PROJECT", "El archivo no es un proyecto de Shakes.");
  if (raw.format !== undefined) {
    const v = validarArchivo(raw);
    return v.ok ? ok({ file: { ...v.value, book: sanearArbol(v.value.book, ctx.newId), cards: sanearFichas(v.value.cards, ctx.newId) }, versions: [] }) : v;
  }
  const v0 = raw.kind === "book"; // formato 0: solo el libro
  if (!KINDS.includes((v0 ? raw : raw.book)?.kind)) return err("NOT_PROJECT", "El archivo no tiene una obra reconocible.");
  const copia = JSON.parse(JSON.stringify(raw)); // normalize no debe tocar la entrada
  if (v0) Object.assign(copia, sanearArbol(copia, ctx.newId));
  else { copia.book = sanearArbol(copia.book, ctx.newId); copia.cards = sanearFichas(Array.isArray(copia.cards) ? copia.cards : [], ctx.newId); copia.versions = (Array.isArray(copia.versions) ? copia.versions : []).filter((v: any) => esObjeto(v) && esObjeto(v.book)); }
  const p = normalize(copia);
  const extras = v0 ? {} : Object.fromEntries(Object.entries(raw).filter(([k]) => !CONOCIDOS_1X.includes(k)));
  // La app 1.5 guarda en IndexedDB un proyecto con `file` (identidad) y sin `format`: se respeta si es válido.
  const m = !v0 && esObjeto(raw.file) && typeof raw.file.projectId === "string" && raw.file.projectId ? raw.file : null;
  const file: ShakesFile = {
    format: FORMAT, schemaVersion: SCHEMA_VERSION, appVersion: ctx.appVersion, projectId: m ? m.projectId : ctx.newId(), revision: m && Number.isInteger(m.revision) ? m.revision : 1, savedAt: ctx.now,
    book: p.book, cards: p.cards, goal: p.goal, dailyGoal: p.dailyGoal, log: p.log, ext: p.ext ?? {}, lang: p.lang, last: p.last,
    extensions: { ...(esObjeto(m?.extensions) ? m.extensions : {}), ...(Object.keys(extras).length ? { legacy: extras } : {}) },
  };
  const ver = validarArchivo(file);
  return ver.ok ? ok({ file: ver.value, versions: p.versions }) : ver;
}

// El resto de la app sigue trabajando con `Project`: estos dos pasos convierten en ambos sentidos.
export const aProyecto = (f: ShakesFile, versions: Version[] = []): Project => ({ book: f.book, cards: f.cards, goal: f.goal, versions, log: f.log, dailyGoal: f.dailyGoal, ext: f.ext, lang: f.lang, last: f.last, file: { projectId: f.projectId, revision: f.revision, extensions: f.extensions } });

// `revision`: la que se escribe ahora. Quien guarda la lleva (sube en cada escritura). Sin `p.file` se crea una identidad nueva.
export function aArchivo(p: Project, revision: number, ctx: Pick<Contexto, "appVersion" | "now">): ShakesFile {
  const m = p.file ?? nuevaMeta();
  return { format: FORMAT, schemaVersion: SCHEMA_VERSION, appVersion: ctx.appVersion, projectId: m.projectId, revision, savedAt: ctx.now, book: p.book, cards: p.cards, goal: p.goal, dailyGoal: p.dailyGoal, log: p.log, ext: p.ext ?? {}, lang: p.lang, last: p.last, extensions: m.extensions };
}
