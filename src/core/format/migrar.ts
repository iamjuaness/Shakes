// Formato de archivo 3 y migración desde 1.x y 2.x. Funciones puras: no leen ni escriben archivos.
// Two parts make the migration to the format 3. `sanearArbol` changes each node (dates, data of the scenes, ids of the cuts). It runs each time,
// also for versions and for the trash, and it does nothing the second time. `alEsquema3` runs one time for a project: the schema number says if it ran.
// Las versiones (copias) salen del archivo (decisión D3); quien llama las guarda en el almacén de revisiones.
// Test: node src/core/format/migrar.test.ts
import { absorberNotas, anclarLibro } from "../../anclas.ts";
import { absorberBorrador } from "../../esqueleto.ts";
import { CAMPOS_TEXTO, limpiar, type DatosEscena } from "../../escena.ts";
import { leerFecha, sanearFecha } from "../../fecha.ts";
import { absorberTramas } from "../../relato.ts";
import { nfc } from "../../texto.ts";
import { conIds, idsDeEscenas, primera } from "../../tramos.ts";
import { CHAR_LONG, CHAR_SHORT, ESQUEMA, STATUSES, conTexto, esProyecto, normalize, nuevaMeta, type Card, type Node, type Project, type Version } from "../../tree.ts";
import { t } from "../../i18n.ts";
import { fail, ok, type Result } from "../result.ts";

export const FORMAT = "shakes-project";
export const SCHEMA_VERSION = ESQUEMA;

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
export const esObjeto = (x: unknown): x is Record<string, any> => !!x && typeof x === "object" && !Array.isArray(x);

const NODOS = [...KINDS, "part", "act", "chapter", "scene"];
// Los campos de texto de `o` que no son texto: `null` pasa a no existir y lo demás se convierte. La app llama a .trim() en ellos.
const aTexto = (o: Record<string, any>, campos: readonly string[]) =>
  Object.fromEntries(campos.filter((k) => o[k] !== undefined && typeof o[k] !== "string").map((k) => [k, o[k] === null ? undefined : String(o[k])]));
