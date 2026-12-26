// The pages of block 13: «Argumento» for an essay or an article, «Correspondencia» for a novel in letters, and «Convocatoria» for a short story.
import { useMemo, useState, type ReactNode } from "react";
import { leerCrono } from "../cronologia";
import { textoFecha } from "../fecha";
import { getLang, t } from "../i18n";
import { leerFuentes, resumenDe } from "../investigacion/fuentes";
import { countWords, scenes, totalWords, update, type Card, type Formato, type Node, type Project } from "../tree";
import { Icon } from "../ui/Icon";
import { Empty } from "../ui/States";
import { buscarLugar, faltas, leerArgumento, nuevaAfirmacion, nuevoPunto, ponerArgumento, TIPOS_PUNTO, type Afirmacion, type Argumento, type Lugar, type Punto } from "./argumento";
import { antesDeTiempo, cartasDe, hilosDe, type Carta } from "./cartas";
import { IDS_PLANTILLA, leerConvocatoria, piezasDe, PLANTILLAS, ponerConvocatoria, repartoDe, type IdPlantilla } from "./cuento";
import type { PaginaForma } from "./paginas";

export interface PropsForma {
  pagina: PaginaForma; project: Project; obra: Node; formato: Formato; current?: Node; cards: Card[]; lectura: boolean;
  setProject: (f: (p: Project) => Project) => void;
  onPaso: (nombre: string, f: (p: Project) => Project) => void; // a change with a step of Ctrl+Z
  onAbrir: (id: string, lugar?: { bloque: number; ini: number; fin: number }) => void; onFuente: (id: string) => void;
  seleccion: () => Lugar | undefined; // the words that the user selected in the chapter that was open
}
export function PaginasForma(p: PropsForma) {
  return <div className={`panel ${p.pagina}`}>{p.pagina === "argumento" ? <Argumentos {...p} /> : p.pagina === "correspondencia" ? <Correspondencia {...p} /> : <Convocatorias {...p} />}</div>;
}
const n = (x: number) => x.toLocaleString(getLang());
const entero = (s: string) => Math.max(0, Math.floor(Number(s))) || undefined;

