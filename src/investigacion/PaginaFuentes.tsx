// The page «Fuentes» (block 10): the sources of the project, its research notes and the control of the citations. The data are in `fuentes.ts`.
import { useMemo, useState } from "react";
import { elegir } from "../comun/guardar";
import { anotar } from "../diagnostico";
import { ask } from "../dialog";
import { saveBlob } from "../fileio";
import { getLang, t } from "../i18n";
import { textoDe } from "../importar";
import type { Node, Project } from "../tree";
import { Icon } from "../ui/Icon";
import { Menu } from "../ui/Menu";
import { Empty } from "../ui/States";
import { Tabs } from "../ui/Tabs";
import { quitarAdjunto } from "./adjuntos";
import { LUGARES, leerAjustes } from "./citas";
import { controlCitas, type Hallazgo } from "./control";
import { IDS_ESTILO, nombreEstilo } from "./estilos";
import { FormFuente } from "./FormFuente";
import { ORDENES, TIPOS, cambiar, doiDe, etiquetasDe, filtrar, leerFuentes, leerNotas, nuevaFuente, ponerFuentes, repetidas, resumenDe, usosDe, yaEsta, type Fuente, type Orden, type TipoFuente } from "./fuentes";
import { FORMATOS, buscarDoi, escribirArchivo, leerArchivo, type FormatoFuentes } from "./intercambio";
import { getSettings } from "../settings";
import { PanelNotas } from "./PanelNotas";
import type { VistaInv } from "./useInvestigacion";

const NOMBRES: Record<FormatoFuentes, string> = { bib: "BibTeX (.bib)", ris: "RIS (.ris)", json: "CSL-JSON (.json)" };

interface Props {
  project: Project; lang: string; capitulo?: Node; lectura?: boolean; vista: VistaInv; onVista: (v: VistaInv) => void; abierta: string | null; onAbierta: (id: string | null) => void;
  setProject: (f: (p: Project) => Project) => void; onInsertar: (nota: string) => void; onAbrir: (id: string, lugar?: Hallazgo["lugar"]) => void; onAviso: (m: string) => void;
}
export function PaginaFuentes({ project, lang, capitulo, lectura, vista, onVista, abierta, onAbierta, setProject, onInsertar, onAbrir, onAviso }: Props) {
  const fuentes = leerFuentes(project.ext), { estilo, lugar } = leerAjustes(project.ext);
  const ajustar = (x: Record<string, string>) => setProject((p) => ({ ...p, ext: { ...p.ext, citas: { ...leerAjustes(p.ext), ...x } } }));
  return (
    <div className="panel fuentes">
      <div className="row ajustes">
        <label className="fld">{t("fu.estilo")}<select disabled={lectura} value={estilo} onChange={(e) => ajustar({ estilo: e.target.value })}>{IDS_ESTILO.map((k) => <option key={k} value={k}>{nombreEstilo(k, getLang() === "en")}</option>)}</select></label>
        <label className="fld">{t("fu.lugarLista")}<select disabled={lectura} value={lugar} onChange={(e) => ajustar({ lugar: e.target.value })}>{LUGARES.map((k) => <option key={k} value={k}>{t(`fu.l.${k}`)}</option>)}</select></label>
      </div>
      <Tabs className="seg" label={t("ed.vista")} value={vista} onChange={(v) => onVista(v as VistaInv)} items={[{ id: "fuentes", label: `${t("tab.fuentes")} (${fuentes.length})` }, { id: "notas", label: `${t("fu.notas")} (${leerNotas(project.ext).length})` }, { id: "control", label: t("fu.control") }]} />
      {vista === "notas" ? <PanelNotas project={project} capitulo={capitulo} lectura={lectura} setProject={setProject} onInsertar={onInsertar} onAviso={onAviso} />
        : vista === "control" ? <Control project={project} lang={lang} onAbrir={onAbrir} onFuente={(id) => { onVista("fuentes"); onAbierta(id); }} />
        : <Lista {...{ project, fuentes, estilo, lang, lectura, abierta, onAbierta, setProject, onAbrir, onAviso }} />}
    </div>
  );
}