// The data of the scenes of a node: what is not correct goes away. The same object if all is correct.
const TEXTOS = ["titulo", "resumen", "pov", "lugar", "remite", "destinatario", "responde", ...CAMPOS_TEXTO];
function sanearDatos(d: Record<string, any>): DatosEscena {
  const fecha = sanearFecha(d.fecha), sano = !Object.keys(aTexto(d, TEXTOS)).length && fecha === d.fecha && (d.presentes === undefined || (Array.isArray(d.presentes) && d.presentes.every((x: unknown) => typeof x === "string")))
    && (d.estado === undefined || STATUSES.includes(d.estado)) && (d.meta === undefined || Number.isFinite(d.meta));
  return sano ? d : { ...d, ...aTexto(d, TEXTOS), fecha, presentes: Array.isArray(d.presentes) ? d.presentes.filter((x: unknown) => typeof x === "string") : undefined, estado: STATUSES.includes(d.estado) ? d.estado : undefined, meta: Number.isFinite(d.meta) ? d.meta : undefined };
}
// The scenes of a chapter in the format 3. `Node.escena` and `Node.date` of the 2.x go to the first scene. A date that Shakes cannot put in order
// goes to the notes of the scene, and `avisos` gets it. The data of a cut that is not in the text go away: this runs when the project opens.
function sanearEscenas(n: any, content: string, avisos?: string[]): Pick<Node, "content" | "escenas" | "inicial"> {
  const inicial = typeof n.inicial === "string" && n.inicial ? n.inicial : undefined, id = primera({ id: n.id, inicial }), html = conIds(content, { id: n.id, inicial });
  let escenas: Record<string, DatosEscena> = esObjeto(n.escenas) ? n.escenas : {};
  if (Object.values(escenas).some((d) => !esObjeto(d) || sanearDatos(d) !== d)) escenas = Object.fromEntries(Object.entries(escenas).filter(([, d]) => esObjeto(d)).map(([k, d]) => [k, sanearDatos(d)]));
  const fecha = typeof n.date === "string" ? n.date.trim() : n.date ? String(n.date) : "";
  if (fecha || esObjeto(n.escena)) {
    const f = fecha && leerFecha(fecha), previos: DatosEscena = { ...(esObjeto(n.escena) ? sanearDatos(n.escena) : {}), ...escenas[id] };
    if (fecha && !f) avisos?.push(`${n.title}: ${fecha}`);
    const d = limpiar({ ...previos, ...(f ? { fecha: previos.fecha ?? f } : fecha ? { notas: [previos.notas, t("mig.fecha", { f: fecha })].filter(Boolean).join("\n") } : {}) });
    escenas = { ...escenas, ...(d ? { [id]: d } : {}) };
  }
  const vivas = idsDeEscenas({ id: n.id, inicial }, html);
  if (Object.keys(escenas).some((k) => !vivas.has(k))) escenas = Object.fromEntries(Object.entries(escenas).filter(([k]) => vivas.has(k)));
  return { content: html, ...(inicial ? { inicial } : {}), ...(Object.keys(escenas).length ? { escenas } : {}) };
}
// Arregla un árbol dañado (a mano, por otra app o por una sincronización a medias) sin perder texto: ids que faltan o se repiten,
// listas de hijos rotas, tipos desconocidos. Devuelve el mismo nodo si estaba sano. Sin esto, un nodo roto cierra la app al abrir.
export function sanearArbol(raiz: Node, newId: () => string, avisos?: string[]): Node {
  const vistos = new Set<string>();
  const ir = (n: any, guion: boolean, esRaiz: boolean): Node => {
    guion ||= n.kind === "script";
    const id = typeof n.id === "string" && n.id && !vistos.has(n.id) ? n.id : newId();
    vistos.add(id);
    const hijos: any[] = Array.isArray(n.children) ? n.children.filter(esObjeto) : [];
    const kind = NODOS.includes(n.kind) ? n.kind : esRaiz ? "blank" : typeof n.content === "string" || !hijos.length ? (guion ? "scene" : "chapter") : guion ? "act" : "part";
    const title = nfc(typeof n.title === "string" ? n.title : String(n.title ?? ""));
    const crudo = n.content === undefined ? undefined : nfc(typeof n.content === "string" ? n.content : String(n.content ?? ""));
    if (typeof n.content === "string" && n.content !== crudo) n = { ...n, content: crudo };
    const children = hijos.map((h) => ir(h, guion, false));
    const otros = aTexto(n, ["summary"]);
    if (conTexto(kind) && (n.date !== undefined || n.escena !== undefined || n.escenas !== undefined || n.inicial !== undefined || /<hr\b/i.test(crudo ?? ""))) {
      const { date: _, escena: __, escenas: ___, inicial: ____, ...base } = n, x = sanearEscenas({ ...n, id, title }, crudo ?? "", avisos);
      const igual = n.date === undefined && n.escena === undefined && x.content === (crudo ?? "") && x.inicial === n.inicial && x.escenas === n.escenas;
      if (!igual) n = { ...base, ...(x.inicial ? { inicial: x.inicial } : {}), ...(x.escenas ? { escenas: x.escenas } : {}), ...(crudo !== undefined ? { content: x.content } : {}) };
    }
    const content = typeof n.content === "string" ? n.content : crudo;
    const sano = !Object.keys(otros).length && id === n.id && kind === n.kind && title === n.title && content === n.content && Array.isArray(n.children) && children.length === n.children.length && children.every((c, i) => c === n.children[i]);
    return sano ? n : { ...n, ...otros, id, kind, title, ...(content !== undefined ? { content } : {}), children };
  };
  return ir(raiz, false, true);
}
export function sanearFichas(cards: unknown, newId: () => string): Card[] {
  const vistos = new Set<string>();
  return (Array.isArray(cards) ? cards : []).filter(esObjeto).map((c) => {
    const id = typeof c.id === "string" && c.id && !vistos.has(c.id) ? c.id : newId();
    vistos.add(id);
    const links = c.links === undefined ? undefined : Array.isArray(c.links) ? c.links.filter((l: unknown) => esObjeto(l) && typeof l.to === "string").map((l: any) => (typeof l.label === "string" ? l : { ...l, label: "" })) : [];
    const { campos, etiquetas, imagen, tipo, ...base } = c, propios = { // the fields of the user (FIC-01)
      ...(esObjeto(campos) ? { campos: Object.fromEntries(Object.entries(campos).map(([k, v]) => [k, typeof v === "string" ? v : String(v ?? "")])) } : {}),
      ...(Array.isArray(etiquetas) ? { etiquetas: etiquetas.filter((x) => typeof x === "string" && x.trim()) } : {}),
      ...(typeof imagen === "string" && imagen.startsWith("data:image/") ? { imagen } : {}), // never an address of another computer
      ...(typeof tipo === "string" && tipo ? { tipo } : {}),
    };
    return { ...base, ...propios, ...aTexto(c, ["alias", ...CHAR_SHORT, ...CHAR_LONG]), id, name: typeof c.name === "string" ? c.name : String(c.name ?? t("ver.noName")), notes: typeof c.notes === "string" ? c.notes : String(c.notes ?? ""), ...(links ? { links } : {}) } as Card;
  });
}

