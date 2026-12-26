// The search panel: when it is open, and the change of all the results.
import { useState } from "react";
import { confirmAsk } from "./dialog";
import { t } from "./i18n";
import { altasDe } from "./useOperaciones";
import { conRevisiones } from "./cambios";
import { coincidencias, replaceAll, snapshot, type BuscarOpc } from "./tree";
import type { Paneles } from "./usePaneles";
import type { Datos } from "./useProyecto";

export function useBusqueda({ proyecto, estructura }: Datos, { tab, setTab, setCajon, setCardId, setVistaRev }: Paneles, setStatus: (m: string) => void) {
  const [buscar, setBuscar] = useState<{ reemplazo: boolean; k: number } | null>(null); // panel Buscar abierto
  const abrirBuscar = (reemplazo: boolean) => { setTab("book"); setVistaRev("marcas"); setBuscar((b) => ({ reemplazo, k: (b?.k ?? 0) + 1 })); }; // el panel busca en el texto: acompaña al manuscrito
  // «Buscar» ya no es pestaña: abre el panel lateral, y si ya estaba abierto lo cierra.
  const irATab = (id: string) => {
    setCajon(false);
    if (id === "search") { if (buscar && tab === "book") setBuscar(null); else abrirBuscar(false); return; }
    if (id === "map") setCardId(null);
    setTab(id);
  };
  async function replaceEverywhere(q: string, r: string, o: BuscarOpc = {}) {
    const hits = coincidencias(proyecto.actual().book, q, o, Infinity);
    const n = hits.length;
    if (!n || !(await confirmAsk(t("d.replace", { n, s: new Set(hits.map((h) => h.scene.id)).size, r }), t("se.replaceAll")))) return;
    estructura(t("snap.replace"), (p) => {
      const { altas, marca } = altasDe(p.book.meta?.author), book = replaceAll(p.book, q, r, o, p.ext?.registrar ? marca : undefined)[0];
      return conRevisiones({ ...snapshot(p, t("snap.beforeReplace"), true), book }, altas);
    });
    setStatus(t("st.replaced", { n }));
  }
  return { buscar, abrirBuscar, cerrarBuscar: () => setBuscar(null), irATab, replaceEverywhere };
}