type PropsLista = Pick<Props, "project" | "lang" | "lectura" | "abierta" | "onAbierta" | "setProject" | "onAbrir" | "onAviso"> & { fuentes: Fuente[]; estilo: ReturnType<typeof leerAjustes>["estilo"] };
function Lista({ project, fuentes, estilo, lang, lectura, abierta, onAbierta, setProject, onAbrir, onAviso }: PropsLista) {
  const [q, setQ] = useState(""), [tipo, setTipo] = useState<TipoFuente | "">(""), [etiqueta, setEtiqueta] = useState(""), [orden, setOrden] = useState<Orden>("autor"), [buscando, setBuscando] = useState(false);
  const usos = useMemo(() => usosDe(project.book), [project.book]), dobles = useMemo(() => repetidas(fuentes), [fuentes]), etiquetas = etiquetasDe(fuentes);
  // The order stays while the user writes the author of the open source: it does not jump to another place.
  const lista = useMemo(() => filtrar(fuentes, { q, tipo, etiqueta, orden }, lang), [fuentes.length, q, tipo, etiqueta, orden, lang, abierta]).flatMap((x) => fuentes.find((f) => f.id === x.id) ?? []); // eslint-disable-line react-hooks/exhaustive-deps
  const visibles = abierta && !lista.some((f) => f.id === abierta) ? [...fuentes.filter((f) => f.id === abierta), ...lista] : lista; // the open one is always there
  const poner = (f: (fs: Fuente[]) => Fuente[]) => setProject((p) => ({ ...p, ext: ponerFuentes(p.ext, f) }));
  const anadir = (f: Fuente) => { poner((fs) => [...fs, f]); onAbierta(f.id); };

  async function importar() {
    const file = await elegir(".bib,.ris,.json,.txt,.enw");
    if (!file) return;
    try {
      const nuevas: Fuente[] = [], leidas = leerArchivo(textoDe(new Uint8Array(await file.arrayBuffer())).texto);
      for (const f of leidas) if (!yaEsta([...fuentes, ...nuevas], f)) nuevas.push(f);
      if (nuevas.length) poner((fs) => [...fs, ...nuevas]);
      onAviso(leidas.length ? t("fu.importadas", { n: nuevas.length, y: leidas.length - nuevas.length }) : t("fu.ninguna", { n: file.name }));
    } catch (e) { anotar("fuentes.importar", e); onAviso(t("fu.malo", { n: file.name })); }
  }
  async function exportar(f: FormatoFuentes) {
    try { const n = await saveBlob(`${project.book.title} - ${t("tab.fuentes")}.${f}`, new Blob([escribirArchivo(lista, f)], { type: "text/plain;charset=utf-8" })); if (n) onAviso(t("st.exported", { n })); }
    catch (e) { anotar("fuentes.exportar", e); onAviso(t("w.export")); }
  }
  async function porDoi() {
    if (!getSettings().doi) return onAviso(t("fu.doi.apagado"));
    const x = await ask(t("fu.doi.ask"));
    if (!x?.trim()) return;
    const doi = doiDe(x), previa = fuentes.find((f) => doiDe(f.doi).toLowerCase() === doi.toLowerCase());
    if (!doi) return onAviso(t("fu.doi.mal"));
    if (previa) { onAbierta(previa.id); return onAviso(t("fu.doi.esta")); }
    setBuscando(true);
    try { const f = await buscarDoi(doi); if (f) anadir(f); else onAviso(t("fu.doi.no")); }
    catch (e) { anotar("fuentes.doi", e); onAviso(t("fu.doi.fallo")); }
    finally { setBuscando(false); }
  }
  return (
    <>
      <div className="row filtros">
        <input type="search" value={q} aria-label={t("fu.buscar")} placeholder={t("fu.buscar")} onChange={(e) => setQ(e.target.value)} />
        <select aria-label={t("fu.tipos")} value={tipo} onChange={(e) => setTipo(e.target.value as TipoFuente | "")}><option value="">{t("fu.tipos")}</option>{TIPOS.map((k) => <option key={k} value={k}>{t(`fu.t.${k}`)}</option>)}</select>
        {etiquetas.length > 0 && <select aria-label={t("fu.etiquetas")} value={etiqueta} onChange={(e) => setEtiqueta(e.target.value)}><option value="">{t("fu.etiquetas")}</option>{etiquetas.map((x) => <option key={x}>{x}</option>)}</select>}
        <label className="fld">{t("fu.orden")}<select value={orden} onChange={(e) => setOrden(e.target.value as Orden)}>{ORDENES.map((k) => <option key={k} value={k}>{t(`fu.o.${k}`)}</option>)}</select></label>
      </div>
      <div className="row acciones">
        {!lectura && <><button className="on" onClick={() => anadir(nuevaFuente(tipo || "libro"))}><Icon name="add" />{t("fu.nueva")}</button>
          <button onClick={() => void porDoi()} disabled={buscando}>{t(buscando ? "fu.doi.buscando" : "fu.doi")}</button>
          <button onClick={() => void importar()}>{t("fu.importar")}</button></>}
        {lista.length > 0 && <Menu label={t("fu.exportar", { n: lista.length })}>{FORMATOS.map((k) => <button key={k} type="button" onClick={() => void exportar(k)}>{NOMBRES[k]}</button>)}</Menu>}
      </div>
      {!visibles.length && <Empty icon="book" text={t(fuentes.length ? "fu.nada" : "fu.vacio")} />}
      <ul className="lista-filas">{visibles.map((f) => {
        const uso = usos.get(f.id), otras = dobles.get(f.id) ?? [];
        return (
          <li key={f.id}>
            <button type="button" className="fila-abre" aria-expanded={f.id === abierta} onClick={() => onAbierta(f.id === abierta ? null : f.id)}>
              <span><strong>{f.titulo || t("fu.sinTitulo")}</strong><small className="muted">{[resumenDe(f), t(`fu.t.${f.tipo}`), f.adjunto && "PDF"].filter(Boolean).join(" · ")}</small></span>
              {otras.length > 0 && <span className="chip warnchip">{t("fu.doble")}</span>}
              <small className="muted">{uso ? t("fu.citas", { n: uso.n }) : t("fu.sinCitar")}</small>
            </button>
            {f.id === abierta && <FormFuente key={f.id} fuente={f} estilo={estilo} lang={lang} projectId={project.file!.projectId} uso={uso} iguales={fuentes.filter((x) => otras.includes(x.id))} lectura={lectura}
              onCambiar={(x) => poner((fs) => fs.map((y) => (y.id === f.id ? cambiar(y, x) : y)))}
              onBorrar={() => { poner((fs) => fs.filter((y) => y.id !== f.id)); onAbierta(null); if (f.adjunto) void quitarAdjunto(project.file!.projectId, f.adjunto).catch((e) => anotar("adjunto.quitar", e)); }}
              onVer={onAbierta} onCapitulo={(id) => onAbrir(id)} onAviso={onAviso} />}
          </li>
        );
      })}</ul>
    </>
  );
}

