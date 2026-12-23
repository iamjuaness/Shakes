import { useMemo, useState } from "react";
import type { ReactNode } from "react";
import { TIPOS_TERMINO, anadirTermino, quitarTermino, type TipoTermino, type Termino } from "./estilo";
import { SABER, fijarSaber, marcar, nuevoAcontecimiento, type Historia as Datos, type Saber } from "./relato";
import { CampoFecha } from "./CampoFecha";
import type { Crono } from "./cronologia";
import { analizar, vigentes, type Hallazgo } from "./reglas";
import { Tramas } from "./Tramas";
import { listaEscenas } from "./tramos";
import type { Card, Node } from "./tree";
import { t } from "./i18n";
import { Icon } from "./ui/Icon";

// One line that adds a thing to a list: Enter or the button.
function Nuevo({ label, onAdd, children }: { label: string; onAdd: (text: string) => void; children?: ReactNode }) {
  const [text, setText] = useState("");
  return (
    <form className="nuevo" onSubmit={(e) => { e.preventDefault(); if (text.trim()) { onAdd(text.trim()); setText(""); } }}>
      {children}<input value={text} placeholder={label} aria-label={label} onChange={(e) => setText(e.target.value)} /><button disabled={!text.trim()}>{t("his.anadir")}</button>
    </form>
  );
}
const Quitar = ({ que, onClick }: { que: string; onClick: () => void }) => <button className="icon" aria-label={`${t("his.borrar")}: ${que}`} title={t("his.borrar")} onClick={onClick}><Icon name="close" /></button>;

