// The window to cite a source (INV-05): search it, give the page, and see what the text will say. The same window changes or removes a citation.
import { useState } from "react";
import { t } from "../i18n";
import type { Node, Project } from "../tree";
import { Modal } from "../ui/Modal";
import { Empty } from "../ui/States";
import { verCitas } from "./citas";
import type { CitaPuesta } from "./enTexto";
import { filtrar, leerFuentes, resumenDe } from "./fuentes";

interface Props { project: Project; capitulo?: Node; lang: string; previa?: CitaPuesta; onCitar: (fuente: string | null, paginas?: string) => void; onVer: (fuente: string | null) => void; onClose: () => void }
export function VentanaCitar({ project, capitulo, lang, previa, onCitar, onVer, onClose }: Props) {
  const fuentes = leerFuentes(project.ext), [q, setQ] = useState(""), [paginas, setPaginas] = useState(previa?.paginas ?? "");
  const [elegida, setElegida] = useState(previa?.fuente ?? ""), lista = filtrar(fuentes, { q }, lang);
  const una = lista.find((f) => f.id === elegida) ?? (previa && !q ? undefined : lista[0]); // the first one that the search finds, so Enter cites it
  const titulo = t(previa ? "ci.cambiar" : "ci.titulo");
  return (
    <Modal label={titulo} className="ancho" onClose={onClose}>
      <form className="dialog citar" onSubmit={(e) => { e.preventDefault(); if (una) onCitar(una.id, paginas.trim()); }}>
        <h2>{titulo}</h2>
        {previa && !fuentes.some((f) => f.id === previa.fuente) && <p className="warn">{t("ci.falta")}</p>}
        {!fuentes.length ? <Empty icon="book" text={t("fu.vacio")} /> : <>
          <label className="campo">{t("ci.buscar")}<input data-autofocus type="search" value={q} onChange={(e) => setQ(e.target.value)} /></label>
          <select size={8} aria-label={t("ci.lista")} value={una?.id ?? ""} onChange={(e) => setElegida(e.target.value)} onDoubleClick={() => una && onCitar(una.id, paginas.trim())}>
            {lista.map((f) => <option key={f.id} value={f.id}>{[resumenDe(f), f.titulo].filter(Boolean).join(" — ") || t("fu.sinTitulo")}</option>)}
          </select>
          {!lista.length && <p className="muted" role="status">{t("fu.nada")}</p>}
          <label className="campo">{t("ci.paginas")}<input value={paginas} placeholder={t("ci.paginas.ph")} onChange={(e) => setPaginas(e.target.value)} /></label>
          {una && <p role="status">{t("ci.dira")} <strong>{verCitas(project.book, capitulo?.id ?? "", project.ext, lang)(una.id, paginas.trim())}</strong></p>}
        </>}
        <div className="row">
          {previa && <button type="button" className="danger" onClick={() => onCitar(null)}>{t("ci.quitar")}</button>}
          {una ? previa && <button type="button" onClick={() => onVer(una.id)}>{t("ci.ver")}</button> : <button type="button" className={fuentes.length ? "" : "on"} data-autofocus={fuentes.length ? undefined : true} onClick={() => onVer(null)}>{t("ci.irFuentes")}</button>}
          <button type="button" onClick={onClose}>{t("d.cancel")}</button>
          {fuentes.length > 0 && <button className="on" disabled={!una}>{t(previa ? "ci.guardar" : "ci.citar")}</button>}
        </div>
      </form>
    </Modal>
  );
}
