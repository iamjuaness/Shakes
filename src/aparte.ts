// The search with a regular expression, in a Worker. After 2 s without an answer the Worker stops, and the search has no result.
import { scenes, type BuscarOpc, type Coincidencia, type Node } from "./tree";

export const TOPE = 2000;
let w: Worker | null = null, turno = 0;

// `fin` gets the results, or null if the expression is too slow. The function that it gives back stops the search.
export function buscarAparte(book: Node, q: string, o: BuscarOpc, fin: (lista: Coincidencia[] | null) => void): () => void {
  const yo = (w ??= new Worker(new URL("./buscarWorker.ts", import.meta.url), { type: "module" })), n = ++turno;
  const parar = () => { yo.terminate(); if (w === yo) w = null; };
  const reloj = setTimeout(() => { abierta = false; parar(); fin(null); }, TOPE);
  let abierta = true;
  yo.onmessage = ({ data }) => {
    if (data.n !== n || !abierta) return;
    abierta = false;
    clearTimeout(reloj);
    const caps = new Map(scenes(book).map((s) => [s.scene.id, s.scene]));
    fin(data.lista.map(({ id, ...c }: Omit<Coincidencia, "scene"> & { id: string }) => ({ ...c, scene: caps.get(id)! })));
  };
  yo.postMessage({ n, book, q, o });
  return () => { if (!abierta) return; abierta = false; clearTimeout(reloj); parar(); };
}
