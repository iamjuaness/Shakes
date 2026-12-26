// The operations on the recorded changes of a project (REV-01, REV-02 and REV-05): who made each one, to accept, to reject and to compare.
// `ext.revisiones` has the record of each change, `ext.decisiones` what the user decided, and `ext.capitulosNuevos` the chapters of a reader.
import { Transform } from "@tiptap/pm/transform";
import { conDecisiones, decision, type Decision } from "./decisiones";
import { NUCLEO } from "./editorExtra";
import { t } from "./i18n";
import { docDe, htmlDe } from "./marcas";
import { grupos, resolver, type Cambio, type Grupo } from "./registro";
import { comparar, emparejar, type Comentario } from "./revision";
import { htmlFinal } from "./texto";
import { find, newNode, scenes, snapshot, update, type Node, type Project } from "./tree";

export const leerRevisiones = (ext: Record<string, any> | undefined): Cambio[] => (Array.isArray(ext?.revisiones) ? ext!.revisiones.filter((c: any) => c && typeof c.id === "string") : []);
// shortcut: the record of a resolved change stays here (~120 bytes), because a version can still have its mark. Clean it when a project has more than 50 000.
export const mapaRevisiones = (ext: Record<string, any> | undefined) => new Map(leerRevisiones(ext).map((c) => [c.id, c]));
export const conRevisiones = (p: Project, mas: Cambio[]): Project => (mas.length ? { ...p, ext: { ...p.ext, revisiones: [...leerRevisiones(p.ext), ...mas] } } : p);

export const hayCambios = (html?: string) => !!html && / data-r[fp]?="/.test(html);
const hechos = new WeakMap<Node, Grupo[]>(); // a node never changes, and to read its text is slow
export const gruposDe = (cap: Node, cambios: Map<string, Cambio>) => { let g = hechos.get(cap); if (!g) hechos.set(cap, (g = grupos(docDe(cap.content!, NUCLEO), cambios))); return g; };
export interface Pendiente { scene: Node; nombre: string; lista: Grupo[] }
export const pendientesDe = (p: Project): Pendiente[] => { const cambios = mapaRevisiones(p.ext); return scenes(p.book).filter((s) => hayCambios(s.scene.content)).map(({ scene, path }) => ({ scene, nombre: path ? `${path} › ${scene.title}` : scene.title, lista: gruposDe(scene, cambios) })).filter((x) => x.lista.length); };