export const sanearVersiones = (versiones: unknown, newId: () => string): Version[] => (Array.isArray(versiones) ? versiones : []).filter((v) => esObjeto(v) && esObjeto(v.book))
  .map((v) => ({ ...v, ...aTexto(v, ["label"]), id: typeof v.id === "string" && v.id ? v.id : newId(), at: typeof v.at === "string" ? v.at : "", book: sanearArbol(v.book, newId), cards: sanearFichas(v.cards, newId) }));

// What runs one time when a project comes to the format 3: each comment gets its anchor in the text (COM-01), and the dates of the story change.
// `avisos`: the dates that the app could not read. The app shows them one time and takes them out of `ext`.
function alEsquema3(book: Node, ext: Record<string, any>, avisos: string[]): { book: Node; ext: Record<string, any> } {
  let out = ext;
  const eventos = ext.historia?.eventos;
  if (Array.isArray(eventos) && eventos.some((e) => typeof e?.fecha === "string")) {
    out = { ...out, historia: { ...ext.historia, eventos: eventos.map((e) => {
      if (typeof e?.fecha !== "string") return e;
      const { fecha, ...resto } = e, f = leerFecha(fecha);
      if (f || !fecha.trim()) return f ? { ...resto, fecha: f } : resto;
      avisos.push(`${e.titulo}: ${fecha}`);
      return { ...resto, titulo: `${e.titulo} (${fecha.trim()})` };
    }) } };
  }
  if (avisos.length) out = { ...out, migracion: { ...out.migracion, fechas: avisos } };
  return { book: Array.isArray(ext.comentarios) ? anclarLibro(book, ext.comentarios.filter(esObjeto) as any) : book, ext: out };
}

// UNI-06: the tool «Mesa de edición» is now the editorial review (pasadas.ts). Its data go to `ext.editorial`, and a copy of them stays in `ext.legado`.
export function absorberMesa(ext: Record<string, any>, ahora: string): Record<string, any> {
  const { edicion: viejo, ...resto } = ext;
  if (!esObjeto(viejo)) return ext;
  const cadenas = (x: unknown): string[] => (Array.isArray(x) ? x.filter((v): v is string => typeof v === "string") : []);
  const e = esObjeto(ext.editorial) ? ext.editorial : {};
  return {
    ...resto,
    editorial: { ...e, ignorados: [...new Set([...cadenas(e.ignorados), ...cadenas(viejo.ignorados)])], hechos: [...new Set([...cadenas(e.hechos), ...cadenas(viejo.hechos)])], notas: { ...(esObjeto(viejo.notas) ? viejo.notas : {}), ...(esObjeto(e.notas) ? e.notas : {}) } },
    migrado: { ...ext.migrado, edicion: ahora }, legado: { ...ext.legado, edicion: viejo },
  };
}
// The comments: each one is an object with its texts. A value that is not a list goes to `ext.legado`. The same object if all is correct.
const DE_COMENTARIO = ["id", "cap", "cita", "texto", "autor", "fecha"];
function sanearComentarios(ext: Record<string, any>): Record<string, any> {
  const { comentarios: cs, ...resto } = ext;
  if (cs === undefined) return ext;
  if (!Array.isArray(cs)) return cs === null ? resto : { ...resto, legado: { ...ext.legado, comentarios: cs } };
  const sanos = cs.filter(esObjeto).map((c) => (DE_COMENTARIO.every((k) => typeof c[k] === "string") ? c : { ...c, ...Object.fromEntries(DE_COMENTARIO.map((k) => [k, String(c[k] ?? (k === "id" ? crypto.randomUUID() : ""))])) }));
  return sanos.length === cs.length && sanos.every((c, i) => c === cs[i]) ? ext : { ...ext, comentarios: sanos };
}
const absorber = (ext: Record<string, any>, ahora = new Date().toISOString()) => absorberMesa(absorberTramas(sanearComentarios(ext), ahora), ahora); // the tools that are now part of the app