// ---------- Essay and article (FMT-03) ----------
function Argumentos(p: PropsForma) {
  const { obra, formato, current } = p, caps = useMemo(() => scenes(obra).map((s) => s.scene), [obra]), articulo = formato === "article";
  const [elegido, setElegido] = useState(current?.id), art = articulo ? caps.find((c) => c.id === elegido) ?? caps[0] : undefined;
  if (articulo && !art) return <Empty icon="pen" text={t("arg.sinArticulo")} />;
  return (
    <>
      {articulo && caps.length > 1 && <div className="row"><label className="fld">{t("arg.articulo")}<select value={art!.id} onChange={(e) => setElegido(e.target.value)}>{caps.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}</select></label></div>}
      <UnArgumento key={art?.id ?? obra.id} {...p} caps={art ? [art] : caps} art={art} />
    </>
  );
}
function UnArgumento({ project, obra, lectura, setProject, onPaso, onAbrir, onFuente, seleccion, caps, art }: PropsForma & { caps: Node[]; art?: Node }) {
  const id = art?.id ?? obra.id, a = leerArgumento(project.ext, id), fuentes = leerFuentes(project.ext), falta = faltas(a, new Set(fuentes.map((f) => f.id)));
  const [marcado] = useState(seleccion); // the page opens with the words that were selected: they do not change while it is open
  const poner = (f: (x: Argumento) => Argumento) => setProject((q) => ponerArgumento(q, id, f)), paso = (f: (x: Argumento) => Argumento) => onPaso(t("tab.argumento"), (q) => ponerArgumento(q, id, f));
  const una = (x: string, f: (y: Afirmacion) => Afirmacion) => (y: Argumento): Argumento => ({ ...y, afirmaciones: y.afirmaciones.map((z) => (z.id === x ? f(z) : z)) });
  const punto = (x: string, k: string, patch: Partial<Punto>) => poner(una(x, (y) => ({ ...y, puntos: y.puntos.map((z) => (z.id === k ? { ...z, ...patch } : z)) })));
  const nodo = (patch: Partial<Node>) => art && setProject((q) => ({ ...q, book: update(q.book, art.id, (x) => ({ ...x, ...patch })) }));
  const mover = (i: number, d: -1 | 1) => paso((y) => { const l = [...y.afirmaciones]; [l[i], l[i + d]] = [l[i + d], l[i]]; return { ...y, afirmaciones: l }; });
  const donde = (de: string, lugar: Lugar | undefined, al: (l: Lugar | undefined) => void) => <EnTexto {...{ de, lugar, caps, marcado, onAbrir }} onChange={al} />;
  const palabras = art ? countWords(art.content) : 0;
  return (
    <fieldset className="lisa" disabled={lectura}>
      {art && <section aria-label={t("arg.ficha")}>
        <label className="campo">{t("arg.resumen")}<textarea rows={3} value={art.summary ?? ""} onChange={(e) => nodo({ summary: e.target.value })} /></label>
        <label className="campo">{t("arg.claves")}<input value={a.claves} placeholder={t("arg.claves.ph")} onChange={(e) => poner((y) => ({ ...y, claves: e.target.value }))} /></label>
        <div className="row"><label className="fld">{t("arg.extension")}<input type="number" min={0} placeholder="0" value={art.goal || ""} onChange={(e) => nodo({ goal: entero(e.target.value) })} /></label>
          {art.goal ? <><progress value={Math.min(palabras, art.goal)} max={art.goal} aria-label={t("arg.extension")} /><span>{t("cue.van", { n: n(palabras), t: n(art.goal) })}</span></> : <span className="muted">{t("words.n", { n: n(palabras) })}</span>}</div>
      </section>}
      <label className="campo">{t("arg.tesis")}<textarea rows={2} value={a.tesis} placeholder={t("arg.tesis.ph")} onChange={(e) => poner((y) => ({ ...y, tesis: e.target.value }))} /></label>
      {a.afirmaciones.length > 0 && <p role="status" className={falta.sinEvidencia.size + falta.sinFuente.size ? "warn" : "muted"}>
        {[falta.sinEvidencia.size && t("arg.sinEvidencia.n", { n: falta.sinEvidencia.size }), falta.sinFuente.size && t("arg.sinFuente.n", { n: falta.sinFuente.size })].filter(Boolean).join(" ") || t("arg.bien")}</p>}
      {!a.afirmaciones.length && <Empty icon="list" text={t("arg.vacio")} />}
      <ol className="afirmaciones">{a.afirmaciones.map((x, i) => (
        <li key={x.id}>
          <div className="cab-punto"><h2>{t("arg.afirmacion", { n: i + 1 })}</h2>
            {falta.sinEvidencia.has(x.id) && <span className="chip warnchip">{t("arg.sinEvidencia")}</span>}<span className="spacer" />
            <button type="button" className="icon" disabled={!i} title={t("at.subir")} aria-label={`${t("at.subir")}: ${t("arg.afirmacion", { n: i + 1 })}`} onClick={() => mover(i, -1)}><Icon name="up" /></button>
            <button type="button" className="icon" disabled={i === a.afirmaciones.length - 1} title={t("at.bajar")} aria-label={`${t("at.bajar")}: ${t("arg.afirmacion", { n: i + 1 })}`} onClick={() => mover(i, 1)}><Icon name="down" /></button>
            <button type="button" className="icon" title={t("his.borrar")} aria-label={`${t("his.borrar")}: ${t("arg.afirmacion", { n: i + 1 })}`} onClick={() => paso((y) => ({ ...y, afirmaciones: y.afirmaciones.filter((z) => z.id !== x.id) }))}><Icon name="close" /></button>
          </div>
          <textarea rows={2} aria-label={t("arg.afirmacion", { n: i + 1 })} placeholder={t("arg.afirmacion.ph")} value={x.texto} onChange={(e) => poner(una(x.id, (y) => ({ ...y, texto: e.target.value })))} />
          <div className="row">{donde(t("arg.afirmacion", { n: i + 1 }), x.lugar, (lugar) => poner(una(x.id, (y) => ({ ...y, lugar }))))}</div>
          <ul>{x.puntos.map((k) => (
            <li key={k.id} className={k.tipo}>
              <div className="cab-punto"><h3>{t(`arg.${k.tipo}`)}</h3>{falta.sinFuente.has(k.id) && <span className="chip warnchip">{t("arg.sinFuente")}</span>}<span className="spacer" />
                <button type="button" className="icon" title={t("his.borrar")} aria-label={`${t("his.borrar")}: ${t(`arg.${k.tipo}`)} ${k.texto.slice(0, 40)}`} onClick={() => paso(una(x.id, (y) => ({ ...y, puntos: y.puntos.filter((z) => z.id !== k.id) })))}><Icon name="close" /></button></div>
              <textarea rows={2} aria-label={t(`arg.${k.tipo}`)} placeholder={t(`arg.${k.tipo}.ph`)} value={k.texto} onChange={(e) => punto(x.id, k.id, { texto: e.target.value })} />
              <div className="row">
                {k.tipo === "evidencia" && <>
                  <label className="fld">{t("arg.fuente")}<select value={k.fuenteId ?? ""} onChange={(e) => punto(x.id, k.id, { fuenteId: e.target.value || undefined })}>
                    <option value="">—</option>
                    {fuentes.map((f) => <option key={f.id} value={f.id}>{[resumenDe(f), f.titulo].filter(Boolean).join(" · ") || t("fu.sinTitulo")}</option>)}
                    {k.fuenteId && !fuentes.some((f) => f.id === k.fuenteId) && <option value={k.fuenteId}>{t("arg.fuenteBorrada")}</option>}
                  </select></label>
                  {fuentes.some((f) => f.id === k.fuenteId) && <><label className="fld">{t("arg.pagina")}<input className="corto" value={k.pagina ?? ""} onChange={(e) => punto(x.id, k.id, { pagina: e.target.value || undefined })} /></label>
                    <button type="button" className="link" onClick={() => onFuente(k.fuenteId!)}>{t("arg.verFuente")}</button></>}
                </>}
                {donde(t(`arg.${k.tipo}`), k.lugar, (lugar) => punto(x.id, k.id, { lugar }))}
              </div>
            </li>
          ))}</ul>
          <div className="row">{TIPOS_PUNTO.map((k) => <button key={k} type="button" onClick={() => poner(una(x.id, (y) => ({ ...y, puntos: [...y.puntos, nuevoPunto(k)] })))}><Icon name="add" />{t(`arg.${k}`)}</button>)}</div>
        </li>
      ))}</ol>
      <button type="button" className="on" onClick={() => poner((y) => ({ ...y, afirmaciones: [...y.afirmaciones, nuevaAfirmacion()] }))}><Icon name="add" />{t("arg.nueva")}</button>
    </fieldset>
  );
}
// The place in the text: a chapter, or the words that the user selected there before the page opened.
function EnTexto({ de, lugar, caps, marcado, onChange, onAbrir }: { de: string; lugar?: Lugar; caps: Node[]; marcado?: Lugar; onChange: (l: Lugar | undefined) => void; onAbrir: PropsForma["onAbrir"] }) {
  const nombre = (l: Lugar) => { const c = caps.find((x) => x.id === l.cap)?.title ?? t("arg.capBorrado"); return l.cita ? `${c}: «${l.cita.length > 50 ? `${l.cita.slice(0, 50)}…` : l.cita}»` : c; };
  const cap = lugar && caps.find((x) => x.id === lugar.cap), util = marcado && caps.some((x) => x.id === marcado.cap) && !(lugar?.cap === marcado.cap && lugar.cita === marcado.cita) ? marcado : undefined;
  return (
    <>
      <label className="fld">{t("arg.lugar")}
        <select aria-label={`${t("arg.lugar")}: ${de}`} value={lugar ? (lugar.cita || !cap ? "*" : lugar.cap) : ""} onChange={(e) => { const v = e.target.value; if (v !== "*") onChange(v === "+" ? util : v ? { cap: v } : undefined); }}>
          <option value="">—</option>
          {lugar && (lugar.cita || !cap) && <option value="*">{nombre(lugar)}</option>}
          {util && <option value="+">{t("arg.marcado", { t: nombre(util) })}</option>}
          {caps.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
        </select>
      </label>
      {cap && <button type="button" className="link" onClick={() => onAbrir(cap.id, buscarLugar(cap.content, lugar!.cita))}>{t("arg.ir")}</button>}
    </>
  );
}

// ---------- Letters (FMT-04) ----------
function Correspondencia({ project, obra, cards, onAbrir }: PropsForma) {
  const crono = leerCrono(project.ext), cartas = useMemo(() => cartasDe(obra), [obra]), hilos = hilosDe(cartas, crono.calendario), antes = antesDeTiempo(cartas, crono.calendario);
  const ficha = (id: string) => cards.find((c) => c.id === id)?.name ?? t("esc.huerfana"), por = new Map(cartas.map((c) => [c.id, c])), sueltas = cartas.filter((c) => !c.de || !c.para);
  if (!cartas.length) return <Empty icon="pen" text={t("car.vacia")} />;
  const fila = (c: Carta) => {
    const o = c.responde ? por.get(c.responde) : undefined, mal = antes.get(c.id);
    return (
      <li key={c.id}><button type="button" className="fila-abre" onClick={() => onAbrir(c.id)}>
        <span><strong>{c.titulo}</strong>
          <small className="muted">{[c.de && c.para && t("car.deA", { a: ficha(c.de), b: ficha(c.para) }), c.lugar && ficha(c.lugar), c.fecha ? textoFecha(c.fecha, getLang(), crono) : t("car.sinFecha"), c.responde && (o ? t("car.aCarta", { t: o.titulo }) : t("car.borrada"))].filter(Boolean).join(" · ")}</small></span>
        {mal && <span className="chip warnchip">{t("car.antes", { t: mal.titulo, f: textoFecha(mal.fecha!, getLang(), crono) })}</span>}
      </button></li>
    );
  };
  const seccion = (titulo: ReactNode, l: Carta[], ayuda?: string, clave?: string) => <section key={clave}><h2>{titulo} <span className="muted">{l.length}</span></h2>{ayuda && <p className="muted">{ayuda}</p>}<ol className="lista-filas">{l.map(fila)}</ol></section>;
  return (
    <>
      {hilos.map((h) => seccion(t("car.pareja", { a: ficha(h.pareja[0]), b: ficha(h.pareja[1]) }), h.cartas, undefined, h.pareja.join()))}
      {sueltas.length > 0 && seccion(t("car.sueltas"), sueltas, t("car.sueltas.d"))}
    </>
  );
}

// ---------- Short story (FMT-06) ----------
function Convocatorias({ project, obra, lectura, setProject, onAbrir }: PropsForma) {
  const c = leerConvocatoria(project.ext, obra.id), en = getLang() === "en", poner = (x: Parameters<typeof ponerConvocatoria>[2]) => setProject((p) => ponerConvocatoria(p, obra.id, x));
  const piezas = useMemo(() => piezasDe(obra), [obra]), total = totalWords(obra), momentos = repartoDe(piezas, c, en), { minimo = 0, maximo = 0 } = c, meta = maximo || minimo;
  const estado = maximo && total > maximo ? t("cue.sobran", { n: n(total - maximo) }) : minimo && total < minimo ? t("cue.faltan", { n: n(minimo - total) }) : maximo ? t("cue.quedan", { n: n(maximo - total) }) : "";
  return (
    <fieldset className="lisa" disabled={lectura}>
      <div className="row">
        <label className="fld">{t("cue.minimo")}<input type="number" min={0} placeholder="0" value={minimo || ""} onChange={(e) => poner({ minimo: entero(e.target.value) })} /></label>
        <label className="fld">{t("cue.maximo")}<input type="number" min={0} placeholder="0" value={maximo || ""} onChange={(e) => poner({ maximo: entero(e.target.value) })} /></label>
      </div>
      {minimo > maximo && maximo > 0 && <p className="warn" role="status">{t("cue.alReves")}</p>}
      <div className="row extension">{meta ? <><progress value={Math.min(total, meta)} max={meta} aria-label={t("tab.convocatoria")} /><span>{t("cue.van", { n: n(total), t: n(meta) })}</span></> : <span>{t("words.n", { n: n(total) })}</span>}
        {estado && <span role="status" className={(maximo && total > maximo) || total < minimo ? "warn" : "muted"}>{estado}</span>}</div>
      <section>
        <div className="row"><h2>{t("cue.partes")}</h2><span className="spacer" /><label className="fld">{t("cue.plantilla")}<select value={c.plantilla} onChange={(e) => poner({ plantilla: e.target.value as IdPlantilla, partes: {} })}>{IDS_PLANTILLA.map((k) => <option key={k} value={k}>{PLANTILLAS[k][en ? "en" : "es"]}</option>)}</select></label></div>
        <table className="tabla-forma"><thead><tr><th scope="col">{t("cue.momento")}</th><th scope="col">{t("cue.previsto")}</th><th scope="col">{t("cue.real")}</th><th scope="col">{t("cue.palabras")}</th></tr></thead>
          <tbody>{momentos.map((m) => <tr key={m.nombre}><th scope="row">{m.nombre}</th><td>{m.previsto} %</td><td><progress value={m.real} max={100} aria-hidden="true" /> {m.real} %</td><td>{n(m.palabras)}{meta ? <span className="muted"> {t("cue.deUnas", { n: n(Math.round((meta * m.previsto) / 100)) })}</span> : null}</td></tr>)}</tbody></table>
      </section>
      {piezas.length > 0 && <section><h2>{t("cue.piezas")}</h2><p className="muted">{t("cue.piezas.d")}</p>
        <ul className="lista-filas piezas">{piezas.map((x) => (
          <li key={x.id} className="row"><button type="button" className="linklike" onClick={() => onAbrir(x.abrir)}>{x.titulo}</button><span className="muted">{t("words.n", { n: n(x.palabras) })}</span><span className="spacer" />
            <select aria-label={t("cue.va", { t: x.titulo })} value={momentos.findIndex((m) => m.piezas.includes(x))} onChange={(e) => poner({ partes: { ...c.partes, [x.id]: Number(e.target.value) } })}>{momentos.map((m, i) => <option key={i} value={i}>{m.nombre}</option>)}</select></li>
        ))}</ul></section>}
    </fieldset>
  );
}
