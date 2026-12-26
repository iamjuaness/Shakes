// The sections of the page «Cambios» about the text: what is pending, chapter by chapter, to accept or reject (REV-01, REV-02), and the
// history of the decisions (REV-03).
import { useMemo, useState } from "react";
import { pendientesDe, type Alcance, type Pendiente } from "./cambios";
import { guardar } from "./comun/guardar";
import { TOPE, csv, filtrar, leerHistorial, type Decision, type Filtro } from "./decisiones";
import { getLang, t } from "./i18n";
import { formatos, queEs, quien } from "./marcas";
import type { Grupo } from "./registro";
import type { Project } from "./tree";
import { Icon } from "./ui/Icon";

const MAX = 150; // changes on the screen for each chapter: the next ones come when these are resolved

// The text of a change, with some words before and after it. The versions and the history show it in the same way.
export const TextoCambio = ({ g }: { g: Pick<Grupo, "antes" | "despues" | "formato" | "movido"> & Partial<Pick<Grupo, "previo" | "siguiente">> }) => {
  const que = queEs(g), junto = g.formato || g.movido;
  return (
    <>
      <p>{g.previo !== undefined && "…"}{g.previo}{junto ? <mark>{g.despues}</mark> : <>{g.antes && <del>{g.antes}</del>}{g.antes && g.despues ? " " : ""}{g.despues && <ins>{g.despues}</ins>}</>}{g.siguiente}{g.siguiente !== undefined && "…"}</p>
      {que && <p className="muted">{que}</p>}
    </>
  );
};
const nombreAutor = (a: string) => a || t("rev.sinAutor");
const Autores = ({ lista, valor, onChange }: { lista: string[]; valor: string | null; onChange: (a: string | null) => void }) => (lista.length < 2 && valor === null ? null : (
  <label>{t("rev.autor")} <select value={valor === null ? "*" : "=" + valor} onChange={(e) => onChange(e.target.value === "*" ? null : e.target.value.slice(1))}>
    <option value="*">{t("rev.todos")}</option>{lista.map((a) => <option key={a} value={"=" + a}>{nombreAutor(a)}</option>)}
  </select></label>
));

export function CambiosRegistrados({ project, setProject, decidir, onOpen }: { project: Project; setProject: (f: (p: Project) => Project) => void; decidir: (acepta: boolean, a: Alcance) => void; onOpen: (id: string) => void }) {
  const activo = !!project.ext?.registrar, [elegido, setAutor] = useState<string | null>(null);
  const todos = useMemo(() => pendientesDe(project), [project.book, project.ext?.revisiones]); // eslint-disable-line react-hooks/exhaustive-deps
  const autores = [...new Set(todos.flatMap((x) => x.lista.map((g) => g.autor)))].sort(), autor = elegido !== null && autores.includes(elegido) ? elegido : null; // the last one of an author is resolved: all of them again
  const caps: Pendiente[] = autor === null ? todos : todos.map((x) => ({ ...x, lista: x.lista.filter((g) => g.autor === autor) })).filter((x) => x.lista.length);
  const total = caps.reduce((n, x) => n + x.lista.length, 0), libro = { caps: caps.map((c) => c.scene.id), autor };
  return (
    <section aria-label={t("reg.titulo")}>
      <h2>{t("reg.titulo")}</h2>
      <p className="muted">{t("reg.ayuda")}</p>
      <div className="row">
        <button aria-pressed={activo} className={activo ? "on" : ""} onClick={() => setProject((p) => ({ ...p, ext: { ...p.ext, registrar: !p.ext?.registrar } }))}>{t(activo ? "reg.parar" : "reg.registrar")}</button>
        <Autores lista={autores} valor={autor} onChange={setAutor} />
        {total > 0 && <>
          <span className="muted">{t("reg.n", { n: total })}</span>
          <span className="spacer" />
          <button onClick={() => decidir(true, libro)}>{autor === null ? t("reg.libroSi") : t("reg.autorSi", { a: nombreAutor(autor) })}</button>
          <button onClick={() => decidir(false, libro)}>{autor === null ? t("reg.libroNo") : t("reg.autorNo", { a: nombreAutor(autor) })}</button>
        </>}
      </div>
      {!caps.length && <p className="muted">{t("reg.vacio")}</p>}
      {caps.map(({ scene, nombre, lista }, k) => (
        <details key={scene.id} open={k === 0}>
          <summary>{nombre} · {lista.length}</summary>
          <div className="row">
            <button onClick={() => decidir(true, { caps: [scene.id], autor })}>{t("rev.todoSi")}</button>
            <button onClick={() => decidir(false, { caps: [scene.id], autor })}>{t("rev.todoNo")}</button>
            <button onClick={() => onOpen(scene.id)}>{t("rev.abrir")}</button>
          </div>
          {lista.slice(0, MAX).map((g) => (
            <div key={g.ids.join()} className="cambio">
              {quien(g) && <p className="muted">{quien(g)}</p>}
              <TextoCambio g={g} />
              <div className="row">
                <button onClick={() => decidir(true, { caps: [scene.id], ids: g.ids })}>{t("rev.aceptar")}</button>
                <button onClick={() => decidir(false, { caps: [scene.id], ids: g.ids })}>✕ {t("rev.rechazar")}</button>
              </div>
            </div>
          ))}
          {lista.length > MAX && <p className="muted">{t("rev.mas", { n: lista.length - MAX })}</p>}
        </details>
      ))}
    </section>
  );
}

