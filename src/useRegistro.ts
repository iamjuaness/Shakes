// The recorded changes in the open project (REV-01, REV-02). `ext.registrar` is the switch. `cambios.ts` has the operations.
import { useEffect, useMemo, useRef } from "react";
import type { Editor } from "@tiptap/react";
import { compararCon, conRevisiones, convertirSesion, decidirEn, hayCambios, mapaRevisiones, type Alcance } from "./cambios";
import { conDecisiones, decision } from "./decisiones";
import { t } from "./i18n";
import type { Registrador } from "./marcas";
import { grupos, seleccionar, vecino, type Cambio } from "./registro";
import { find, scenes, snapshot, update, type Node } from "./tree";
import type { Paneles, VistaRev } from "./usePaneles";
import type { Datos } from "./useProyecto";

const ENTRE_COPIAS = 10 * 60_000; // ms between two previous versions of the same chapter
export function useRegistro({ project, proyecto, setProject, estructura }: Datos, { editorActivo, pendiente, openScene, selected, tab, vistaRev, setVistaRev }: Paneles, flash: (m: string) => void) {
  const activo = !!project.ext?.registrar, autor = project.book.meta?.author ?? "";
  const cambios = useMemo(() => mapaRevisiones(project.ext), [project.ext?.revisiones]); // eslint-disable-line react-hooks/exhaustive-deps
  const copias = useRef(new Map<string, number>());
  // A project from 2.x with a review that is not finished
  useEffect(() => { if (project.ext?.revision !== undefined) setProject(convertirSesion); }, [project.ext?.revision]); // eslint-disable-line react-hooks/exhaustive-deps
  // The editor calls these in the middle of a change: the project changes after it. A record goes to the project with its text.
  const alta = (c: Cambio) => { cambios.set(c.id, c); proyecto.conTexto((p) => conRevisiones(p, [c])); };
  const registroDe = (id: string): Registrador => ({
    activo, autor, cambios, alta,
    alLimite(antes) {
      const ahora = Date.now();
      queueMicrotask(() => {
        flash(t("reg.limite"));
        if (ahora - (copias.current.get(id) ?? 0) < ENTRE_COPIAS) return;
        copias.current.set(id, ahora);
        setProject((p) => ({ ...snapshot({ ...p, book: update(p.book, id, (n) => ({ ...n, content: antes })) }, t("reg.antes"), true), book: p.book }));
      });
    },
    decidido: (gs, acepta) => proyecto.conTexto((p) => { const cap = find(p.book, id), fecha = new Date().toISOString(); return cap ? conDecisiones(p, gs.map((g) => decision(g, cap, acepta, fecha))) : p; }),
  });
  const alternarRegistro = () => setProject((p) => ({ ...p, ext: { ...p.ext, registrar: !p.ext?.registrar } }));
  // More than one change at a time: a version goes first.
  const decidirCambios = (acepta: boolean, a: Alcance) => void estructura(t(acepta ? "des.aceptar" : "des.rechazar"), (p) => decidirEn(a.ids ? p : snapshot(p, t("reg.snap"), true), acepta, a));
  const comparar = (libro: Node, c: { nombre: string; entrante: boolean; parcial?: boolean }) => estructura(t("des.comparar", { n: c.nombre }), (p) => compararCon(p, libro, c));

  // F7: the next change after the cursor, in this chapter or in the next one that has a change. After the last chapter comes the first one.
  function irACambio(atras: boolean) {
    const p = proyecto.actual(), mapa = mapaRevisiones(p.ext), e = tab === "book" ? editorActivo.current : null, visible = vistaRev === "marcas";
    setVistaRev("marcas");
    const va = (x: Editor, desde?: { from: number; to: number }) => {
      const borde = atras ? x.state.doc.content.size : 0, g = vecino(grupos(x.state.doc, mapa), desde ?? { from: borde, to: borde }, atras);
      // The text comes back to the page before it scrolls.
      if (g) setTimeout(() => { if (x.isDestroyed) return; x.view.dispatch(seleccionar(x.state.tr, g)); x.view.focus(); }, visible ? 0 : 30);
      return !!g;
    };
    if (e && va(e, e.state.selection)) return;
    const caps = scenes(p.book).map((s) => s.scene), n = caps.length, i = caps.findIndex((c) => c.id === selected), desde = i < 0 && atras ? 0 : i;
    for (let k = 1; k <= n; k++) {
      const c = caps[(desde + (atras ? -k : k) + n * 2) % n];
      if (!hayCambios(c.content)) continue;
      if (e && c.id === selected) return void va(e);
      pendiente.current = va;
      return openScene(c.id);
    }
    flash(t("reg.vacio"));
  }
  return { registroDe, alternarRegistro, decidirCambios, comparar, irACambio };
}
export type Revisar = Pick<ReturnType<typeof useRegistro>, "decidirCambios" | "irACambio"> & Pick<Paneles, "vistaRev"> & { setVistaRev: (v: VistaRev) => void; abrirPagina: () => void };
