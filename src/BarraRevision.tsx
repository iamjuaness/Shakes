// The bar of the review, under the format bar (REV-02). It is there only while the chapter has changes to accept or reject.
import { useEffect, useMemo, useState } from "react";
import { useEditorState, type Editor } from "@tiptap/react";
import type { Node as PMNode } from "@tiptap/pm/model";
import { Transform } from "@tiptap/pm/transform";
import { t } from "./i18n";
import { htmlDe, queEs, queEsLeido, quien, resolverEn, type Registrador } from "./marcas";
import { enSeleccion, grupos, resolver, type Cambio, type Grupo } from "./registro";
import { teclaDe } from "./settings";
import { citasEnHtml, type VerCitas } from "./investigacion/enTexto";
import { Icon } from "./ui/Icon";
import { Menu } from "./ui/Menu";
import { VISTAS_REV, type VistaRev } from "./usePaneles";
import type { Revisar } from "./useRegistro";

const PAUSA = 300; // ms after the last letter: the list of a long chapter is not for each letter

export function BarraRevision({ editor, id, registro, revisar }: { editor: Editor; id: string; registro: Registrador; revisar: Revisar }) {
  const [visto, setVisto] = useState<{ doc: PMNode; lista: Grupo[] } | null>(null), { cambios } = registro, sin = !cambios.size;
  useEffect(() => {
    let reloj: ReturnType<typeof setTimeout> | undefined;
    const leer = () => { if (!editor.isDestroyed) setVisto({ doc: editor.state.doc, lista: cambios.size ? grupos(editor.state.doc, cambios) : [] }); };
    const alCambiar = ({ transaction }: { transaction: { docChanged: boolean } }) => { if (transaction.docChanged) { clearTimeout(reloj); reloj = setTimeout(leer, PAUSA); } };
    leer();
    editor.on("transaction", alCambiar);
    return () => { clearTimeout(reloj); editor.off("transaction", alCambiar); };
  }, [editor, id, cambios, sin]);
  const sel = useEditorState({ editor, selector: ({ editor: e }) => ({ from: e.state.selection.from, to: e.state.selection.to }) });
  const lista = visto?.lista ?? [], actuales = visto?.doc === editor.state.doc ? enSeleccion(lista, sel) : [];
  if (!lista.length) return null;
  // Without a change under the cursor, the button goes to the next one. After a decision, too.
  const decidir = (acepta: boolean) => {
    const gs = enSeleccion(grupos(editor.state.doc, cambios), editor.state.selection);
    if (gs.length) resolverEn(editor.view, registro, gs, acepta);
    if (!gs.length || lista.length > gs.length) revisar.irACambio(false); else editor.view.focus();
  };
  const btn = (cara: React.ReactNode, titulo: string, run: () => void, tecla = "", conTexto = false) => (
    <button type="button" title={tecla ? `${titulo} (${tecla})` : titulo} aria-label={conTexto ? undefined : titulo} onMouseDown={(e) => e.preventDefault()} onClick={run}>{cara}{conTexto && titulo}</button>
  );
  const marcas = revisar.vistaRev === "marcas";
  return (
    <div className="revbar" role="toolbar" aria-label={t("reg.barra")}>
      <strong>{t("reg.n", { n: lista.length })}</strong>
      {marcas && <>
        {btn(<Icon name="up" />, t("at.cambioAnt"), () => revisar.irACambio(true), teclaDe("cambioAnt"))}
        {btn(<Icon name="down" />, t("at.cambioSig"), () => revisar.irACambio(false), teclaDe("cambioSig"))}
        {btn(<Icon name="check" />, t("rev.aceptar"), () => decidir(true), "", true)}
        {btn(<Icon name="close" />, t("rev.rechazar"), () => decidir(false), "", true)}
      </>}
      <span className="muted quien" aria-live="polite">{!marcas ? t("rev.soloLectura") : actuales.length > 1 ? t("reg.seleccion", { n: actuales.length }) : actuales[0] ? <>{[quien(actuales[0]), queEs(actuales[0])].filter(Boolean).join(" · ")}{!queEs(actuales[0]) && <span className="sr"> {queEsLeido(actuales[0])}</span>}</> : ""}</span>
      <select aria-label={t("rev.vista")} value={revisar.vistaRev} onChange={(e) => revisar.setVistaRev(e.target.value as VistaRev)}>{VISTAS_REV.map((v) => <option key={v} value={v}>{t(`rev.v.${v}`)}</option>)}</select>
      <Menu label={t("fmt.mas")}>
        <button type="button" onClick={() => revisar.decidirCambios(true, { caps: [id] })}>{t("rev.todoSi")}</button>
        <button type="button" onClick={() => revisar.decidirCambios(false, { caps: [id] })}>{t("rev.todoNo")}</button>
        <button type="button" onClick={revisar.abrirPagina}>{t("rev.verTodos")}</button>
      </Menu>
    </div>
  );
}

// The chapter with all its changes accepted or rejected. It is only to read: the editor waits, with its text and its undo history.
export function VistaResuelta({ doc, vista, cambios, citas }: { doc: PMNode; vista: VistaRev; cambios: Map<string, Cambio>; citas: VerCitas }) {
  const html = useMemo(() => citasEnHtml(htmlDe(resolver(new Transform(doc), vista === "final", cambios).doc), citas), [doc, vista, cambios, citas]);
  return <div className="tiptap ProseMirror resuelta" role="document" aria-label={t(`rev.v.${vista}`)} onClick={(e) => { if ((e.target as Element).closest("a")) e.preventDefault(); }} dangerouslySetInnerHTML={{ __html: html }} />;
}
