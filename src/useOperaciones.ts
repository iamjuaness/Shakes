// The window of the operations on the text: what it needs, and the change in the project (EDI-14).
import { useState } from "react";
import { rangoDe } from "./Buscar";
import { t } from "./i18n";
import { operar, type Alcance, type Con, type Operacion } from "./operaciones";
import type { Cambio } from "./registro";
import { getSettings } from "./settings";
import { estiloDe } from "./tipografia";
import { FORMATOS, find, formatoDe, snapshot, type Node, type Rango } from "./tree";
import { conRevisiones } from "./cambios";
import type { Paneles } from "./usePaneles";
import type { Datos } from "./useProyecto";

// The ids of the changes of a replacement or of an operation, when the record is on: each one can be rejected alone (REV-01).
export function altasDe(autor = "") {
  const altas: Cambio[] = [], fecha = new Date().toISOString(), alta = (tipo: "ins" | "del") => { const id = crypto.randomUUID().slice(0, 8); altas.push({ id, tipo, autor, fecha }); return id; };
  return { altas, marca: () => ({ del: alta("del"), ins: alta("ins") }) };
}

export function useOperaciones({ proyecto, estructura }: Datos, { selected, tab, editorActivo }: Paneles, setStatus: (m: string) => void) {
  const [operando, setOperando] = useState<{ book: Node; cap?: Node; seleccion: Rango | null; con: Con; registrando: boolean } | null>(null);
  const abrirOperaciones = () => {
    const p = proyecto.actual(), { book } = p, e = editorActivo.current, cap = tab === "book" ? find(book, selected) : undefined, abierto = cap?.content !== undefined ? cap : undefined;
    const s = abierto && e && !e.isDestroyed ? e.state.selection : null, idioma = p.lang || getSettings().lang;
    setOperando({ book, cap: abierto, seleccion: s && !s.empty ? rangoDe(e!.state.doc, s.from, s.to) : null, registrando: !!p.ext?.registrar,
      con: { idioma, estilo: estiloDe(idioma, p.ext), lineal: (id) => { const f = formatoDe(book, id); return !!f && (f === "poetry" || FORMATOS[f].base === "script"); } } });
  };
  // The book can have new text since the preview: the operation runs again.
  const aplicarOperacion = (op: Operacion, alcance: Alcance) => {
    const { con } = operando!, nombre = t(`op.${op}`);
    let n = 0;
    setOperando(null);
    estructura(nombre, (p) => {
      const { altas, marca } = altasDe(p.book.meta?.author), r = operar(p.book, op, alcance, con, p.ext?.registrar ? marca : undefined);
      n = r.n;
      return conRevisiones({ ...snapshot(p, t("op.antes", { o: nombre }), true), book: r.book }, altas);
    });
    setStatus(t("op.hecho", { o: nombre, n }));
  };
  return { operando, abrirOperaciones, aplicarOperacion, cerrarOperaciones: () => setOperando(null) };
}