// The four lists of INV-06. A line of the text goes to its place, and a source opens its form.
function Control({ project, lang, onAbrir, onFuente }: { project: Project; lang: string; onAbrir: Props["onAbrir"]; onFuente: (id: string) => void }) {
  const c = useMemo(() => controlCitas(project.book, project.ext, lang), [project.book, project.ext?.fuentes, lang]); // eslint-disable-line react-hooks/exhaustive-deps
  const nada = !Object.values(c).some((x) => x.length);
  const seccion = (k: "borradas" | "sinFuente" | "sinPagina", xs: Hallazgo[]) => xs.length > 0 && (
    <section aria-label={t(`co.${k}`)}><h2>{t(`co.${k}`)} <span className="muted">{xs.length}</span></h2><p className="muted">{t(`co.${k}.d`)}</p>
      <ul className="lista-filas">{xs.map((h, i) => <li key={i}><button type="button" className="fila-abre" onClick={() => onAbrir(h.cap.id, h.lugar)}><span><span>{h.texto || "[?]"}</span><small className="muted">{h.cap.title}</small></span></button></li>)}</ul></section>
  );
  return (
    <>
      <p className="muted">{t("co.ayuda")}</p>
      {nada && <Empty icon="check" text={t("co.bien")} />}
      {seccion("borradas", c.borradas)}
      {seccion("sinFuente", c.sinFuente)}
      {seccion("sinPagina", c.sinPagina)}
      {c.sinCitar.length > 0 && <section aria-label={t("co.sinCitar")}><h2>{t("co.sinCitar")} <span className="muted">{c.sinCitar.length}</span></h2><p className="muted">{t("co.sinCitar.d")}</p>
        <ul className="lista-filas">{c.sinCitar.map((f) => <li key={f.id}><button type="button" className="fila-abre" onClick={() => onFuente(f.id)}><span><span>{f.titulo || t("fu.sinTitulo")}</span><small className="muted">{resumenDe(f)}</small></span></button></li>)}</ul></section>}
    </>
  );
}
