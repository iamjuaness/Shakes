// The page «Cronología» (CRO-01): the scenes, the events of Story and the facts of the world, in three views of the same data.
import { useMemo, useRef, useState } from "react";
import { CampoFecha } from "./CampoFecha";
import { guardar } from "./comun/guardar";
import { TIPOS, aMarkdown, enOrden, eraDe, fechaDe, leerCrono, ponerCrono, porEra, rangoEra, sucesos, type Era, type Hecho, type Suceso } from "./cronologia";
import { confirmAsk } from "./dialog";
import { diaSemana, diasDe, mesesDe, nombreMes, nombresSemana, porFecha, textoAño, textoFecha, type Calendario, type FechaMundo } from "./fecha";
import { desordenadas, diariosDe, fechaDelTitulo, huecos } from "./formas/diario";
import { getLang, t } from "./i18n";
import { leerHistoria } from "./relato";
import { leerViajes, type Viaje } from "./reglas";
import { cambiarEscena, tramoDe } from "./tramos";
import { update, type Card, type Node, type Project } from "./tree";
import { Icon } from "./ui/Icon";
import { Empty } from "./ui/States";
import { Tabs } from "./ui/Tabs";

type Vista = "lista" | "mes" | "eras";
interface Props { project: Project; book: Node; cards: Card[]; setProject: (f: (p: Project) => Project) => void; onEscena: (id: string) => void; onAviso: (m: string) => void }

