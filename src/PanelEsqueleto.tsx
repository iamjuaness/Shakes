// The page «Estructura» (UNI-07): the core of the story, its beats, and the ideas that come up. The data are in `esqueleto.ts`.
import { useMemo, useState } from "react";
import { anadirIdea, leerIdeas } from "./bandeja";
import { confirmAsk } from "./dialog";
import { PLANTILLAS, PREGUNTAS, escenaDe, leerEsqueleto, moverMomento, nuevoMomento, ponerEsqueleto, type Esqueleto, type Momento } from "./esqueleto";
import { getLang, t } from "./i18n";
import { listaEscenas } from "./tramos";
import type { Node, Project } from "./tree";
import { Icon } from "./ui/Icon";
import { Empty } from "./ui/States";

interface Props {
  project: Project; ambito: Node; setProject: (f: (p: Project) => Project) => void;
  onPaso: (nombre: string, f: (p: Project) => Project) => void; // a change with a step of Ctrl+Z
  onAbrir: (id: string) => void; onIdeas: () => void; onAviso: (m: string) => void;
}
export function PaginaEstructura({ project, ambito, setProject, onPaso, onAbrir, onIdeas, onAviso }: Props) {
  const e = leerEsqueleto(project.ext), en = getLang() === "en" ? "en" : "es", ideas = leerIdeas(project.ext).length;
  const [pista, setPista] = useState(0), [idea, setIdea] = useState("");
  const escenas = useMemo(() => listaEscenas(project.book), [project.book]);
  const poner = (f: (e: Esqueleto) => Partial<Esqueleto>) => setProject((p) => ponerEsqueleto(p, f));
  const beat = (id: string, x: Partial<Momento>) => poner((s) => ({ beats: s.beats.map((b) => (b.id === id ? { ...b, ...x } : b)) }));
  const plantilla = async (i: number) => {
    if (e.beats.some((b) => b.texto.trim() || b.escenaId) && !(await confirmAsk(t("eq.reemplazar", { n: e.beats.length }), t("eq.reemplazar.si")))) return;
    poner(() => ({ beats: PLANTILLAS[i].beats[en].map(nuevoMomento) }));
  };
  const aEscena = (b: Momento) => {
    const [, n] = escenaDe(project, ambito.id, b.id);
    if (!n) return onAviso(t("idea.sinEscena"));
    onPaso(t("des.anadir", { t: b.nombre }), (p) => escenaDe(p, ambito.id, b.id)[0]);
    onAviso(t("eq.creada", { t: b.nombre }));
  };
  const nucleo = (["premisa", "tema", "final"] as const).map((k) => (
    <label key={k} className="campo"><span>{t(`eq.${k}`)}</span><textarea rows={2} value={e[k]} placeholder={t(`eq.${k}.d`)} onChange={(x) => poner(() => ({ [k]: x.target.value }))} /></label>
  ));
  return (
    <div className="panel esqueleto">
      <section aria-label={t("eq.nucleo")}><h2>{t("eq.nucleo")}</h2>{nucleo}</section>
      <section aria-label={t("eq.beats")}>
        <h2>{t("eq.beats")}</h2>
        <div className="row">
          <span className="muted">{t("eq.plantilla")}</span>
          {PLANTILLAS.map((x, i) => <button key={i} onClick={() => void plantilla(i)}>{x.nombre[en]}</button>)}
        </div>
        {!e.beats.length && <Empty icon="list" text={t("eq.sinBeats")} />}
        <ol>{e.beats.map((b, i) => {
          const escena = b.escenaId ? escenas.find((x) => x.id === b.escenaId) ?? escenas.find((x) => x.capId === b.escenaId) : undefined;
          return (
            <li key={b.id}>
              <div className="row">
                <input className="grow" value={b.nombre} aria-label={t("eq.beat.nombre")} onChange={(x) => beat(b.id, { nombre: x.target.value })} />
                <button className="icon" disabled={!i} aria-label={`${t("at.subir")}: ${b.nombre}`} title={t("at.subir")} onClick={() => poner((s) => ({ beats: moverMomento(s.beats, b.id, -1) }))}><Icon name="up" /></button>
                <button className="icon" disabled={i === e.beats.length - 1} aria-label={`${t("at.bajar")}: ${b.nombre}`} title={t("at.bajar")} onClick={() => poner((s) => ({ beats: moverMomento(s.beats, b.id, 1) }))}><Icon name="down" /></button>
                <button className="icon" aria-label={`${t("his.borrar")}: ${b.nombre}`} title={t("his.borrar")} onClick={async () => { if (!b.texto.trim() || (await confirmAsk(t("eq.quitar", { t: b.nombre }), t("his.borrar")))) poner((s) => ({ beats: s.beats.filter((x) => x.id !== b.id) })); }}><Icon name="close" /></button>
              </div>
              <textarea rows={2} value={b.texto} aria-label={`${t("eq.beat.que")} ${b.nombre}`} placeholder={t("eq.beat.que")} onChange={(x) => beat(b.id, { texto: x.target.value })} />
              <div className="row">
                <label className="fld">{t("his.escena")}<select value={escena?.id ?? ""} onChange={(x) => beat(b.id, { escenaId: x.target.value || undefined })}><option value="">—</option>{escenas.map((x) => <option key={x.id} value={x.id}>{x.titulo}</option>)}</select></label>
                {escena ? <button onClick={() => onAbrir(escena.id)}>{t("eq.abrir")}</button> : <button onClick={() => aEscena(b)}>{t("eq.aEscena")}</button>}
              </div>
            </li>
          );
        })}</ol>
        <button onClick={() => poner((s) => ({ beats: [...s.beats, nuevoMomento(t("eq.beat.nuevo"))] }))}><Icon name="add" />{t("eq.beat.anadir")}</button>
      </section>
      <section aria-label={t("eq.ideas")}>
        <h2>{t("eq.ideas")}</h2>
        <p>{PREGUNTAS[en][pista]} <button className="linklike" onClick={() => setPista((pista + 1) % PREGUNTAS[en].length)}>{t("eq.otra")}</button></p>
        <form className="nuevo" onSubmit={(x) => { x.preventDefault(); if (!idea.trim()) return; setProject((p) => ({ ...p, ext: { ...p.ext, ideas: anadirIdea(leerIdeas(p.ext), idea) } })); setIdea(""); }}>
          <input value={idea} placeholder={t("eq.idea")} aria-label={t("eq.idea")} onChange={(x) => setIdea(x.target.value)} /><button disabled={!idea.trim()}>{t("his.anadir")}</button>
        </form>
        {ideas > 0 && <button className="link" onClick={onIdeas}>{t("eq.verIdeas", { n: ideas })}</button>}
      </section>
    </div>
  );
}