// Story Intelligence (1.7): tramas, acontecimientos, matriz de conocimiento y hallazgos de continuidad.
// El análisis es rápido y se calcula solo con este panel abierto, así que no frena la escritura.
export function HistoriaPanel({ crono, terminos, onTerminos, book, cards, datos, onChange, onEscena, onFicha }: { crono: Crono; terminos: Termino[]; onTerminos: (f: (x: Termino[]) => Termino[]) => void; book: Node; cards: Card[]; datos: Datos; onChange: (h: Datos) => void; onEscena: (id: string) => void; onFicha: (id: string) => void }) {
  const esc = useMemo(() => listaEscenas(book), [book]), escena = (id?: string) => (id ? esc.find((e) => e.id === id) ?? esc.find((e) => e.capId === id) : undefined);
  const personajes = cards.filter((c) => c.type === "character");
  const [tipoT, setTipoT] = useState<TipoTermino>("inventado");
  const hallazgos = useMemo(() => analizar(book, cards, datos, terminos.map((x) => x.texto), crono), [book, cards, datos, terminos, crono]);
  const activos = vigentes(hallazgos, datos.hallazgos);
  const aparte = hallazgos.filter((h) => datos.hallazgos[h.clave] === "pospuesto");
  const nombreEscena = (id?: string) => escena(id)?.titulo ?? "—";
  const selEscena = (valor: string | undefined, al: (v: string) => void) => (
    <select value={escena(valor)?.id ?? ""} onChange={(e) => al(e.target.value)} aria-label={t("his.escena")}>
      <option value="">—</option>
      {esc.map((e) => <option key={e.id} value={e.id}>{e.titulo}</option>)}
    </select>
  );
  const fila = (h: Hallazgo, acciones: React.ReactNode) => (
    <li key={h.clave} className={`hallazgo ${h.severidad}`}>
      <span>{h.mensaje}</span>
      <span className="evidencia">{h.evidencia.map((e, i) => e.escenaId
        ? <button key={i} className="chip" onClick={() => onEscena(e.escenaId!)}>{nombreEscena(e.escenaId)}</button>
        : <button key={i} className="chip" onClick={() => onFicha(e.fichaId!)}>{cards.find((c) => c.id === e.fichaId)?.name ?? "?"}</button>)}</span>
      <span className="acciones">{acciones}</span>
    </li>
  );

  return (
    <div className="historia">
      <section aria-label={t("his.hallazgos")}>
        <h2>{t("his.hallazgos")}</h2>
        <p className="muted">{t("his.hallazgos.ayuda")}</p>
        {activos.length === 0 ? <p className="ok">{t("his.sinHallazgos")}</p> : (
          <ul>{activos.map((h) => fila(h, <>
            <button onClick={() => onChange(marcar(datos, h.clave, "resuelto"))}>{t("his.resolver")}</button>
            <button onClick={() => onChange(marcar(datos, h.clave, "pospuesto"))}>{t("his.posponer")}</button>
            <button onClick={() => onChange(marcar(datos, h.clave, "ignorado"))}>{t("his.ignorar")}</button>
          </>))}</ul>
        )}
        {aparte.length > 0 && <details><summary>{t("his.pospuestos", { n: aparte.length })}</summary>
          <ul>{aparte.map((h) => fila(h, <button onClick={() => onChange(marcar(datos, h.clave, null))}>{t("his.reabrir")}</button>))}</ul></details>}
      </section>

      <Tramas book={book} esc={esc} cards={cards} tramas={datos.tramas} onChange={(tramas) => onChange({ ...datos, tramas })} onEscena={onEscena} />

      <section aria-label={t("his.eventos")}>
        <h2>{t("his.eventos")}</h2>
        {datos.eventos.length === 0 && <p className="muted">{t("his.sinEventos")}</p>}
        <ul>{datos.eventos.map((ev) => (
          <li key={ev.id}>
            <b>{ev.titulo}</b>
            <CampoFecha nombre={`${t("his.fecha")}: ${ev.titulo}`} valor={ev.fecha} calendario={crono.calendario} onChange={(fecha) => onChange({ ...datos, eventos: datos.eventos.map((x) => (x.id === ev.id ? { ...x, fecha } : x)) })} />
            {selEscena(ev.escenaId, (v) => onChange({ ...datos, eventos: datos.eventos.map((x) => (x.id === ev.id ? { ...x, escenaId: v || undefined } : x)) }))}
            <select multiple value={ev.fichas} aria-label={t("his.fichas")} onChange={(e) => onChange({ ...datos, eventos: datos.eventos.map((x) => (x.id === ev.id ? { ...x, fichas: [...e.target.selectedOptions].map((o) => o.value) } : x)) })}>
              {cards.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
            <Quitar que={ev.titulo} onClick={() => onChange({ ...datos, eventos: datos.eventos.filter((x) => x.id !== ev.id), conocimiento: datos.conocimiento.filter((k) => k.acontecimientoId !== ev.id) })} />
          </li>
        ))}</ul>
        <Nuevo label={t("his.nuevoEvento")} onAdd={(v) => onChange({ ...datos, eventos: [...datos.eventos, nuevoAcontecimiento(v)] })} />
      </section>

      <section aria-label={t("est.titulo")}>
        <h2>{t("est.titulo")}</h2>
        <p className="muted">{t("est.ayuda")}</p>
        {terminos.length === 0 && <p className="muted">{t("est.sinTerminos")}</p>}
        <ul>{terminos.map((x) => (
          <li key={x.id}><b>{x.texto}</b> <span className="muted">{t(`est.${x.tipo}` as "est.nombre")}</span>
            <Quitar que={x.texto} onClick={() => onTerminos((ts) => quitarTermino(ts, x.id))} /></li>
        ))}</ul>
        <Nuevo label={t("est.nuevo")} onAdd={(v) => onTerminos((ts) => anadirTermino(ts, v, tipoT))}><select value={tipoT} aria-label={t("est.tipo")} onChange={(e) => setTipoT(e.target.value as TipoTermino)}>
          {TIPOS_TERMINO.map((k) => <option key={k} value={k}>{t(`est.${k}` as "est.nombre")}</option>)}
        </select></Nuevo>
      </section>

      <section aria-label={t("his.matriz")}>
        <h2>{t("his.matriz")}</h2>
        <p className="muted">{t("his.matriz.ayuda")}</p>
        {datos.eventos.length === 0 || personajes.length === 0 ? <p className="muted">{t("his.matriz.vacia")}</p> : (
          <div className="tabla"><table className="matriz">
            <thead><tr><th />{datos.eventos.map((ev) => <th key={ev.id}>{ev.titulo}</th>)}</tr></thead>
            <tbody>{personajes.map((p) => (
              <tr key={p.id}>
                <th scope="row">{p.name}</th>
                {datos.eventos.map((ev) => {
                  const k = datos.conocimiento.find((x) => x.personajeId === p.id && x.acontecimientoId === ev.id);
                  return <td key={ev.id}>
                    <select aria-label={`${p.name} · ${ev.titulo}`} value={k?.saber ?? ""} onChange={(e) => onChange(fijarSaber(datos, p.id, ev.id, e.target.value as Saber | "", k?.escenaId))}>
                      <option value="">—</option>
                      {SABER.map((s) => <option key={s} value={s}>{t(`his.saber.${s}` as "his.saber.conoce")}</option>)}
                    </select>
                    {k && selEscena(k.escenaId, (v) => onChange(fijarSaber(datos, p.id, ev.id, k.saber, v || undefined)))}
                  </td>;
                })}
              </tr>
            ))}</tbody>
          </table></div>
        )}
      </section>
    </div>
  );
}
