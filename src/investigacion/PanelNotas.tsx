// The research notes (INV-04): what the writer takes from a source, or an idea, with the chapters that need it. A button puts one in the text.
import { useMemo, useState } from "react";
import { anotar } from "../diagnostico";
import { confirmAsk } from "../dialog";
import { leerEtiquetas } from "../fichas";
import { t } from "../i18n";
import { conTexto, scenes, type Node, type Project } from "../tree";
import { Icon } from "../ui/Icon";
import { Empty } from "../ui/States";
import { abrirAdjunto } from "./adjuntos";
import { TIPOS_NOTA, cambiar, etiquetasDe, leerFuentes, leerNotas, ponerNotas, resumenDe, type Fuente, type NotaInv, type TipoNota } from "./fuentes";

const corto = (s: string) => (s.length > 140 ? s.slice(0, 140).trimEnd() + "…" : s);
export const deQuien = (n: NotaInv, fuentes: Fuente[]) => { const f = fuentes.find((x) => x.id === n.fuenteId); return f ? [resumenDe(f) || f.titulo, n.pagina && t("ni.p", { p: n.pagina })].filter(Boolean).join(", ") : ""; };

interface Props { project: Project; capitulo?: Node; lectura?: boolean; setProject: (f: (p: Project) => Project) => void; onInsertar: (id: string) => void; onAviso: (m: string) => void }
export function PanelNotas({ project, capitulo, lectura, setProject, onInsertar, onAviso }: Props) {
  const fuentes = leerFuentes(project.ext), notas = leerNotas(project.ext), abierto = capitulo && conTexto(capitulo.kind) ? capitulo : undefined;
  const [abierta, setAbierta] = useState<string | null>(null), [q, setQ] = useState(""), [tipo, setTipo] = useState(""), [fuente, setFuente] = useState(""), [cap, setCap] = useState(""), [etiqueta, setEtiqueta] = useState("");
  const caps = useMemo(() => scenes(project.book).map((s) => s.scene), [project.book]), etiquetas = etiquetasDe(notas);
  const lista = notas.filter((n) => (!tipo || n.tipo === tipo) && (!fuente || n.fuenteId === fuente) && (!cap || n.capitulos.includes(cap)) && (!etiqueta || n.etiquetas?.includes(etiqueta)) && `${n.texto} ${n.comentario ?? ""}`.toLowerCase().includes(q.trim().toLowerCase()));
  const poner = (f: (ns: NotaInv[]) => NotaInv[]) => setProject((p) => ({ ...p, ext: ponerNotas(p.ext, f) }));
  const nueva = () => { const n: NotaInv = { id: crypto.randomUUID(), tipo: "cita", texto: "", capitulos: cap ? [cap] : [], ...(fuente ? { fuenteId: fuente } : {}) }; poner((ns) => [n, ...ns]); setAbierta(n.id); };
  const filtro = (nombre: string, valor: string, al: (v: string) => void, ops: [string, string][]) => <select aria-label={nombre} value={valor} onChange={(e) => al(e.target.value)}><option value="">{nombre}</option>{ops.map(([k, x]) => <option key={k} value={k}>{x}</option>)}</select>;
  return (
    <>
      <div className="row filtros">
        <input type="search" value={q} aria-label={t("ni.buscar")} placeholder={t("ni.buscar")} onChange={(e) => setQ(e.target.value)} />
        {filtro(t("ni.tipos"), tipo, setTipo, TIPOS_NOTA.map((k) => [k, t(`ni.t.${k}`)]))}
        {filtro(t("ni.fuentes"), fuente, setFuente, fuentes.map((f) => [f.id, resumenDe(f) || f.titulo]))}
        {filtro(t("ni.capitulos"), cap, setCap, caps.map((c) => [c.id, c.title]))}
        {etiquetas.length > 0 && filtro(t("fu.etiquetas"), etiqueta, setEtiqueta, etiquetas.map((x) => [x, x]))}
        {!lectura && <button className="on" onClick={nueva}><Icon name="add" />{t("ni.nueva")}</button>}
      </div>
      {!lista.length && <Empty icon="quote" text={t(notas.length ? "fu.nada" : "ni.vacio")} />}
      <ul className="lista-filas">{lista.map((n) => (
        <li key={n.id}>
          <button type="button" className="fila-abre" aria-expanded={n.id === abierta} onClick={() => setAbierta(n.id === abierta ? null : n.id)}>
            <span><strong>{corto(n.texto) || t("ni.sinTexto")}</strong><small className="muted">{[t(`ni.t.${n.tipo}`), deQuien(n, fuentes), n.capitulos.length ? t("ni.enCaps", { n: n.capitulos.length }) : ""].filter(Boolean).join(" · ")}</small></span>
          </button>
          {n.id === abierta && <FormNota key={n.id} nota={n} fuentes={fuentes} caps={caps} abierto={abierto} lectura={lectura} onInsertar={() => onInsertar(n.id)}
            onCambiar={(x) => poner((ns) => ns.map((y) => (y.id === n.id ? cambiar(y, x) : y)))}
            onBorrar={async () => { if (!n.texto.trim() || (await confirmAsk(t("ni.borrar", { n: corto(n.texto) }), t("his.borrar")))) poner((ns) => ns.filter((y) => y.id !== n.id)); }}
            onPdf={(f) => void abrirAdjunto(project.file!.projectId, f.adjunto!, n.pagina, onAviso).catch((e) => { anotar("adjunto", e); onAviso(t("pdf.fallo", { e: String(e?.message ?? e) })); })} />}
        </li>
      ))}</ul>
    </>
  );
}

