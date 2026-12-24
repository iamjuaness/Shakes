// The plots of the story (STO-05, UNI-01): their timeline by chapter, what happens in each beat, and what each plot still needs.
import { useMemo, useState } from "react";
import { confirmAsk } from "./dialog";
import { BotonesZoom, COLORES, useLienzo, tinta } from "./comun/lienzo";
import { t } from "./i18n";
import { FASES, nuevaTrama, nuevoBeat, revisarTrama, type Aviso, type Beat, type Fase, type Trama } from "./relato";
import type { EnLista } from "./tramos";
import { scenes, type Card, type Node } from "./tree";
import { Icon } from "./ui/Icon";
import { moveInDrawing, pressable } from "./ui/keyboard";

const COL = 110, FILA = 74, MARGEN = 190; // width of a chapter, height of a plot, space for the names
const corto = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1) + "…" : s);

interface Props { book: Node; esc: EnLista[]; cards: Card[]; tramas: Trama[]; onChange: (tramas: Trama[]) => void; onEscena: (id: string) => void }
export function Tramas({ book, esc, cards, tramas, onChange, onEscena }: Props) {
  const [sel, setSel] = useState<{ id: string; cap?: number } | null>(null);
  const [nueva, setNueva] = useState("");
  const caps = useMemo(() => scenes(book).map((s) => s.scene), [book]);
  // The place of a beat: its scene in the order of the story, and the chapter of that scene.
  const lugar = useMemo(() => {
    const deCap = new Map(caps.map((c, i) => [c.id, i])), m = new Map<string, { esc: number; cap: number }>();
    esc.forEach((e, i) => { const x = { esc: i, cap: deCap.get(e.capId) ?? 0 }; if (!m.has(e.capId)) m.set(e.capId, x); m.set(e.id, x); }); // the id of a chapter is its first scene
    return m;
  }, [caps, esc]);
  const sitio = (b: Beat) => (b.escenaId ? lugar.get(b.escenaId) : undefined);
  const orden = [...tramas].sort((a, b) => Number(a.tipo === "subtrama") - Number(b.tipo === "subtrama"));
  const trama = orden.find((x) => x.id === sel?.id) ?? orden[0];
  const w = Math.max(700, MARGEN + caps.length * COL + 40), h = Math.max(200, 110 + orden.length * FILA);
  const lienzo = useLienzo({ x: 0, y: 0, w, h }, !!orden.length && !!caps.length);
  const color = (x: Trama) => x.color ?? COLORES[tramas.indexOf(x) % COLORES.length];
  const cambiar = (id: string, f: (x: Trama) => Trama) => onChange(tramas.map((x) => (x.id === id ? f(x) : x)));
  const beat = (id: string, patch: Partial<Beat>) => cambiar(trama.id, (x) => ({ ...x, beats: x.beats.map((b) => (b.id === id ? { ...b, ...patch } : b)) }));
  const anadir = (x: Trama, cap?: number) => cambiar(x.id, (y) => ({ ...y, beats: [...y.beats, nuevoBeat("", cap === undefined ? undefined : caps[cap].id)] }));
  const crear = () => {
    const x: Trama = { ...nuevaTrama(nueva), color: COLORES[tramas.length % COLORES.length], tipo: tramas.length ? "subtrama" : "principal" };
    onChange([...tramas, x]); setSel({ id: x.id }); setNueva("");
  };
  const x = (i: number) => MARGEN + i * COL + COL / 2, y = (k: number) => 90 + k * FILA;
  const aviso = (a: Aviso) => t(`his.av.${a.tipo}`, { n: a.tipo === "hueco" ? a.a - a.de + 1 : 0, de: "de" in a ? caps[a.de]?.title ?? "" : "", a: "a" in a ? caps[a.a]?.title ?? "" : "" });

  // A beat of a chapter that is deleted, without words of the author, has nothing to show. It comes back with the chapter.
  const beats = trama ? trama.beats.filter((b) => b.texto || b.fase || !b.escenaId || sitio(b)).sort((a, b) => (sitio(a)?.esc ?? Infinity) - (sitio(b)?.esc ?? Infinity)) : [];
  const avisos = trama ? revisarTrama(trama, (b) => sitio(b)?.cap, caps.length) : [];
  return (
    <section aria-label={t("his.tramas")}>
      <h2>{t("his.tramas")}</h2>
      {!orden.length && <p className="muted">{t("his.sinTramas")}</p>}
      {orden.length > 0 && caps.length > 0 && <>
        <div className="row hint"><span className="muted">{t("his.linea.ayuda")}</span><BotonesZoom lienzo={lienzo} /></div>
        <svg ref={lienzo.svg} className="map linea-tramas" role="group" aria-label={t("his.linea")} onKeyDown={moveInDrawing} viewBox={lienzo.viewBox} preserveAspectRatio="xMinYMin meet"
          onPointerDown={lienzo.panStart} onPointerMove={lienzo.panMove} onPointerUp={lienzo.panEnd} onPointerCancel={lienzo.panEnd}>
          {caps.map((c, i) => (
            <g key={c.id}>
              <line x1={x(i)} x2={x(i)} y1={48} y2={y(orden.length - 1) + 30} stroke="var(--line)" />
              <text className="edge" x={x(i)} y={34} textAnchor="middle" fill="var(--muted)"><title>{c.title}</title>{corto(c.title, 15)}</text>
            </g>
          ))}
          {orden.map((tr, k) => {
            const en = caps.map((_, i) => tr.beats.filter((b) => sitio(b)?.cap === i)), con = en.flatMap((l, i) => (l.length ? [i] : []));
            return (
              <g key={tr.id} className={tr.id === trama.id ? "" : "carril"}>
                <g className="node" {...pressable(tr.nombre, () => setSel({ id: tr.id }), false)} aria-pressed={tr.id === trama.id} onPointerDown={(e) => e.stopPropagation()} onClick={() => setSel({ id: tr.id })}>
                  <text className="name" x={16} y={y(k) + 5} style={{ fill: tinta(color(tr)) }}><title>{tr.nombre}</title>{corto(tr.nombre, 20)}</text>
                </g>
                {con.length > 1 && <line x1={x(con[0])} x2={x(con[con.length - 1])} y1={y(k)} y2={y(k)} stroke={color(tr)} strokeWidth={4} strokeLinecap="round" />}
                {caps.map((c, i) => {
                  const hay = en[i].length > 0, on = trama.id === tr.id && sel?.cap === i, fase = en[i].find((b) => b.fase)?.fase, texto = en[i].map((b) => b.texto).filter(Boolean).join(" · ");
                  const elegir = () => { if (!hay) anadir(tr, i); setSel({ id: tr.id, cap: i }); };
                  return (
                    <g key={c.id} className={`punto-trama ${hay ? "" : "vacio"}`} {...pressable([`${tr.nombre} · ${c.title}`, texto].filter(Boolean).join(": "), elegir, tr.id === trama.id && i === Math.min(sel?.cap ?? 0, caps.length - 1))} aria-pressed={hay}
                      onPointerDown={(e) => e.stopPropagation()} onClick={elegir}>
                      <title>{[`${tr.nombre} · ${c.title}`, fase && t(`his.fase.${fase}`), texto].filter(Boolean).join("\n")}</title>
                      <circle cx={x(i)} cy={y(k)} r={hay ? 13 : 9} fill={hay ? color(tr) : "var(--bg)"} stroke={on ? "var(--text)" : hay ? color(tr) : "var(--line)"} strokeWidth={on ? 3 : 1.5} />
                      {fase && <text x={x(i)} y={y(k) + 4} textAnchor="middle" fontSize={12} fontWeight={700} fill="#fff">{t(`his.fase.${fase}`)[0]}</text>}
                      {texto && <text className="edge" x={x(i)} y={y(k) + 29} textAnchor="middle" fill="var(--muted)">{corto(texto, 16)}</text>}
                    </g>
                  );
                })}
              </g>
            );
          })}
        </svg>
      </>}
      {orden.length > 1 && <div className="chips" role="group" aria-label={t("his.tramas")}>{orden.map((tr) => <button key={tr.id} className={`chip ${tr.id === trama.id ? "on" : ""}`} aria-pressed={tr.id === trama.id} onClick={() => setSel({ id: tr.id })}>{tr.nombre}{tr.abierta ? "" : ` · ${t("his.cerrada")}`}</button>)}</div>}
      {trama && (
        <div className="trama" style={{ borderColor: color(trama) }}>
          <div className="row">
            <input className="grow" aria-label={t("his.trama.nombre")} value={trama.nombre} onChange={(e) => cambiar(trama.id, (z) => ({ ...z, nombre: e.target.value }))} />
            <select aria-label={t("his.trama.tipo")} value={trama.tipo ?? "principal"} onChange={(e) => cambiar(trama.id, (z) => ({ ...z, tipo: e.target.value as Trama["tipo"] }))}>
              <option value="principal">{t("his.trama.principal")}</option><option value="subtrama">{t("his.trama.subtrama")}</option>
            </select>
            <button onClick={() => cambiar(trama.id, (z) => ({ ...z, abierta: !z.abierta }))}>{t(trama.abierta ? "his.cerrar" : "his.abrir")}</button>
            <button className="danger" onClick={async () => { if (await confirmAsk(t("his.trama.borrar", { n: trama.nombre }), t("his.borrar"))) { onChange(tramas.filter((z) => z.id !== trama.id)); setSel(null); } }}>{t("his.borrar")}</button>
          </div>
          <textarea rows={2} aria-label={t("his.trama.desc")} placeholder={t("his.trama.desc")} value={trama.desc ?? ""} onChange={(e) => cambiar(trama.id, (z) => ({ ...z, desc: e.target.value }))} />
          <div className="chips" role="group" aria-label={t("his.fichas")}>
            {cards.filter((c) => c.type === "character").map((c) => {
              const on = !!trama.fichas?.includes(c.id);
              return <button key={c.id} className={`chip ${on ? "on" : ""}`} aria-pressed={on} onClick={() => cambiar(trama.id, (z) => ({ ...z, fichas: on ? z.fichas!.filter((i) => i !== c.id) : [...(z.fichas ?? []), c.id] }))}>{c.name}</button>;
            })}
          </div>
          {avisos.length > 0 && <ul className="avisos-trama">{avisos.map((a) => <li key={aviso(a)}>{aviso(a)}</li>)}</ul>}
          <ul>{beats.map((b) => {
            const s = sitio(b);
            return (
              <li key={b.id} className={s && s.cap === sel?.cap ? "actual" : ""}>
                <textarea rows={1} className="grow" aria-label={t("his.beat")} placeholder={t("his.beat")} value={b.texto} onChange={(e) => beat(b.id, { texto: e.target.value })} />
                <select aria-label={t("his.escena")} value={s ? esc[s.esc].id : ""} onChange={(e) => beat(b.id, { escenaId: e.target.value || undefined })}>
                  <option value="">{t("his.sinEscena")}</option>{esc.map((e) => <option key={e.id} value={e.id}>{e.titulo}</option>)}
                </select>
                <select aria-label={t("his.fase")} value={b.fase ?? ""} onChange={(e) => beat(b.id, { fase: (e.target.value || undefined) as Fase | undefined })}>
                  <option value="">{t("his.sinFase")}</option>{FASES.map((f) => <option key={f} value={f}>{t(`his.fase.${f}`)}</option>)}
                </select>
                {s && <button onClick={() => onEscena(esc[s.esc].id)}>{t("his.irEscena")}</button>}
                <button className="icon" aria-label={`${t("his.borrar")}: ${b.texto}`} title={t("his.borrar")} onClick={() => cambiar(trama.id, (z) => ({ ...z, beats: z.beats.filter((q) => q.id !== b.id) }))}><Icon name="close" /></button>
              </li>
            );
          })}</ul>
          <button onClick={() => anadir(trama)}><Icon name="add" />{t("his.nuevoBeat")}</button>
        </div>
      )}
      <form className="nuevo" onSubmit={(e) => { e.preventDefault(); if (nueva.trim()) crear(); }}>
        <input value={nueva} placeholder={t("his.nuevaTrama")} aria-label={t("his.nuevaTrama")} onChange={(e) => setNueva(e.target.value)} /><button disabled={!nueva.trim()}>{t("his.anadir")}</button>
      </form>
    </section>
  );
}
