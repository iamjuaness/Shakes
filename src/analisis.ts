// The slow work on a book: continuity, review, numbers and files to export (REN-07). It runs in a Worker (`analisisWorker.ts`), and it has no
// page: the tests run it in Node. It keeps the result of each chapter, and calculates again only the chapters that changed.
// Test: node src/analisis.test.ts
import { cargarLengua } from "./lengua/idiomas.ts";
import { voces } from "./lengua/narracion.ts";
import { medirPlan } from "./contraste.ts";
import type { Decisiones } from "./menciones.ts";
import { bloquesDe } from "./bloques.ts";
import { exportar, type DatosExportar } from "./exportar.ts";
import { setLang, type Lang } from "./i18n.ts";
import { metricas } from "./metricas.ts";
import { estructura, resumir, revisarCapitulo, type Grafia, type HallazgoEd, type Resumen } from "./pasadas.ts";
import { analizar, type Viaje } from "./reglas.ts";
import type { Historia } from "./relato.ts";
import { analyze, conTexto, dialogueShare, find, namesOf, prosa, type Card, type Node, type Style } from "./tree.ts";

export type Tarea = "continuidad" | "revision" | "metricas" | "estadisticas" | "plan" | "pdf" | "docx" | "epub";
// What a task needs besides the text. `libro` is the tree without the text of the chapters.
export interface DatosAnalisis {
  base: string; ui: Lang; lang: string; libro: Node; cards: Card[]; // base: the address of the files of the app
  historia?: Historia; terminos?: string[]; crono?: Parameters<typeof analizar>[4];
  viajes?: Viaje[]; decisiones?: Decisiones; grafias?: Grafia[]; numeros?: number; tipografia?: unknown; exportar?: DatosExportar;
  actual?: string; // the part of the book that is open: it has its own statistics
}
export interface Pedido { turno: number; tarea: Tarea; cambiados: Node[]; orden: string[]; datos: DatosAnalisis }
// `capId`: the result of one chapter, without `parte` if the page has it already. Without `capId`, the result of the whole book. An export gives its
// steps before its file.
export interface Respuesta { turno: number; tarea: Tarea; capId?: string; parte?: unknown; fin: boolean; error?: string }
export interface ParteRevision { hallazgos: HallazgoEd[] }
export interface Cuenta { s: Style; dialogo: number }
export interface Estadisticas { libro: Cuenta; actual?: Cuenta & { id: string } }

interface Hecha { nodo: Node; parte: unknown; enviada?: boolean }

export const sinTexto = (n: Node): Node => ({ ...n, ...(conTexto(n.kind) ? { content: "" } : {}), children: n.children.map(sinTexto) });
const conSuTexto = (n: Node, caps: Map<string, Node>): Node => ({ ...n, ...(conTexto(n.kind) ? { content: caps.get(n.id)?.content ?? "" } : {}), children: n.children.map((c) => conSuTexto(c, caps)) });

export function crearAnalisis(responder: (r: Respuesta, ceder?: Transferable[]) => void, pausa: () => Promise<unknown> = () => new Promise((r) => setTimeout(r))) {
  const caps = new Map<string, Node>(), ultimo = new Map<Tarea, number>(); // the last request of each task: the ones before it stop
  const hechas = new Map<string, { clave: string; de: Map<string, Hecha> }>();
  // Calculates a part of each chapter, or takes it from the last time. `clave`: what the result depends on, besides the text.
  async function porCapitulo<T>(p: Pedido, que: string, clave: string, f: (c: Node) => T, al?: (x: T | undefined, id: string) => void): Promise<Map<string, T> | null> {
    const previo = hechas.get(que), de = previo?.clave === clave ? previo.de : new Map<string, Hecha>(), out = new Map<string, T>();
    hechas.set(que, { clave, de });
    for (const id of p.orden) {
      const nodo = caps.get(id);
      if (!nodo) continue;
      let x = de.get(id);
      if (x?.nodo !== nodo) {
        await pausa(); // a new request can come in
        if (ultimo.get(p.tarea) !== p.turno) return null;
        de.set(id, (x = { nodo, parte: f(nodo) }));
      }
      out.set(id, x.parte as T);
      if (al) { al(x.enviada ? undefined : (x.parte as T), id); x.enviada = true; }
    }
    for (const id of de.keys()) if (!out.has(id)) de.delete(id);
    return out;
  }
  async function hacer(p: Pedido): Promise<void> {
    const { datos: d, turno, tarea } = p, dar = (parte: unknown, capId?: string) => responder({ turno, tarea, capId, parte, fin: false });
    setLang(d.ui);
    const personajes = d.cards.filter((c) => c.type === "character").map(namesOf).filter((n) => n.length);
    if (tarea === "continuidad") dar(analizar(conSuTexto(d.libro, caps), d.cards, d.historia!, d.terminos, d.crono, d.viajes));
    else if (tarea === "estadisticas") {
      const nombres = d.cards.map((c) => c.name), libro = conSuTexto(d.libro, caps), actual = d.actual === undefined ? null : find(libro, d.actual);
      const contar = (n: Node): Cuenta => ({ s: analyze(prosa(n), nombres, d.lang), dialogo: dialogueShare(n) });
      dar({ libro: contar(libro), ...(actual ? { actual: { ...contar(actual), id: actual.id } } : {}) } satisfies Estadisticas);
    }
    else if (tarea === "plan") { if (!(await porCapitulo(p, "plan", JSON.stringify([d.lang, d.cards.map((c) => [c.id, c.type, c.name, c.alias]), d.decisiones]), (c) => medirPlan(c, d.lang, d.cards, d.decisiones ?? {}), dar))) return; }
    else if (tarea === "revision") {
      const l = await cargarLengua(d.lang), x = { lang: d.lang, ext: { tipografia: d.tipografia }, grafias: d.grafias ?? [], numeros: d.numeros ?? 0, personajes };
      const resumenes = await porCapitulo(p, "resumen", "", resumir);
      if (!resumenes) return;
      dar({ hallazgos: estructura([...resumenes].map(([id, r]) => ({ id, r: r as Resumen }))) } satisfies ParteRevision);
      if (!(await porCapitulo(p, "revision", JSON.stringify([x, l.completa]), (c): ParteRevision => ({ hallazgos: revisarCapitulo(c, l, x) }), dar))) return;
    } else if (tarea === "metricas") {
      if (!(await porCapitulo(p, "metricas", d.lang, (c) => metricas(c, d.lang), dar))) return;
      const parrafos = await porCapitulo(p, "parrafos", "", (c) => bloquesDe(c.content).filter((b) => !b.codigo && b.texto.trim()).map((b) => b.texto));
      if (!parrafos) return;
      dar(voces([...parrafos.values()].flat(), personajes));
    } else {
      const hecho = await exportar(tarea, conSuTexto(d.libro, caps), d.lang, d.exportar ?? {}, (paso) => dar({ paso }));
      responder({ turno, tarea, parte: hecho, fin: true }, [hecho.datos.buffer]);
      return;
    }
    if (ultimo.get(tarea) === turno) responder({ turno, tarea, fin: true });
  }
  return async (p: Pedido): Promise<void> => {
    for (const c of p.cambiados) caps.set(c.id, c);
    ultimo.set(p.tarea, p.turno);
    try { await hacer(p); } catch (e: any) { console.error(e); responder({ turno: p.turno, tarea: p.tarea, fin: true, error: String(e?.message ?? e) }); }
  };
}
