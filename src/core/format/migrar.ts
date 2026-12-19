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
    return v.ok ? ok({ file: v.value, versions: [] }) : v;
  }
  const v0 = raw.kind === "book"; // formato 0: solo el libro
  if (!KINDS.includes((v0 ? raw : raw.book)?.kind)) return err("NOT_PROJECT", "El archivo no tiene una obra reconocible.");
  const p = normalize(JSON.parse(JSON.stringify(raw))); // copia: normalize no debe tocar la entrada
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
