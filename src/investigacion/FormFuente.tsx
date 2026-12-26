// The form of one source (INV-01), its PDF (INV-03) and how it will be in the bibliography. The fields depend on the type of the source.
import { useState } from "react";
import { anotar } from "../diagnostico";
import { confirmAsk } from "../dialog";
import { leerEtiquetas } from "../fichas";
import { t } from "../i18n";
import { textoDe } from "../texto";
import type { Node } from "../tree";
import { Icon } from "../ui/Icon";
import { abrirAdjunto, adjuntar, nombreAdjunto, quitarAdjunto } from "./adjuntos";
import { ESTILOS, referencias, type IdEstilo } from "./estilos";
import { CAMPOS, ROLES, TIPOS, resumenDe, type Autor, type CampoTexto, type Fuente, type Rol, type TipoFuente } from "./fuentes";

const TODOS = CAMPOS.otro;
const ANCHOS: CampoTexto[] = ["contenedor", "url"]; // the long ones have the whole row
const FECHAS: CampoTexto[] = ["fecha", "consultado"];

// The reference comes with `<em>` for the italics, and nothing else.
export const Referencia = ({ html }: { html: string }) => <>{html.split(/<\/?em>/).map((s, i) => (i % 2 ? <em key={i}>{textoDe(s)}</em> : textoDe(s)))}</>;

interface Props {
  fuente: Fuente; estilo: IdEstilo; lang: string; projectId: string; uso?: { n: number; caps: Node[] }; iguales: Fuente[]; lectura?: boolean;
  onCambiar: (patch: Partial<Fuente>) => void; onBorrar: () => void; onVer: (id: string) => void; onCapitulo: (id: string) => void; onAviso: (m: string) => void;
}
export function FormFuente({ fuente: f, estilo, lang, projectId, uso, iguales, lectura, onCambiar, onBorrar, onVer, onCapitulo, onAviso }: Props) {
  const [etiquetas, setEtiquetas] = useState((f.etiquetas ?? []).join(", ")); // what the user types, with its commas
  // «The university» of a thesis and «the publisher» of a book are the same field.
  const nombre = (k: CampoTexto) => t(k === "contenedor" ? (`fu.contenedor.${f.tipo}` as "fu.contenedor.otro") : k === "editorial" && f.tipo === "tesis" ? "fu.universidad" : k === "doi" ? "fu.doi.campo" : (`fu.${k}` as "fu.editorial"));
  const campos = TODOS.filter((k) => CAMPOS[f.tipo].includes(k) || f[k]);
  const autor = (i: number, patch: Partial<Autor>) => onCambiar({ autores: f.autores.map((a, j) => (j === i ? { ...a, ...patch } : a)) });
  const pdf = (hacer: () => Promise<unknown>) => void hacer().catch((e) => { anotar("adjunto", e); onAviso(t("pdf.fallo", { e: String(e?.message ?? e) })); });
  return (
    <div className="ficha">
      <p className="referencia" aria-label={t("fu.asi")}><Referencia html={referencias([f], estilo, lang)[0] ?? ""} /><br /><small className="muted">{ESTILOS[estilo].nombre} · {t("fu.repasa")}</small></p>
      {iguales.length > 0 && <p className="warn">{t("fu.iguales")} {iguales.map((x) => <button key={x.id} type="button" className="linklike" onClick={() => onVer(x.id)}>{resumenDe(x) || x.titulo || t("fu.sinTitulo")}</button>)}</p>}
      <fieldset disabled={lectura}>
        <div className="cortos">
          <label className="campo">{t("fu.tipo")}<select value={f.tipo} onChange={(e) => onCambiar({ tipo: e.target.value as TipoFuente })}>{TIPOS.map((k) => <option key={k} value={k}>{t(`fu.t.${k}`)}</option>)}</select></label>
          <label className="campo entero">{t("fu.titulo")}<input data-titulo value={f.titulo} onChange={(e) => onCambiar({ titulo: e.target.value })} /></label>
        </div>
        <fieldset className="autores"><legend>{t("fu.autores")}</legend>
          {f.autores.map((a, i) => (
            <div key={i} className="row">
              <input value={a.apellido} aria-label={t("fu.apellido")} placeholder={t("fu.apellido")} onChange={(e) => autor(i, { apellido: e.target.value })} />
              <input value={a.nombre ?? ""} aria-label={t("fu.nombre")} placeholder={t("fu.nombre")} onChange={(e) => autor(i, { nombre: e.target.value })} />
              <select value={a.rol ?? "autor"} aria-label={t("fu.rol")} onChange={(e) => autor(i, { rol: e.target.value as Rol })}>{ROLES.map((r) => <option key={r} value={r}>{t(`fu.r.${r}`)}</option>)}</select>
              <button type="button" className="icon" aria-label={`${t("his.borrar")}: ${a.apellido}`} title={t("his.borrar")} onClick={() => onCambiar({ autores: f.autores.filter((_, j) => j !== i) })}><Icon name="close" /></button>
            </div>
          ))}
          <button type="button" onClick={() => onCambiar({ autores: [...f.autores, { apellido: "" }] })}><Icon name="add" />{t("fu.masAutor")}</button>
          <small className="muted">{t("fu.institucion")}</small>
        </fieldset>
        <div className="cortos">
          {campos.map((k) => <label key={k} className={ANCHOS.includes(k) ? "campo entero" : "campo"}>{nombre(k)}<input value={f[k] ?? ""} placeholder={FECHAS.includes(k) ? t("fu.fecha.ph") : k === "idioma" ? "es, en, fr…" : undefined} onChange={(e) => onCambiar({ [k]: e.target.value })} /></label>)}
          <label className="campo">{t("card.etiquetas")}<input placeholder={t("card.etiquetas.ph")} value={etiquetas} onChange={(e) => { const l = leerEtiquetas(e.target.value); setEtiquetas(e.target.value); onCambiar({ etiquetas: l.length ? l : undefined }); }} /></label>
        </div>
      </fieldset>
      <div className="row">
        {f.adjunto && <button type="button" onClick={() => pdf(() => abrirAdjunto(projectId, f.adjunto!, undefined, onAviso))}><Icon name="file" />{t("pdf.abrir", { n: nombreAdjunto(f.adjunto) })}</button>}
        {!lectura && <button type="button" onClick={() => pdf(async () => { const adjunto = await adjuntar(projectId, f.adjunto); if (adjunto) onCambiar({ adjunto }); })}>{t(f.adjunto ? "pdf.otro" : "pdf.adjuntar")}</button>}
        {f.adjunto && !lectura && <button type="button" onClick={() => pdf(async () => { if (!(await confirmAsk(t("pdf.quitarAsk", { t: f.titulo || t("fu.sinTitulo") }), t("pdf.quitar")))) return; await quitarAdjunto(projectId, f.adjunto!); onCambiar({ adjunto: undefined }); })}>{t("pdf.quitar")}</button>}
      </div>
      {!!uso?.n && <p className="muted">{t("fu.usos", { n: uso.n })} {uso.caps.map((c) => <button key={c.id} type="button" className="linklike" onClick={() => onCapitulo(c.id)}>{c.title}</button>)}</p>}
      {!lectura && <div className="row"><button type="button" className="danger" onClick={async () => { if (await confirmAsk(t(uso?.n ? "fu.borrarUsada" : "fu.borrarAsk", { t: f.titulo || t("fu.sinTitulo"), n: uso?.n ?? 0 }), t("his.borrar"))) onBorrar(); }}>{t("fu.borrar")}</button></div>}
    </div>
  );
}
