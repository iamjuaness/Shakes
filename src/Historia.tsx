import { useMemo, useState } from "react";
import { TIPOS_TERMINO, anadirTermino, quitarTermino, type TipoTermino, type Termino } from "./estilo";
import { SABER, fijarSaber, marcar, nuevaTrama, nuevoAcontecimiento, nuevoBeat, type Historia as Datos, type Saber } from "./relato";
import { analizar, vigentes, type Hallazgo } from "./reglas";
import { scenes, type Card, type Node } from "./tree";
import { t } from "./i18n";

// Story Intelligence (1.7): tramas, acontecimientos, matriz de conocimiento y hallazgos de continuidad.
// El análisis es rápido y se calcula solo con este panel abierto, así que no frena la escritura.
export function HistoriaPanel({ terminos, onTerminos, book, cards, datos, onChange, onEscena, onFicha }: { terminos: Termino[]; onTerminos: (f: (x: Termino[]) => Termino[]) => void; book: Node; cards: Card[]; datos: Datos; onChange: (h: Datos) => void; onEscena: (id: string) => void; onFicha: (id: string) => void }) {
  const esc = scenes(book).map((s) => s.scene);
  const personajes = cards.filter((c) => c.type === "character");
  const [trama, setTrama] = useState("");
  const [evento, setEvento] = useState("");
  const [termino, setTermino] = useState("");
  const [tipoT, setTipoT] = useState<TipoTermino>("inventado");
  const hallazgos = useMemo(() => analizar(book, cards, datos, terminos.map((x) => x.texto)), [book, cards, datos, terminos]);
  const activos = vigentes(hallazgos, datos.hallazgos);
  const aparte = hallazgos.filter((h) => datos.hallazgos[h.clave] === "pospuesto");
  const nombreEscena = (id?: string) => esc.find((e) => e.id === id)?.title ?? "—";
  const selEscena = (valor: string | undefined, al: (v: string) => void) => (
    <select value={valor ?? ""} onChange={(e) => al(e.target.value)} aria-label={t("his.escena")}>
      <option value="">—</option>
      {esc.map((e) => <option key={e.id} value={e.id}>{e.title}</option>)}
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
        {activos.length === 0 ? <p className="empty">{t("his.sinHallazgos")}</p> : (
          <ul>{activos.map((h) => fila(h, <>
            <button onClick={() => onChange(marcar(datos, h.clave, "resuelto"))}>{t("his.resolver")}</button>
            <button onClick={() => onChange(marcar(datos, h.clave, "pospuesto"))}>{t("his.posponer")}</button>
            <button onClick={() => onChange(marcar(datos, h.clave, "ignorado"))}>{t("his.ignorar")}</button>
          </>))}</ul>
        )}
        {aparte.length > 0 && <details><summary>{t("his.pospuestos", { n: aparte.length })}</summary>
          <ul>{aparte.map((h) => fila(h, <button onClick={() => onChange(marcar(datos, h.clave, null))}>{t("his.reabrir")}</button>))}</ul></details>}
      </section>

      <section aria-label={t("his.tramas")}>
        <h2>{t("his.tramas")}</h2>
        {datos.tramas.map((tr) => (
          <details key={tr.id} open>
            <summary>{tr.nombre} · {t(tr.abierta ? "his.abierta" : "his.cerrada")}</summary>
            <button onClick={() => onChange({ ...datos, tramas: datos.tramas.map((x) => (x.id === tr.id ? { ...x, abierta: !x.abierta } : x)) })}>{t(tr.abierta ? "his.cerrar" : "his.abrir")}</button>
            <button onClick={() => onChange({ ...datos, tramas: datos.tramas.filter((x) => x.id !== tr.id) })}>{t("his.borrar")}</button>
            <ul>{tr.beats.map((b) => (
              <li key={b.id}>
                <span>{b.texto}</span>
                {selEscena(b.escenaId, (v) => onChange({ ...datos, tramas: datos.tramas.map((x) => (x.id === tr.id ? { ...x, beats: x.beats.map((y) => (y.id === b.id ? { ...y, escenaId: v || undefined } : y)) } : x)) }))}
                <button aria-label={t("his.borrar")} onClick={() => onChange({ ...datos, tramas: datos.tramas.map((x) => (x.id === tr.id ? { ...x, beats: x.beats.filter((y) => y.id !== b.id) } : x)) })}>×</button>
              </li>
            ))}</ul>
            <input placeholder={t("his.nuevoBeat")} aria-label={t("his.nuevoBeat")} onKeyDown={(e) => {
              const v = (e.target as HTMLInputElement).value.trim();
              if (e.key === "Enter" && v) { onChange({ ...datos, tramas: datos.tramas.map((x) => (x.id === tr.id ? { ...x, beats: [...x.beats, nuevoBeat(v)] } : x)) }); (e.target as HTMLInputElement).value = ""; }
            }} />
          </details>
        ))}
        <input value={trama} placeholder={t("his.nuevaTrama")} aria-label={t("his.nuevaTrama")} onChange={(e) => setTrama(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter" && trama.trim()) { onChange({ ...datos, tramas: [...datos.tramas, nuevaTrama(trama)] }); setTrama(""); } }} />
      </section>

      <section aria-label={t("his.eventos")}>
        <h2>{t("his.eventos")}</h2>
        <ul>{datos.eventos.map((ev) => (
          <li key={ev.id}>
            <b>{ev.titulo}</b>
            <input type="date" aria-label={t("his.fecha")} value={ev.fecha ?? ""} onChange={(e) => onChange({ ...datos, eventos: datos.eventos.map((x) => (x.id === ev.id ? { ...x, fecha: e.target.value || undefined } : x)) })} />
            {selEscena(ev.escenaId, (v) => onChange({ ...datos, eventos: datos.eventos.map((x) => (x.id === ev.id ? { ...x, escenaId: v || undefined } : x)) }))}
            <select multiple value={ev.fichas} aria-label={t("his.fichas")} onChange={(e) => onChange({ ...datos, eventos: datos.eventos.map((x) => (x.id === ev.id ? { ...x, fichas: [...e.target.selectedOptions].map((o) => o.value) } : x)) })}>
              {cards.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
            <button aria-label={t("his.borrar")} onClick={() => onChange({ ...datos, eventos: datos.eventos.filter((x) => x.id !== ev.id), conocimiento: datos.conocimiento.filter((k) => k.acontecimientoId !== ev.id) })}>×</button>
          </li>
        ))}</ul>
        <input value={evento} placeholder={t("his.nuevoEvento")} aria-label={t("his.nuevoEvento")} onChange={(e) => setEvento(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter" && evento.trim()) { onChange({ ...datos, eventos: [...datos.eventos, nuevoAcontecimiento(evento)] }); setEvento(""); } }} />
      </section>

      <section aria-label={t("est.titulo")}>
        <h2>{t("est.titulo")}</h2>
        <p className="muted">{t("est.ayuda")}</p>
        <ul>{terminos.map((x) => (
          <li key={x.id}><b>{x.texto}</b> <span className="muted">{t(`est.${x.tipo}` as "est.nombre")}</span>
            <button aria-label={t("his.borrar")} onClick={() => onTerminos((ts) => quitarTermino(ts, x.id))}>×</button></li>
        ))}</ul>
        <select value={tipoT} aria-label={t("est.tipo")} onChange={(e) => setTipoT(e.target.value as TipoTermino)}>
          {TIPOS_TERMINO.map((k) => <option key={k} value={k}>{t(`est.${k}` as "est.nombre")}</option>)}
        </select>
        <input value={termino} placeholder={t("est.nuevo")} aria-label={t("est.nuevo")} onChange={(e) => setTermino(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter" && termino.trim()) { onTerminos((ts) => anadirTermino(ts, termino, tipoT)); setTermino(""); } }} />
      </section>

      <section aria-label={t("his.matriz")}>
        <h2>{t("his.matriz")}</h2>
        <p className="muted">{t("his.matriz.ayuda")}</p>
        {datos.eventos.length === 0 || personajes.length === 0 ? <p className="empty">{t("his.matriz.vacia")}</p> : (
          <table className="matriz">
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
          </table>
        )}
      </section>
    </div>
  );
}