export function Cronologia({ project, book, cards, setProject, onEscena, onAviso }: Props) {
  const [vista, setVista] = useState<Vista>("lista"), [lectura, setLectura] = useState(false); // lectura: the order of the book
  const [ocultos, setOcultos] = useState<string[]>([]), [editado, setEditado] = useState(""); // the row that is open
  const [nuevo, setNuevo] = useState(""), [cuando, setCuando] = useState<FechaMundo>();
  const crono = leerCrono(project.ext), { calendario } = crono, lang = getLang();
  const poner = (f: (c: ReturnType<typeof leerCrono>) => Partial<typeof crono>) => setProject((p) => ponerCrono(p, f(leerCrono(p.ext))));
  const hecho = (id: string, x: Partial<Hecho>) => poner((c) => ({ hechos: c.hechos.map((h) => (h.id === id ? { ...h, ...x } : h)) }));

  const todos = sucesos(book, project.ext), lista = todos.filter((s) => !ocultos.includes(s.tipo)), clave = (s: Suceso) => s.tipo + s.id;
  // The rows stay in their place while the user changes a date: the field would lose the focus. `fijas`: the dates from before.
  const fijas = useRef(new Map<string, FechaMundo | undefined>()), reales = new Map(todos.map((s) => [clave(s), s]));
  if (!editado) fijas.current = new Map(todos.map((s) => [clave(s), s.fecha]));
  const puestos = lista.map((s) => (fijas.current.has(clave(s)) ? { ...s, fecha: fijas.current.get(clave(s)) } : s));
  const vistos = vista === "lista" && lectura ? puestos : enOrden(puestos, calendario);

  // A diary (FMT-04): the days without an entry, the entries that are out of order, and the ones that have their date only in the title.
  const diario = useMemo(() => {
    const ds = diariosDe(book), l = project.lang || lang;
    return { mal: new Set(ds.flatMap((d) => [...desordenadas(d, calendario)])), huecos: new Map(ds.flatMap((d) => [...huecos(d, calendario)])), titulos: calendario ? [] : ds.flat().flatMap((e) => { const f = !e.fecha && fechaDelTitulo(e.titulo, l); return f ? [{ id: e.id, f }] : []; }) };
  }, [book, project.lang, lang, calendario]);
  const deTitulos = () => setProject((p) => diario.titulos.reduce((q, { id, f }) => { const x = tramoDe(q.book, id); return x && !x.datos?.fecha ? { ...q, book: update(q.book, x.capId, (c) => cambiarEscena(c, { fecha: f }, x.id)) } : q; }, p));

  function fechar(s: Suceso, f: FechaMundo | undefined) {
    if (s.tipo === "hecho") { if (f) hecho(s.id, { mes: undefined, dia: undefined, hora: undefined, ...f }); return; } // a fact always has a date
    if (s.tipo === "evento") return setProject((p) => { const h = leerHistoria(p.ext); return { ...p, ext: { ...p.ext, historia: { ...h, eventos: h.eventos.map((e) => (e.id === s.id ? { ...e, fecha: f } : e)) } } }; });
    setProject((p) => { const x = tramoDe(p.book, s.id); return x ? { ...p, book: update(p.book, x.capId, (n) => cambiarEscena(n, { fecha: f }, x.id)) } : p; });
  }
  const crear = () => {
    if (!nuevo.trim() || !cuando) return;
    poner((c) => ({ hechos: [...c.hechos, { ...cuando, id: crypto.randomUUID(), titulo: nuevo.trim(), texto: "", fichas: [] }] }));
    setNuevo("");
  };

  const fila = (puesto: Suceso) => {
    const s = reales.get(clave(puesto))!, abierta = editado === clave(s), h = s.tipo === "hecho" ? crono.hechos.find((x) => x.id === s.id) : undefined;
    return (
      <li key={clave(s)} className={`tl-${s.tipo}`}>
        <div className="tl-row">
          {s.tipo === "escena" ? <button className="linklike" onClick={() => onEscena(s.id)}>{s.titulo}</button> : <span className="tl-titulo">{s.titulo}</span>}
          {diario.mal.has(s.id) && <span className="chip warnchip" title={t("dia.mal")}>{t("dia.orden")}</span>}
          <button className="tl-fecha" aria-expanded={abierta} aria-label={t("tl.dateOf", { t: s.titulo }) + (s.fecha ? `: ${textoFecha(s.fecha, lang, crono)}` : "")} onClick={() => setEditado(abierta ? "" : clave(s))}>{s.fecha ? textoFecha(s.fecha, lang, crono) : t("cro.poner")}</button>
        </div>
        {!abierta && !lectura && diario.huecos.has(s.id) && <p className="tl-hueco">{t("dia.hueco", { n: diario.huecos.get(s.id)! })}</p>}
        {!abierta && s.detalle?.trim() && <p className="tl-detalle">{s.detalle}</p>}
        {!abierta && s.tipo === "evento" && s.escenaId && tramoDe(book, s.escenaId) && <button className="link" onClick={() => onEscena(s.escenaId!)}>{todos.find((x) => x.tipo === "escena" && x.id === s.escenaId)?.titulo ?? t("his.escena")}</button>}
        {abierta && (
          <div className="tl-editar">
            {h && <input aria-label={t("cro.hecho")} value={h.titulo} onChange={(e) => hecho(h.id, { titulo: e.target.value })} />}
            <CampoFecha valor={s.fecha} calendario={calendario} nombre={t("tl.dateOf", { t: s.titulo })} onChange={(f) => fechar(s, f)} />
            {h && <>
              <textarea rows={2} aria-label={t("cro.detalles")} placeholder={t("cro.detalles")} value={h.texto} onChange={(e) => hecho(h.id, { texto: e.target.value })} />
              <div className="chips">
                {h.fichas.map((id) => { const c = cards.find((x) => x.id === id); return c && <button key={id} className="chip" title={t("cro.quitarFicha")} onClick={() => hecho(h.id, { fichas: h.fichas.filter((x) => x !== id) })}>{c.name} ×</button>; })}
                {cards.length > h.fichas.length && <select aria-label={t("cro.ficha")} value="" onChange={(e) => e.target.value && hecho(h.id, { fichas: [...h.fichas, e.target.value] })}>
                  <option value="">+ {t("cro.ficha")}</option>
                  {cards.filter((c) => !h.fichas.includes(c.id)).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>}
              </div>
            </>}
            <div className="row">
              <button className="on" onClick={() => setEditado("")}>{t("cro.listo")}</button>
              {h && <button className="danger" onClick={async () => { if (await confirmAsk(t("cro.quitarAsk", { t: h.titulo }), t("his.borrar"))) { setEditado(""); poner((c) => ({ hechos: c.hechos.filter((x) => x.id !== h.id) })); } }}>{t("his.borrar")}</button>}
              {!h && s.fecha && <button onClick={() => { fechar(s, undefined); setEditado(""); }}>{t("cro.sinFecha")}</button>}
            </div>
          </div>
        )}
      </li>
    );
  };
  const filas = (l: Suceso[]) => <ol className="timeline">{l.map(fila)}</ol>;
  const sueltos = vistos.filter((s) => !s.fecha), datados = vistos.filter((s) => s.fecha), conFecha = lista.filter((s) => s.fecha);

  return (
    <div className="panel cronologia">
      <div className="row">
        <Tabs className="segmented" label={t("cro.vista")} value={vista} onChange={(v) => { setEditado(""); setVista(v as Vista); }} items={(["lista", "mes", "eras"] as const).map((id) => ({ id, label: t(`cro.${id}`) }))} />
        {vista === "lista" && <label className="fld">{t("tl.orden")} <select value={lectura ? "narr" : "chrono"} onChange={(e) => { setEditado(""); setLectura(e.target.value === "narr"); }}><option value="chrono">{t("tl.chrono")}</option><option value="narr">{t("tl.narr")}</option></select></label>}
        {TIPOS.map((k) => <label key={k} className="check"><input type="checkbox" checked={!ocultos.includes(k)} onChange={() => setOcultos((o) => (o.includes(k) ? o.filter((x) => x !== k) : [...o, k]))} />{t(`cro.v.${k}`)}</label>)}
        <span className="spacer" />
        {conFecha.length > 0 && <button onClick={async () => { const n = await guardar(`${book.title} - ${t("tab.timeline")}.md`, aMarkdown(t("tab.timeline"), lista, crono, lang, (id) => cards.find((c) => c.id === id)?.name), "text/markdown"); if (n) onAviso(t("cro.guardado", { n })); }}>{t("cro.md")}</button>}
      </div>
      <form className="nuevo" onSubmit={(e) => { e.preventDefault(); crear(); }}>
        <input value={nuevo} placeholder={t("cro.nuevo")} aria-label={t("cro.nuevo")} onChange={(e) => setNuevo(e.target.value)} />
        <CampoFecha valor={cuando} onChange={setCuando} calendario={calendario} nombre={t("cro.cuando")} />
        <button disabled={!nuevo.trim() || !cuando}>{t("his.anadir")}</button>
      </form>

      {diario.titulos.length > 0 && <p className="row"><span className="muted">{t("dia.titulos", { n: diario.titulos.length })}</span><button onClick={deTitulos}>{t("dia.titulos.usar")}</button></p>}
      {!vistos.length ? <Empty icon="clock" text={t("tl.vacia")} />
        : vista === "mes" ? <Mes lista={conFecha} crono={crono} onEscena={onEscena} />
        : vista === "lista" && lectura ? filas(vistos)
        : <>
          {vista === "eras" ? porEra(datados, crono.eras).map((g, i) => (
            <section key={(g.era?.id ?? "") + i} className="era"><h2>{g.era ? <>{g.era.nombre} <span className="muted">{rangoEra(g.era, crono)}</span></> : t("cro.fuera")}</h2>{filas(g.lista)}</section>
          )) : filas(datados)}
          {sueltos.length > 0 && <section><h2>{t("cro.sin")}</h2>{filas(sueltos)}</section>}
        </>}

      <Eras eras={crono.eras} onChange={(eras) => poner(() => ({ eras }))} abiertas={vista === "eras"} />
      <Viajes viajes={leerViajes(project.ext)} lugares={cards.filter((c) => c.type === "place")} onChange={(viajes) => setProject((p) => ({ ...p, ext: { ...p.ext, viajes } }))} />
      <Ajustes crono={crono} onChange={(x) => poner(() => x)} />
    </div>
  );
}

// One month. What has only the month is above the days.
function Mes({ lista, crono, onEscena }: { lista: Suceso[]; crono: ReturnType<typeof leerCrono>; onEscena: (id: string) => void }) {
  const c = crono.calendario, lang = getLang(), hoy = new Date();
  const [en, setEn] = useState<{ año: number; mes: number }>(() => { const f = lista.find((s) => s.fecha!.mes)?.fecha ?? lista[0]?.fecha; return { año: f?.año ?? hoy.getFullYear(), mes: Math.min(f?.mes ?? 1, mesesDe(c)) }; });
  const total = mesesDe(c), semana = nombresSemana(lang, c), ancho = Math.max(1, semana.length);
  const ir = (d: number) => setEn(({ año, mes }) => (mes + d < 1 ? { año: año - 1, mes: total } : mes + d > total ? { año: año + 1, mes: 1 } : { año, mes: mes + d }));
  const delMes = lista.filter((s) => s.fecha!.año === en.año && s.fecha!.mes === en.mes), sinDia = delMes.filter((s) => !s.fecha!.dia), era = eraDe(en.año, crono.eras);
  const otro = (d: 1 | -1) => { // the next month that has something
    const l = lista.filter((s) => s.fecha!.mes).map((s) => fechaDe({ año: s.fecha!.año, mes: s.fecha!.mes })).filter((f) => Math.sign(porFecha(f, en, c)) === d).sort((a, b) => d * porFecha(a, b, c));
    return l[0] as { año: number; mes: number } | undefined;
  };
  const cosa = (s: Suceso) => (s.escenaId ? <button key={s.tipo + s.id} className={`chip tl-${s.tipo}`} onClick={() => onEscena(s.escenaId!)}>{s.titulo}</button> : <span key={s.tipo + s.id} className={`chip tl-${s.tipo}`} title={s.detalle}>{s.titulo}</span>);
  return (
    <section aria-label={t("cro.mes")}>
      <div className="row">
        <button className="icon" aria-label={t("cro.mesAnt")} title={t("cro.mesAnt")} onClick={() => ir(-1)}><Icon name="back" /></button>
        <h2 aria-live="polite">{nombreMes(en.mes, lang, c)} {textoAño(en.año, crono)}</h2>
        <button className="icon" aria-label={t("cro.mesSig")} title={t("cro.mesSig")} onClick={() => ir(1)}><Icon name="forward" /></button>
        {era && <span className="muted">{era.nombre}</span>}
        <span className="spacer" />
        {([-1, 1] as const).map((d) => { const x = otro(d); return <button key={d} disabled={!x} onClick={() => x && setEn(x)}>{t(d < 0 ? "cro.antes" : "cro.despues")}</button>; })}
      </div>
      {sinDia.length > 0 && <p className="chips"><span className="muted">{t("cro.sinDia")}</span>{sinDia.map(cosa)}</p>}
      <div className="tabla"><div className="cal" style={{ gridTemplateColumns: `repeat(${ancho}, minmax(5.5rem, 1fr))` }}>
        {semana.map((d, i) => <b key={i} className="muted">{d}</b>)}
        {Array.from({ length: semana.length ? diaSemana({ ...en, dia: 1 }, c) : 0 }, (_, i) => <div key={"v" + i} />)}
        {Array.from({ length: diasDe(en.año, en.mes, c) }, (_, i) => <div key={i} className="day" title={textoFecha({ ...en, dia: i + 1 }, lang, crono)}>{i + 1}{delMes.filter((s) => s.fecha!.dia === i + 1).map(cosa)}</div>)}
      </div></div>
    </section>
  );
}

const entero = (s: string) => { const n = Math.trunc(Number(s)); return Number.isFinite(n) ? n : 0; };
function Eras({ eras, onChange, abiertas }: { eras: Era[]; onChange: (e: Era[]) => void; abiertas: boolean }) {
  const era = (id: string, x: Partial<Era>) => onChange(eras.map((e) => (e.id === id ? { ...e, ...x } : e)));
  return (
    <details key={String(abiertas)} open={abiertas} className="preg">
      <summary>{t("cro.eras")} <span className="muted">{eras.length || ""}</span></summary>
      <p className="muted">{t("cro.eras.ayuda")}</p>
      {eras.map((e) => (
        <div key={e.id} className="row">
          <input className="grow" aria-label={t("cro.era.nombre")} value={e.nombre} onChange={(x) => era(e.id, { nombre: x.target.value })} />
          <label className="fld">{t("cro.era.desde")}<input type="number" value={e.desde} onChange={(x) => era(e.id, { desde: entero(x.target.value) })} /></label>
          <label className="fld">{t("cro.era.hasta")}<input type="number" placeholder="…" value={e.hasta ?? ""} onChange={(x) => era(e.id, { hasta: x.target.value === "" ? undefined : entero(x.target.value) })} /></label>
          <button className="icon" aria-label={`${t("his.borrar")}: ${e.nombre}`} title={t("his.borrar")} onClick={() => onChange(eras.filter((y) => y.id !== e.id))}><Icon name="close" /></button>
        </div>
      ))}
      <button onClick={() => onChange([...eras, { id: crypto.randomUUID(), nombre: t("cro.era.nueva"), desde: eras.length ? Math.max(...eras.map((x) => x.hasta ?? x.desde)) + 1 : 0 }])}>{t("cro.era.anadir")}</button>
    </details>
  );
}

// The hours between two places (CON-011).
function Viajes({ viajes, lugares, onChange }: { viajes: Viaje[]; lugares: Card[]; onChange: (v: Viaje[]) => void }) {
  const poner = (id: string, x: Partial<Viaje>) => onChange(viajes.map((v) => (v.id === id ? { ...v, ...x } : v))), nombre = (id: string) => lugares.find((c) => c.id === id)?.name ?? "—";
  const lugar = (v: Viaje, que: "de" | "a") => (
    <label className="fld">{t(`cro.viaje.${que}`)}<select value={v[que]} onChange={(e) => poner(v.id, { [que]: e.target.value })}>
      <option value="">—</option>{lugares.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}{v[que] && !lugares.some((c) => c.id === v[que]) && <option value={v[que]}>{t("esc.huerfana")}</option>}
    </select></label>
  );
  return (
    <details className="preg">
      <summary>{t("cro.viajes")} <span className="muted">{viajes.length || ""}</span></summary>
      <p className="muted">{t("cro.viajes.ayuda")}</p>
      {viajes.map((v) => (
        <div key={v.id} className="row">
          {lugar(v, "de")}{lugar(v, "a")}
          <label className="fld">{t("cro.viaje.horas")}<input type="number" min={0} step="any" value={v.horas || ""} onChange={(e) => poner(v.id, { horas: Math.max(0, Number(e.target.value) || 0) })} /></label>
          <button className="icon" aria-label={`${t("his.borrar")}: ${nombre(v.de)} – ${nombre(v.a)}`} title={t("his.borrar")} onClick={() => onChange(viajes.filter((x) => x.id !== v.id))}><Icon name="close" /></button>
        </div>
      ))}
      {lugares.length < 2 ? <p className="muted">{t("cro.viajes.sin")}</p> : <button onClick={() => onChange([...viajes, { id: crypto.randomUUID(), de: lugares[0].id, a: lugares[1].id, horas: 0 }])}>{t("cro.viaje.anadir")}</button>}
    </details>
  );
}

// The names of the years and the calendar of the world. Without a calendar of its own, the project uses the Gregorian one.
function Ajustes({ crono, onChange }: { crono: ReturnType<typeof leerCrono>; onChange: (x: Partial<ReturnType<typeof leerCrono>>) => void }) {
  const c = crono.calendario, lang = getLang(), poner = (x: Partial<Calendario>) => onChange({ calendario: { ...c!, ...x } });
  const mes = (i: number, x: Partial<Calendario["meses"][number]>) => poner({ meses: c!.meses.map((m, k) => (k === i ? { ...m, ...x } : m)) });
  const propio = () => onChange({ calendario: { nombre: t("cro.cal.nuevo"), meses: Array.from({ length: 12 }, (_, i) => ({ nombre: nombreMes(i + 1, lang), dias: diasDe(2001, i + 1) })), semana: nombresSemana(lang) } });
  return (
    <details className="preg">
      <summary>{t("cro.cal")} <span className="muted">{c?.nombre || t("cro.cal.greg")}</span></summary>
      <div className="row">
        <label className="fld">{t("cro.cal.antes")}<input value={crono.antes} placeholder={t("cro.cal.ac")} onChange={(e) => onChange({ antes: e.target.value })} /></label>
        <label className="fld">{t("cro.cal.despues")}<input value={crono.despues} placeholder={t("cro.cal.dc")} onChange={(e) => onChange({ despues: e.target.value })} /></label>
      </div>
      {!c ? <><p className="muted">{t("cro.cal.ayuda")}</p><button onClick={propio}>{t("cro.cal.crear")}</button></> : <>
        <div className="row">
          <label className="fld">{t("cro.cal.nombre")}<input value={c.nombre} onChange={(e) => poner({ nombre: e.target.value })} /></label>
          <label className="fld">{t("cro.cal.semana")}<input className="grow" defaultValue={c.semana.join(", ")} onBlur={(e) => poner({ semana: e.target.value.split(",").map((x) => x.trim()).filter(Boolean) })} /></label>
        </div>
        <ol className="meses">{c.meses.map((m, i) => (
          <li key={i} className="row">
            <input aria-label={t("cro.cal.mes", { n: i + 1 })} value={m.nombre} onChange={(e) => mes(i, { nombre: e.target.value })} />
            <label className="fld">{t("cro.cal.dias")}<input type="number" min={1} max={999} value={m.dias} onChange={(e) => mes(i, { dias: Math.min(999, Math.max(1, entero(e.target.value))) })} /></label>
            <button className="icon" disabled={c.meses.length < 2} aria-label={`${t("his.borrar")}: ${m.nombre}`} title={t("his.borrar")} onClick={() => poner({ meses: c.meses.filter((_, k) => k !== i) })}><Icon name="close" /></button>
          </li>
        ))}</ol>
        <div className="row">
          <button onClick={() => poner({ meses: [...c.meses, { nombre: t("cro.cal.mes", { n: c.meses.length + 1 }), dias: 30 }] })}>{t("cro.cal.anadir")}</button>
          <button onClick={async () => { if (await confirmAsk(t("cro.cal.quitarAsk", { n: c!.nombre }), t("cro.cal.quitar"))) onChange({ calendario: undefined }); }}>{t("cro.cal.quitar")}</button>
        </div>
        <p className="muted">{t("cro.cal.bisiesto")}</p>
      </>}
    </details>
  );
}
