// The style sheet of a work (LEN-05): terms, spellings, capitals, quotes, dashes and numbers. A file takes it to another project.
import { useState, type ReactNode } from "react";
import { elegir, guardar } from "./comun/guardar";
import { TIPOS_TERMINO, anadirTermino, copiarHoja, definirTermino, leerTerminos, ponerHoja, quitarTermino, type TipoTermino } from "./estilo";
import { t } from "./i18n";
import { LIMITES, anadirGrafia, leerEditorial } from "./pasadas";
import { DIALOGOS, PARES, estiloDe } from "./tipografia";
import type { Project } from "./tree";
import { Icon } from "./ui/Icon";
import type { Datos } from "./useProyecto";

const Quitar = ({ que, onClick }: { que: string; onClick: () => void }) => <button className="icon" aria-label={`${t("his.borrar")}: ${que}`} title={t("his.borrar")} onClick={onClick}><Icon name="close" /></button>;
const Parte = ({ titulo, ayuda, children }: { titulo: string; ayuda?: string; children: ReactNode }) => <section aria-label={titulo}><h2>{titulo}</h2>{ayuda && <p className="muted">{ayuda}</p>}{children}</section>;

export function HojaEstilo({ project, setProject, lang, onAviso }: { project: Project; setProject: Datos["setProject"]; lang: string; onAviso: (m: string) => void }) {
  const [tipo, setTipo] = useState<TipoTermino>("inventado"), [termino, setTermino] = useState(""), [de, setDe] = useState(""), [a, setA] = useState("");
  const terminos = leerTerminos(project.ext), { grafias, numeros } = leerEditorial(project.ext), tipografia: Record<string, string | undefined> = project.ext?.tipografia ?? {};
  const ext = (f: (e: Record<string, any>) => Record<string, any>) => setProject((p) => ({ ...p, ext: { ...p.ext, ...f(p.ext ?? {}) } }));
  async function importar() {
    const f = await elegir(".json,application/json");
    if (!f) return;
    const r = ponerHoja(project.ext, await f.text());
    if (!r) return onAviso(t("est.malo"));
    ext((e) => ponerHoja(e, r.texto)!.ext);
    onAviso(t("est.importada", { t: r.terminos, g: r.grafias }));
  }
  return (
    <div className="hoja-estilo">
      <p className="muted">{t("est.hoja.ayuda")}</p>
      <div className="row">
        <button onClick={() => void guardar(`${project.book.title} - ${t("est.archivo")}.json`, copiarHoja(project.ext), "application/json")}>{t("est.exportar")}</button>
        <button onClick={() => void importar()}>{t("est.importar")}</button>
      </div>
      <Parte titulo={t("est.terminos")} ayuda={t("est.terminos.ayuda")}>
        {!terminos.length && <p className="muted">{t("est.sinTerminos")}</p>}
        <ul>{terminos.map((x) => <li key={x.id}><b>{x.texto}</b> <span className="muted">{t(`est.${x.tipo}`)}</span>
          <input className="definicion" value={x.nota ?? ""} placeholder={t("est.definicion")} aria-label={`${t("est.definicion")}: ${x.texto}`} onChange={(e) => { const v = e.target.value; ext((y) => ({ estilo: definirTermino(leerTerminos(y), x.id, v) })); }} /><Quitar que={x.texto} onClick={() => ext((e) => ({ estilo: quitarTermino(leerTerminos(e), x.id) }))} /></li>)}</ul>
        <form className="nuevo" onSubmit={(e) => { e.preventDefault(); ext((x) => ({ estilo: anadirTermino(leerTerminos(x), termino, tipo) })); setTermino(""); }}>
          <select value={tipo} aria-label={t("est.tipo")} onChange={(e) => setTipo(e.target.value as TipoTermino)}>{TIPOS_TERMINO.map((k) => <option key={k} value={k}>{t(`est.${k}`)}</option>)}</select>
          <input value={termino} placeholder={t("est.nuevo")} aria-label={t("est.nuevo")} onChange={(e) => setTermino(e.target.value)} /><button disabled={!termino.trim()}>{t("ed.anadir")}</button>
        </form>
      </Parte>
      <Parte titulo={t("est.grafias")} ayuda={t("est.grafias.ayuda")}>
        {!grafias.length && <p className="muted">{t("est.sinGrafias")}</p>}
        <ul>{grafias.map((g) => <li key={g.id}><span>{g.de} → <b>{g.a}</b></span><Quitar que={g.de} onClick={() => ext((e) => ({ editorial: { ...leerEditorial(e), grafias: leerEditorial(e).grafias.filter((x) => x.id !== g.id) } }))} /></li>)}</ul>
        <form className="nuevo" onSubmit={(e) => { e.preventDefault(); ext((x) => ({ editorial: anadirGrafia(leerEditorial(x), de, a) })); setDe(""); setA(""); }}>
          <input aria-label={t("ed.de")} placeholder={t("ed.de")} value={de} onChange={(e) => setDe(e.target.value)} /><input aria-label={t("ed.a")} placeholder={t("ed.a")} value={a} onChange={(e) => setA(e.target.value)} />
          <button disabled={!de.trim() || !a.trim()}>{t("ed.anadir")}</button>
        </form>
      </Parte>
      <Parte titulo={t("tip.titulo")} ayuda={t("tip.ayuda")}>
        <div className="fila">{([["comillas", PARES], ["internas", PARES], ["dialogo", DIALOGOS]] as const).map(([campo, valores]) => {
          const ver = (v: string) => (v ? (campo === "dialogo" ? v : [...v].join(" ")) : t("tip.sinSigno"));
          return <label key={campo} className="campo">{t(`tip.${campo}`)}
            <select value={tipografia[campo] ?? "auto"} onChange={(e) => { const v = e.target.value; ext((x) => ({ tipografia: { ...x.tipografia, [campo]: v === "auto" ? undefined : v } })); }}>
              <option value="auto">{t("tip.idioma", { v: ver(estiloDe(lang)[campo]) })}</option>{valores.map((v) => <option key={v} value={v}>{ver(v)}</option>)}
            </select></label>;
        })}</div>
      </Parte>
      <Parte titulo={t("est.numeros")} ayuda={t("est.numeros.ayuda")}>
        <label className="campo">{t("est.numeros.op")}<select value={numeros} onChange={(e) => { const n = Number(e.target.value); ext((x) => ({ editorial: { ...leerEditorial(x), numeros: n } })); }}>{LIMITES.map((n) => <option key={n} value={n}>{n || t("est.numeros.no")}</option>)}</select></label>
      </Parte>
    </div>
  );
}