// What the user did not decide yet in a work: its recorded changes and its open comments. undefined: nothing.
export function sinDecidir(p: Project, obra: Node): { cambios: Cambio[]; comentarios: Comentario[] } | undefined {
  const caps = scenes(obra).map((s) => s.scene), usados = new Set(caps.flatMap((c) => (hayCambios(c.content) ? [...c.content!.matchAll(/ data-r[fp]?="([^"]+)"/g)].flatMap((m) => m[1].split(" ").map((x) => x.replace(/^(?:ins|del):/, ""))) : [])));
  const cambios = leerRevisiones(p.ext).filter((c) => usados.has(c.id)), comentarios = ((p.ext?.comentarios ?? []) as Comentario[]).filter((c) => !c.hecho && caps.some((x) => x.id === c.cap));
  return cambios.length || comentarios.length ? { cambios, comentarios } : undefined;
}
// Accepts or rejects all the changes of a text that is not in the project yet: a file from Word (REV-04).
export const resolverHtml = (html: string, acepta: boolean, cambios: Cambio[]) => (hayCambios(html) ? htmlDe(resolver(new Transform(docDe(html, NUCLEO)), acepta, new Map(cambios.map((c) => [c.id, c]))).doc) : html);

// `ids`: only these changes. `autor`: only the ones of this author. Each decision goes to the history.
export interface Alcance { caps: string[]; ids?: string[]; autor?: string | null }
export function decidirEn(p: Project, acepta: boolean, { caps, ids, autor = null }: Alcance): Project {
  const mapa = mapaRevisiones(p.ext), fecha = new Date().toISOString(), hechas: Decision[] = [];
  const book = caps.reduce((b, id) => update(b, id, (n) => {
    if (!hayCambios(n.content)) return n;
    const doc = docDe(n.content!, NUCLEO), gs = grupos(doc, mapa).filter((g) => (!ids || g.ids.some((x) => ids.includes(x))) && (autor === null || g.autor === autor));
    if (!gs.length) return n;
    hechas.push(...gs.map((g) => decision(g, n, acepta, fecha)));
    return { ...n, content: htmlDe(resolver(new Transform(doc), acepta, mapa, new Set(gs.flatMap((g) => g.ids))).doc) };
  }), p.book);
  return conDecisiones({ ...p, book }, hechas);
}

// ---------- Compare (REV-05) ----------
interface NuevoCapitulo { titulo: string; html: string; de: string }
export const leerNuevos = (ext: Record<string, any> | undefined): NuevoCapitulo[] => (Array.isArray(ext?.capitulosNuevos) ? ext!.capitulosNuevos.filter((n: any) => n && typeof n.titulo === "string" && typeof n.html === "string") : []);
export const conNuevos = (p: Project, nuevos: NuevoCapitulo[]): Project => { const { capitulosNuevos: _, ...ext } = p.ext ?? {}; return { ...p, ext: nuevos.length ? { ...ext, capitulosNuevos: nuevos } : ext }; };

// `pares`: the other text of each chapter. What the chapters had without a decision is accepted: the page asks first, and a version has it.
interface Contra { nombre: string; entrante: boolean; parcial?: boolean; pares: Map<string, string>; nuevos: { titulo: string; html: string }[] }
function marcar(p: Project, { nombre, entrante, parcial, pares, nuevos }: Contra): Project {
  const mapa = mapaRevisiones(p.ext), altas: Cambio[] = [], nuevas = new Set<string>(), fecha = new Date().toISOString();
  const autor = entrante ? nombre.replace(/\.[^.]+$/, "") : p.book.meta?.author ?? "", usados = { has: (id: string) => mapa.has(id) || nuevas.has(id) };
  const ir = (n: Node): Node => {
    const children = n.children.map(ir), igual = children.every((c, i) => c === n.children[i]), otro = pares.get(n.id);
    const base = igual ? n : { ...n, children };
    if (otro === undefined) return base;
    const mio = n.content ?? "", sin = hayCambios(mio), limpio = htmlFinal(otro);
    if (!sin && htmlFinal(mio) === limpio) return base;
    const doc = sin ? resolver(new Transform(docDe(mio, NUCLEO)), true, mapa).doc : docDe(mio, NUCLEO);
    const x = comparar(doc, docDe(limpio, NUCLEO), { autor, fecha, de: nombre, entrante, parcial }, usados);
    if (!x.cambios.length && !sin) return base;
    for (const c of x.cambios) { altas.push(c); nuevas.add(c.id); }
    return { ...base, content: htmlDe(x.doc) };
  };
  return conNuevos(conRevisiones({ ...p, book: ir(p.book) }, altas), [...leerNuevos(p.ext), ...nuevos.map((n) => ({ ...n, de: nombre }))]);
}
// The own text gets the differences with `libro` as recorded changes. A version of the project is saved first.
export function compararCon(p: Project, libro: Node, c: Pick<Contra, "nombre" | "entrante" | "parcial">): Project {
  const { pares, nuevos } = emparejar(p.book, libro);
  return marcar(snapshot(p, t("rev.snap"), true), { ...c, pares: new Map([...pares].map(([id, n]) => [id, n.content ?? ""])), nuevos: c.entrante ? nuevos.map((n) => ({ titulo: n.title, html: htmlFinal(n.content) })) : [] });
}
// The differences between two texts, only to read them.
export function compararTextos(antes: string, despues: string): Grupo[] {
  const x = comparar(docDe(htmlFinal(antes), NUCLEO), docDe(htmlFinal(despues), NUCLEO), { autor: "", fecha: "", de: "", entrante: true });
  return grupos(x.doc, new Map(x.cambios.map((c) => [c.id, c])));
}
// The names of the comparisons that still have changes or chapters to decide.
export const comparaciones = (p: Project, lista: Pendiente[]) => [...new Set([...lista.flatMap((x) => x.lista.map((g) => g.de)), ...leerNuevos(p.ext).map((n) => n.de)])].filter((x): x is string => !!x);
// Leaves a comparison: the text stays as it was before it. It is not a decision, and it does not go to the history.
export function dejarComparacion(p: Project, nombre: string): Project {
  const mapa = mapaRevisiones(p.ext), suyos = (entrante: boolean) => new Set([...mapa.values()].filter((c) => c.de === nombre && !!c.entrante === entrante).map((c) => c.id)), llega = suyos(true), hecho = suyos(false);
  const book = scenes(p.book).reduce((b, { scene }) => (hayCambios(scene.content) ? update(b, scene.id, (n) => ({ ...n, content: htmlDe(resolver(resolver(new Transform(docDe(n.content!, NUCLEO)), false, mapa, llega), true, mapa, hecho).doc) })) : b), p.book);
  return conNuevos({ ...p, book }, leerNuevos(p.ext).filter((n) => n.de !== nombre));
}
// A chapter that a reader added goes to the end of the book, or of the last book of a series.
export function anadirCapitulo(p: Project, i: number, anadir: boolean): Project {
  const nuevos = leerNuevos(p.ext), n = nuevos[i], q = conNuevos(p, nuevos.filter((_, k) => k !== i));
  if (!anadir || !n) return q;
  const cap = { ...newNode("chapter", 0), title: n.titulo, content: n.html }, { book } = p;
  return { ...q, book: book.kind === "book" ? { ...book, children: [...book.children, cap] } : { ...book, children: book.children.map((b, k, a) => (k === a.length - 1 ? { ...b, children: [...b.children, cap] } : b)) } };
}

// The review of 2.x kept the other text in `ext.revision`. Now its differences are recorded changes. A copy stays in `ext.legado`.
export function convertirSesion(p: Project): Project {
  const { revision: r, ...ext } = p.ext ?? {};
  if (r === undefined) return p;
  const legado = { legado: { ...ext.legado, revision: r }, migrado: { ...ext.migrado, revision: new Date().toISOString() } };
  if (!r || typeof r !== "object" || !r.otro || typeof r.otro !== "object") return { ...p, ext: { ...ext, ...legado } };
  const pares = new Map(Object.entries<any>(r.otro).filter(([id, html]) => typeof html === "string" && !hayCambios(find(p.book, id)?.content)));
  const nuevos = (Array.isArray(r.nuevos) ? r.nuevos : []).filter((n: any) => n && typeof n.html === "string").map((n: any) => ({ titulo: String(n.titulo ?? ""), html: n.html }));
  const q = marcar({ ...snapshot(p, t("rev.snap"), true), ext }, { nombre: String(r.nombre ?? ""), entrante: !!r.entrante, parcial: !!r.sinTablas, pares, nuevos });
  return { ...q, ext: { ...q.ext, ...legado } };
}