// Un proyecto sin `format`: el de IndexedDB o un archivo 1.x. Repara lo dañado sin perder texto y no modifica la entrada. null: no es un proyecto.
export function sanearProyecto(raw: any, newId: () => string): Project | null {
  if (!esProyecto(raw)) return null;
  const r = raw.kind === "book" ? { book: raw } : raw; // formato 0: solo el libro
  const avisos: string[] = [];
  const p = absorberBorrador(absorberNotas(normalize({
    ...r, book: sanearArbol(r.book, newId, avisos), cards: sanearFichas(r.cards, newId), versions: sanearVersiones(r.versions, newId),
    log: Object.fromEntries(Object.entries<any>(esObjeto(r.log) ? r.log : {}).filter(([, d]) => Number.isFinite(d?.start) && Number.isFinite(d?.end))),
    ext: absorber(esObjeto(r.ext) ? r.ext : {}), // also a project that is in the format 3
  }), new Date().toISOString()), new Date().toISOString());
  return r.file?.esquema >= ESQUEMA ? p : { ...p, ...alEsquema3(p.book, p.ext ?? {}, avisos), file: { ...p.file!, esquema: ESQUEMA } };
}
// The schema of the data that IndexedDB has for a project. Below `ESQUEMA`, a copy must be kept before the app writes them again.
export const esquemaDe = (raw: any): number => (Number.isInteger(raw?.file?.esquema) ? raw.file.esquema : 2);

// Comprueba la forma mínima de un archivo 2.x o 3. No repara nada.
export function validarArchivo(f: any): Result<ShakesFile, ErrorFormato> {
  if (!esObjeto(f) || f.format !== FORMAT) return err("NOT_PROJECT", t("arc.noProyecto"));
  if (typeof f.schemaVersion !== "number") return err("INVALID", t("arc.falta", { q: "schemaVersion" }));
  if (f.schemaVersion > SCHEMA_VERSION) return err("TOO_NEW", t("arc.nuevo", { n: f.schemaVersion }));
  if (!KINDS.includes(f.book?.kind)) return err("INVALID", t("arc.obra"));
  if (!Array.isArray(f.cards)) return err("INVALID", t("arc.fichas"));
  if (typeof f.projectId !== "string" || !f.projectId) return err("INVALID", t("arc.falta", { q: "projectId" }));
  if (!Number.isInteger(f.revision) || f.revision < 0) return err("INVALID", "revision no es válida.");
  if (!esObjeto(f.log) || !esObjeto(f.ext)) return err("INVALID", "log o ext no son objetos.");
  return ok({ ...f, extensions: esObjeto(f.extensions) ? f.extensions : {} } as ShakesFile);
}

// Lee cualquier formato conocido. Nunca sustituye un archivo ilegible por un proyecto vacío: devuelve el error.
export function migrar(raw: unknown, ctx: Contexto): Result<Migrado, ErrorFormato> {
  if (!esObjeto(raw)) return err("NOT_PROJECT", t("arc.noProyecto"));
  if (raw.format !== undefined) {
    const v = validarArchivo(raw), avisos: string[] = [];
    if (!v.ok) return v;
    const file = absorberBorrador(absorberNotas({ ...v.value, schemaVersion: SCHEMA_VERSION, book: sanearArbol(v.value.book, ctx.newId, avisos), cards: sanearFichas(v.value.cards, ctx.newId), ext: absorber(v.value.ext, ctx.now) }, ctx.now), ctx.now);
    return ok({ file: v.value.schemaVersion < SCHEMA_VERSION ? { ...file, ...alEsquema3(file.book, file.ext, avisos) } : file, versions: [] });
  }
  const v0 = raw.kind === "book"; // formato 0: solo el libro
  const p = sanearProyecto(raw, ctx.newId);
  if (!p) return err("NOT_PROJECT", t("arc.sinObra"));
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
export const aProyecto = (f: ShakesFile, versions: Version[] = []): Project => ({ book: f.book, cards: f.cards, goal: f.goal, versions, log: f.log, dailyGoal: f.dailyGoal, ext: f.ext, lang: f.lang, last: f.last, file: { projectId: f.projectId, revision: f.revision, extensions: f.extensions, esquema: SCHEMA_VERSION } });

// `revision`: la que se escribe ahora. Quien guarda la lleva (sube en cada escritura). Sin `p.file` se crea una identidad nueva.
export function aArchivo(p: Project, revision: number, ctx: Pick<Contexto, "appVersion" | "now">): ShakesFile {
  const m = p.file ?? nuevaMeta();
  return { format: FORMAT, schemaVersion: SCHEMA_VERSION, appVersion: ctx.appVersion, projectId: m.projectId, revision, savedAt: ctx.now, book: p.book, cards: p.cards, goal: p.goal, dailyGoal: p.dailyGoal, log: p.log, ext: p.ext ?? {}, lang: p.lang, last: p.last, extensions: m.extensions };
}