const VISTAS = 100; // decisions on the screen at a time
export function Historial({ project, onOpen, onAviso }: { project: Project; onOpen: (id: string) => void; onAviso: (m: string) => void }) {
  const todas = leerHistorial(project.ext), [filtro, setFiltro] = useState<Filtro>({ texto: "", resultado: "", autor: null }), [n, setN] = useState(VISTAS);
  if (!todas.length) return null;
  const cambiar = (x: Partial<Filtro>) => { setFiltro((f) => ({ ...f, ...x })); setN(VISTAS); };
  const lista = filtrar(todas, filtro), autores = [...new Set(todas.map((d) => d.autor))].sort(), cuando = (d: Decision) => new Date(d.fecha).toLocaleString(getLang(), { dateStyle: "medium", timeStyle: "short" });
  const exportar = async () => {
    const nombre = await guardar(`${project.book.title} - ${t("dec.archivo")}.csv`, csv([t("dec.fecha"), t("dec.capitulo"), t("rev.autor"), t("dec.origen"), t("dec.cambio"), t("dec.antes"), t("dec.despues"), t("dec.resultado")],
      lista.map((d) => [d.fecha, d.titulo, d.autor, d.de ?? "", d.formato ? `${formatos(d.formato.antes)} → ${formatos(d.formato.ahora)}` : d.movido ? t("reg.movido") : t("dec.texto"), d.antes, d.despues, t(`dec.${d.resultado}`)])), "text/csv");
    if (nombre) onAviso(t("st.exported", { n: nombre }));
  };
  return (
    <section aria-label={t("dec.titulo")}>
      <h2>{t("dec.titulo")}</h2>
      <p className="muted">{t("dec.ayuda", { n: TOPE })}</p>
      <div className="row">
        <input type="search" aria-label={t("dec.buscar")} placeholder={t("dec.buscar")} value={filtro.texto} onChange={(e) => cambiar({ texto: e.target.value })} />
        <label>{t("dec.resultado")} <select value={filtro.resultado} onChange={(e) => cambiar({ resultado: e.target.value as Filtro["resultado"] })}>
          <option value="">{t("rev.todos")}</option><option value="aceptado">{t("dec.aceptado")}</option><option value="rechazado">{t("dec.rechazado")}</option>
        </select></label>
        <Autores lista={autores} valor={filtro.autor} onChange={(autor) => cambiar({ autor })} />
        <span className="muted">{t("dec.n", { n: lista.length })}</span>
        <span className="spacer" />
        <button disabled={!lista.length} onClick={() => void exportar()}>{t("dec.exportar")}</button>
      </div>
      {!lista.length && <p className="muted">{t("dec.nada")}</p>}
      <ul className="decisiones">{lista.slice(0, n).map((d) => (
        <li key={d.id}>
          <p className="muted"><Icon name={d.resultado === "aceptado" ? "check" : "close"} /> <strong>{t(`dec.${d.resultado}`)}</strong> · {cuando(d)} · <button className="link" onClick={() => onOpen(d.cap)}>{d.titulo}</button>{d.autor || d.de ? ` · ${quien({ ...d, fecha: "" })}` : ""}</p>
          <TextoCambio g={d} />
        </li>
      ))}</ul>
      {lista.length > n && <button onClick={() => setN(n + VISTAS)}>{t("dec.mas", { n: lista.length - n })}</button>}
    </section>
  );
}
