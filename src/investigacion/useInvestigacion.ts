// The research module and the open project: the window to cite, the page «Fuentes», and a note that goes in the text (INV-04, INV-05).
import { useState } from "react";
import type { Editor } from "@tiptap/react";
import { t } from "../i18n";
import { getSettings } from "../settings";
import { estiloDe } from "../tipografia";
import { conTexto, find } from "../tree";
import type { Paneles } from "../usePaneles";
import type { Datos } from "../useProyecto";
import { leerAjustes } from "./citas";
import { cambiarCita, insertarCita, insertarNota, type CitaPuesta } from "./enTexto";
import { ESTILOS } from "./estilos";
import { leerNotas, ponerNotas } from "./fuentes";

export type VistaInv = "fuentes" | "notas" | "control";

export function useInvestigacion({ proyecto, setProject }: Datos, { selected, tab, setTab, openScene, pendiente, editorActivo }: Paneles, setStatus: (m: string) => void) {
  const [citando, setCitando] = useState<{ e: Editor; previa?: CitaPuesta } | null>(null); // `previa`: a citation of the text that the user changes
  const [vistaInv, setVistaInv] = useState<VistaInv>("fuentes"); // they stay when you go to the text and come back
  const [fuenteId, setFuenteId] = useState<string | null>(null);
  const verFuente = (id: string | null) => { setCitando(null); setVistaInv("fuentes"); setFuenteId(id); setTab("fuentes"); };
  const ponerCita = (fuente: string | null, paginas = "") => {
    const { e, previa } = citando!;
    setCitando(null);
    if (e.isDestroyed) return;
    if (previa) cambiarCita(e, previa.pos, fuente, paginas); else if (fuente !== null) insertarCita(e, fuente, paginas);
  };
  // It goes where the cursor is in the open chapter. From another page, the chapter opens first.
  const notaAlTexto = (id: string) => {
    const p = proyecto.actual(), cap = find(p.book, selected), nota = leerNotas(p.ext).find((n) => n.id === id);
    if (!nota || !cap || !conTexto(cap.kind)) return setStatus(t("ni.sinCapitulo"));
    const poner = (e: Editor) => {
      insertarNota(e, nota, estiloDe(p.lang || getSettings().lang, p.ext), ESTILOS[leerAjustes(p.ext).estilo].bloque);
      if (!nota.capitulos.includes(cap.id)) setProject((q) => ({ ...q, ext: ponerNotas(q.ext, (ns) => ns.map((n) => (n.id === id ? { ...n, capitulos: [...n.capitulos, cap.id] } : n))) }));
      setStatus(t("ni.puesta", { t: cap.title }));
    };
    const e = editorActivo.current;
    if (tab === "book" && e && !e.isDestroyed) return poner(e);
    pendiente.current = poner;
    openScene(cap.id);
  };
  return { citando, citar: (e: Editor, previa?: CitaPuesta) => setCitando({ e, previa }), ponerCita, cerrarCitar: () => setCitando(null), vistaInv, setVistaInv, fuenteId, setFuenteId, verFuente, notaAlTexto };
}