interface PropsNota { nota: NotaInv; fuentes: Fuente[]; caps: Node[]; abierto?: Node; lectura?: boolean; onCambiar: (x: Partial<NotaInv>) => void; onBorrar: () => void; onInsertar: () => void; onPdf: (f: Fuente) => void }
function FormNota({ nota: n, fuentes, caps, abierto, lectura, onCambiar, onBorrar, onInsertar, onPdf }: PropsNota) {
  const [etiquetas, setEtiquetas] = useState((n.etiquetas ?? []).join(", ")), f = fuentes.find((x) => x.id === n.fuenteId);
  return (
    <div className="ficha">
      <fieldset disabled={lectura}>
        <label className="campo">{t("ni.texto")}<textarea rows={4} autoFocus={!n.texto} value={n.texto} onChange={(e) => onCambiar({ texto: e.target.value })} /></label>
        <div className="cortos">
          <label className="campo">{t("ni.tipo")}<select value={n.tipo} onChange={(e) => onCambiar({ tipo: e.target.value as TipoNota })}>{TIPOS_NOTA.map((k) => <option key={k} value={k}>{t(`ni.t.${k}`)}</option>)}</select></label>
          <label className="campo">{t("ni.fuente")}<select value={n.fuenteId ?? ""} onChange={(e) => onCambiar({ fuenteId: e.target.value })}>
            <option value="">—</option>{fuentes.map((x) => <option key={x.id} value={x.id}>{[resumenDe(x), x.titulo].filter(Boolean).join(" — ")}</option>)}{n.fuenteId && !f && <option value={n.fuenteId}>{t("ci.falta")}</option>}
          </select></label>
          <label className="campo">{t("ci.paginas")}<input value={n.pagina ?? ""} placeholder={t("ci.paginas.ph")} onChange={(e) => onCambiar({ pagina: e.target.value })} /></label>
          <label className="campo">{t("card.etiquetas")}<input placeholder={t("card.etiquetas.ph")} value={etiquetas} onChange={(e) => { const l = leerEtiquetas(e.target.value); setEtiquetas(e.target.value); onCambiar({ etiquetas: l.length ? l : undefined }); }} /></label>
        </div>
        <label className="campo">{t("ni.comentario")}<textarea rows={2} value={n.comentario ?? ""} onChange={(e) => onCambiar({ comentario: e.target.value })} /></label>
        <details className="casillas"><summary>{t("ni.paraCaps", { n: n.capitulos.length })}</summary><div>
          {caps.map((c) => <label key={c.id} className="chk"><input type="checkbox" checked={n.capitulos.includes(c.id)} onChange={(e) => onCambiar({ capitulos: e.target.checked ? [...n.capitulos, c.id] : n.capitulos.filter((x) => x !== c.id) })} />{c.title}</label>)}
        </div></details>
      </fieldset>
      <div className="row">
        {!lectura && <button type="button" className="on" disabled={!abierto || !n.texto.trim()} title={abierto ? undefined : t("ni.sinCapitulo")} onClick={onInsertar}>{abierto ? t("ni.insertarEn", { t: abierto.title }) : t("ni.insertar")}</button>}
        {f?.adjunto && <button type="button" onClick={() => onPdf(f)}><Icon name="file" />{n.pagina ? t("pdf.enPagina", { p: n.pagina }) : t("pdf.ver")}</button>}
        {!lectura && <button type="button" className="danger" onClick={onBorrar}>{t("his.borrar")}</button>}
      </div>
    </div>
  );
}
