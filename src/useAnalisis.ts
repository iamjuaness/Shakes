// The side of the page: it sends the chapters that changed to the Worker and gets the results by parts (REN-07).
import { useDeferredValue, useEffect, useMemo, useState } from "react";
import { sinTexto, type DatosAnalisis, type Pedido, type Respuesta, type Tarea } from "./analisis";
import type { Archivo, DatosExportar, Hecho, Paso } from "./exportar";
import { anotar } from "./diagnostico";
import { getLang } from "./i18n";
import { scenes, type Node } from "./tree";

export type Datos = Omit<DatosAnalisis, "base" | "ui" | "libro">;
export class Cliente {
  private w: Worker | null = null;
  private enviados = new Map<string, Node>(); // what the Worker has: the tree is immutable, so another reference is another text
  private esperan = new Map<number, { tarea: Tarea; al: (r: Respuesta) => void }>();
  private partes = new Map<Tarea, Map<string, unknown>>(); // the last result of each chapter, and of the book with the key ""
  private turno = 0;
  lista(tarea: Tarea): Map<string, unknown> { return this.partes.get(tarea) ?? this.partes.set(tarea, new Map()).get(tarea)!; }
  // `al` gets each part. The function that it gives back leaves the request: an answer that comes later has no effect.
  pedir(tarea: Tarea, libro: Node, datos: Datos, al: (r: Respuesta) => void): () => void {
    const w = this.abrir(), turno = ++this.turno, caps = scenes(libro).map((s) => s.scene), cambiados = caps.filter((c) => this.enviados.get(c.id) !== c);
    for (const c of cambiados) this.enviados.set(c.id, c);
    this.esperan.set(turno, { tarea, al });
    w.postMessage({ turno, tarea, cambiados, orden: caps.map((c) => c.id), datos: { ...datos, base: document.baseURI, ui: getLang(), libro: sinTexto(libro) } } satisfies Pedido);
    return () => void this.esperan.delete(turno);
  }
  cerrar() { this.w?.terminate(); this.w = null; this.enviados.clear(); this.esperan.clear(); this.partes.clear(); }
  private abrir(): Worker {
    if (this.w) return this.w;
    const w = new Worker(new URL("./analisisWorker.ts", import.meta.url), { type: "module" });
    w.onmessage = ({ data }: MessageEvent<Respuesta>) => {
      if (!data.fin && data.parte !== undefined) this.lista(data.tarea).set(data.capId ?? "", data.parte); // also from a request that nobody waits for: the Worker does not send it again
      const quien = this.esperan.get(data.turno);
      if (data.fin) this.esperan.delete(data.turno);
      quien?.al(data);
    };
    w.onerror = (e) => { // the Worker did not start, or it has no memory
      const todos = [...this.esperan]; anotar("analisis", e.message); this.cerrar();
      for (const [turno, { tarea, al }] of todos) al({ turno, tarea, fin: true, error: e.message || "Worker" });
    };
    return (this.w = w);
  }
}
const cliente = new Cliente();
export const cerrarAnalisis = () => cliente.cerrar(); // the project closes

export interface Analisis<C, L> { caps: Map<string, C>; libro: L | null; hechos: number; total: number; listo: boolean; error: string }
// The result of a task, chapter by chapter. The result from before stays on the page until the new one comes. `datos` must keep its reference.
export function useAnalisis<C, L>(tarea: Tarea, obra: Node, datos: Datos, activo = true): Analisis<C, L> & { reintentar: () => void } {
  const ui = getLang(), orden = useMemo(() => scenes(obra).map((s) => s.scene.id), [obra]);
  const foto = (hechos: number, listo: boolean, error = ""): Analisis<C, L> => {
    const l = cliente.lista(tarea) as Map<string, any>;
    return { caps: new Map(orden.flatMap((id) => (l.has(id) ? [[id, l.get(id)]] : []))), libro: l.get("") ?? null, hechos, total: orden.length, listo, error };
  };
  const [r, setR] = useState(() => foto(0, false)), [vez, setVez] = useState(0);
  useEffect(() => {
    if (!activo) return;
    let hechos = 0, reloj: ReturnType<typeof setTimeout> | undefined, dejar = () => {};
    setR(foto(0, false));
    const inicio = setTimeout(() => (dejar = cliente.pedir(tarea, obra, datos, (m) => {
      if (m.capId) hechos++;
      if (m.fin) { clearTimeout(reloj); setR(foto(hechos, true, m.error)); }
      else reloj ??= setTimeout(() => { reloj = undefined; setR(foto(hechos, false)); }, 150); // a book has many chapters: the page does not draw each one
    }))); // after the page is there: to send a long book takes a moment too (REN-08)
    return () => { clearTimeout(inicio); dejar(); clearTimeout(reloj); };
  }, [tarea, obra, datos, activo, ui, vez]); // eslint-disable-line react-hooks/exhaustive-deps
  // The results of a long book are many: the page opens first, and React draws them in small steps (REN-08).
  const visto = useDeferredValue(r, useMemo<Analisis<C, L>>(() => ({ caps: new Map(), libro: null, hechos: 0, total: 0, listo: false, error: "" }), []));
  return { ...visto, reintentar: () => setVez((n) => n + 1) };
}

// Makes a file in a Worker of its own. The signal stops it at once.
export function exportarAparte(tipo: Archivo, obra: Node, lang: string, exportar: DatosExportar, al: (p: Paso) => void, signal?: AbortSignal): Promise<Hecho> {
  const c = new Cliente();
  return new Promise<Hecho>((ok, mal) => {
    signal?.throwIfAborted(); // the fonts load before this: the user can cancel in that time
    signal?.addEventListener("abort", () => mal(signal.reason));
    c.pedir(tipo, obra, { lang, cards: [], exportar }, (r) => {
      if (r.error) mal(new Error(r.error)); else if (r.fin) ok(r.parte as Hecho); else al((r.parte as { paso: Paso }).paso);
    });
  }).finally(() => c.cerrar());
}
