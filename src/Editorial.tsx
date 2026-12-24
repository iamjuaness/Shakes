// The page «Revisión editorial» (UNI-06): the report, the corrections, the voices, the plan, the rules and the style sheet of a work.
// The analysis runs in a Worker (REN-07). Only the user changes the text, with a button.
import { useDeferredValue, useEffect, useMemo, useState, type ReactNode } from "react";
import type { ParteRevision } from "./analisis";
import { editar } from "./bloques";
import type { Lugar } from "./Buscar";
import { ask, confirmAsk } from "./dialog";
import { HojaEstilo } from "./HojaEstilo";
import { getLang, t, type Key } from "./i18n";
import { cargarLengua, type Lengua } from "./lengua/idiomas";
import type { voces as calcularVoces } from "./lengua/narracion";
import { avisos, formulaDe, type Metricas, type Reparto } from "./metricas";
import { GRAVEDADES, INTEGRADOS, PASADAS, alternar, borrarPerfil, claveDe, crearPerfil, elegirPerfil, gravedadDe, ignorar, leerEditorial, reglasDe, seguras, texto, visibles, type Ambito, type Editorial, type Gravedad, type HallazgoEd, type Pasada, type ReglaEd } from "./pasadas";
import { PLAN } from "./plan";
import { scenes, snapshot, update, type Card, type Node, type Project } from "./tree";
import { Icon } from "./ui/Icon";
import { Menu } from "./ui/Menu";
import { Empty, Failure, Loading, Progress } from "./ui/States";
import { Tabs } from "./ui/Tabs";
import { useAnalisis } from "./useAnalisis";
import { altasDe } from "./useOperaciones";
import type { Datos } from "./useProyecto";
import { conRevisiones } from "./cambios";

export const VISTAS_ED = ["informe", "correcciones", "voces", "plan", "reglas", "hoja"] as const;
export type VistaEd = (typeof VISTAS_ED)[number];
type Voces = ReturnType<typeof calcularVoces>;
type Visto = HallazgoEd & { gravedad: Gravedad };
const POR_PAGINA = 30;

// Puts the fixes of a chapter in its text. A fix whose text is not there any more changes nothing.
function corregir(p: Project, porCap: Map<string, { h: HallazgoEd; por: string }[]>): { p: Project; n: number } {
  const { altas, marca } = altasDe(p.book.meta?.author);
  let n = 0;
  const book = [...porCap].reduce((b, [id, lista]) => update(b, id, (cap) => {
    const [content, hechos] = editar(cap.content ?? "", (b, k) => lista.flatMap(({ h, por }) => (h.bloque === k && b.texto.slice(h.from, h.to).slice(0, 200) === h.cita ? [{ ini: h.from, fin: h.to, por }] : [])), p.ext?.registrar ? marca : undefined);
    n += hechos;
    return hechos ? { ...cap, content } : cap;
  }), p.book);
  return { p: n ? conRevisiones({ ...p, book }, altas) : p, n };
}

export function EditorialPanel({ project, obra, lang, cards, setProject, estructura, vista, onVista, onOpen, onAviso }: {
  project: Project; obra: Node; lang: string; cards: Card[]; setProject: Datos["setProject"]; estructura: Datos["estructura"];
  vista: VistaEd; onVista: (v: VistaEd) => void; onOpen: (id: string, lugar?: Lugar) => void; onAviso: (m: string) => void;
}) {
  const cfg = useMemo(() => leerEditorial(project.ext), [project.ext?.editorial]); // eslint-disable-line react-hooks/exhaustive-deps
  const onCfg = (f: (e: Editorial) => Editorial) => setProject((p) => ({ ...p, ext: { ...p.ext, editorial: f(leerEditorial(p.ext)) } }));
  const libro = useDeferredValue(obra), en = getLang() === "en", tipografia = project.ext?.tipografia;
  const [lengua, setLengua] = useState<Lengua | null>(null);
  useEffect(() => { let vivo = true; void cargarLengua(lang).then((l) => { if (vivo) setLengua(l); }); return () => { vivo = false; }; }, [lang]);
  // The Worker only needs the names of the characters.
  const nombres = JSON.stringify(cards.filter((c) => c.type === "character").map((c) => ({ id: c.id, type: c.type, name: c.name, alias: c.alias, notes: "" })));
  const datos = useMemo(() => ({ lang, cards: JSON.parse(nombres) as Card[], grafias: cfg.grafias, numeros: cfg.numeros, tipografia }), [lang, nombres, cfg.grafias, cfg.numeros, tipografia]);
  const conRevision = vista === "informe" || vista === "correcciones", conMetricas = vista === "informe" || vista === "voces";
  const rev = useAnalisis<ParteRevision, ParteRevision>("revision", libro, datos, conRevision), met = useAnalisis<Metricas, Voces>("metricas", libro, datos, conMetricas);
  const caps = useMemo(() => scenes(libro).map(({ scene, path }) => ({ id: scene.id, titulo: path ? `${path} › ${scene.title}` : scene.title })), [libro]);
  const reglas = useMemo(() => new Map((lengua ? reglasDe(lengua) : []).map((r) => [r.id, r])), [lengua]);
  const [hechas, setHechas] = useState<ReadonlySet<HallazgoEd>>(new Set()); // what the user corrected, until the chapter comes back from the Worker
  const crudos = useMemo(() => [...(rev.libro?.hallazgos ?? []), ...caps.flatMap((c) => rev.caps.get(c.id)?.hallazgos ?? [])].filter((h) => !hechas.has(h)), [rev, caps, hechas]);
  const todos = useMemo(() => visibles(crudos, reglas, cfg), [crudos, reglas, cfg]);
  const [filtro, setFiltro] = useState<Filtro>({ pasada: "", regla: "", cap: "", gravedad: "" });
  const filtrar = (f: Partial<Filtro>) => { setFiltro({ pasada: "", regla: "", cap: "", gravedad: "", ...f }); onVista("correcciones"); };

  const aplicar = (lista: { h: Visto; por: string }[], copia?: string) => {
    const porCap = new Map<string, { h: HallazgoEd; por: string }[]>(), claves = new Set(lista.map((x) => x.h.clave));
    for (const x of lista) porCap.set(x.h.escenaId, [...(porCap.get(x.h.escenaId) ?? []), x]);
    let n = 0;
    estructura(t("ed.corregir"), (p) => { const r = corregir(copia ? snapshot(p, copia, true) : p, porCap); n = r.n; return n ? r.p : p; });
    if (!n) return onAviso(t("ed.cambiado"));
    setHechas((v) => new Set([...[...v].filter((h) => crudos.includes(h)), ...crudos.filter((h) => claves.has(h.clave))]));
    if (copia) onAviso(t("ed.seguras.hecho", { n }));
  };
  async function todas(lista: Visto[]) {
    if (await confirmAsk(t("ed.seguras.ask", { n: lista.length, c: new Set(lista.map((h) => h.escenaId)).size }))) aplicar(lista.map((h) => ({ h, por: h.sug![0] })), t("ed.seguras.antes"));
  }
  const usado = vista === "voces" ? met : rev;

  return (
    <div className="panel editorial">
      <Tabs className="seg" label={t("ed.vista")} value={vista} onChange={(v) => onVista(v as VistaEd)} items={VISTAS_ED.map((v) => ({ id: v, label: v === "hoja" ? t("est.titulo") : t(`ed.v.${v}`) }))} />
      {conRevision && <Perfil cfg={cfg} onCfg={onCfg} />}
      {(conRevision || vista === "reglas") && lengua && (!lengua.idioma ? <p className="muted">{t("ed.sinIdioma")}</p> : !lengua.completa && <p className="warn">{t("ed.sinLexico")}</p>)}
      {(conRevision || conMetricas) && (usado.error ? <Failure text={t("ed.fallo", { e: usado.error })} onRetry={usado.reintentar} />
        : !usado.listo && <Progress text={t("ed.analizando", { n: usado.hechos, de: usado.total })} value={usado.hechos} max={usado.total} />)}
      {vista === "informe" && <Informe caps={caps} metricas={met.caps} todos={todos} reglas={reglas} lang={lang} en={en} onFiltrar={filtrar} onOpen={onOpen} />}
      {vista === "correcciones" && <Correcciones listo={rev.listo} caps={caps} todos={todos} reglas={reglas} en={en} filtro={filtro} setFiltro={setFiltro} cfg={cfg} onCfg={onCfg} onAplicar={(h, por) => aplicar([{ h, por }])} onTodas={(l) => void todas(l)} onOpen={onOpen} />}
      {vista === "voces" && met.libro && <VocesTabla r={met.libro} />}
      {vista === "plan" && <Plan obra={obra} cfg={cfg} onCfg={onCfg} en={en} ir={{ escenas: () => onVista("informe"), personajes: () => onVista("voces"), linea: () => filtrar({ pasada: "estilo" }), correccion: () => filtrar({ pasada: "correccion" }) }} />}
      {vista === "reglas" && (lengua ? <Reglas reglas={[...reglas.values()]} cfg={cfg} onCfg={onCfg} en={en} /> : <Loading text={t("w.loading")} />)}
      {vista === "hoja" && <HojaEstilo project={project} setProject={setProject} lang={lang} onAviso={onAviso} />}
    </div>
  );
}

// ---------- Profile ----------
const nombrePerfil = (cfg: Editorial, id: string) => cfg.perfil.propios.find((p) => p.id === id)?.nombre ?? t(`ed.perfil.${id}` as Key);
function Perfil({ cfg, onCfg, children }: { cfg: Editorial; onCfg: (f: (e: Editorial) => Editorial) => void; children?: ReactNode }) {
  const { actual, propios } = cfg.perfil;
  return (
    <div className="row ed-perfil">
      <label>{t("ed.perfil")} <select value={actual} onChange={(e) => { const id = e.target.value; onCfg((x) => elegirPerfil(x, id)); }}>{[...Object.keys(INTEGRADOS), ...propios.map((p) => p.id)].map((id) => <option key={id} value={id}>{nombrePerfil(cfg, id)}</option>)}</select></label>
      <span className="muted">{actual in INTEGRADOS ? t(`ed.perfil.${actual}.d` as Key) : t("ed.perfil.propio")}</span>
      {children}
    </div>
  );
}

// ---------- Report ----------
interface Cap { id: string; titulo: string }
const trio = (r: Reparto) => `${r.mediana} · ${r.p90} · ${r.max}`;
function Informe({ caps, metricas, todos, reglas, lang, en, onFiltrar, onOpen }: { caps: Cap[]; metricas: Map<string, Metricas>; todos: Visto[]; reglas: Map<string, ReglaEd>; lang: string; en: boolean; onFiltrar: (f: Partial<Filtro>) => void; onOpen: (id: string) => void }) {
  const formula = formulaDe(lang)?.nombre;
  const porPasada = useMemo(() => todos.reduce((n, h) => { const p = reglas.get(h.regla)!.pasada; return n.set(p, (n.get(p) ?? 0) + 1); }, new Map<Pasada, number>()), [todos, reglas]);
  const filas = useMemo(() => {
    const cuenta = new Map<string, { estilo: number; narrativa: number }>();
    for (const h of todos) {
      const r = reglas.get(h.regla)!, c = cuenta.get(h.escenaId) ?? { estilo: 0, narrativa: 0 };
      if (r.familia === "narrativa") c.narrativa++; else if (r.pasada === "estilo") c.estilo++;
      cuenta.set(h.escenaId, c);
    }
    const con = caps.flatMap((c) => { const m = metricas.get(c.id), n = cuenta.get(c.id), mil = (x = 0) => (m?.palabras ? Math.round((x * 1000) / m.palabras) : 0); return m ? [{ ...c, m, porMil: { estilo: mil(n?.estilo), narrativa: mil(n?.narrativa) } }] : []; });
    const mirar = avisos(con);
    return con.map((c, i) => ({ ...c, mirar: mirar[i] }));
  }, [caps, metricas, todos, reglas]);
  const col = (k: string, v?: Record<string, string>) => <th key={k} title={t(`ed.m.${k}.d` as Key, v)}>{t(`ed.m.${k}` as Key)}</th>, con = filas.filter((c) => c.mirar.length);
  return (
    <>
      <div className="stats">
        <div className="stat"><b>{filas.reduce((s, c) => s + c.m.palabras, 0).toLocaleString(getLang())}</b><span>{t("ed.palabras")}</span></div>
        <div className="stat"><b>{caps.length}</b><span>{t("ed.capitulos")}</span></div>
        {PASADAS.map((p) => <button key={p} className="stat" onClick={() => onFiltrar({ pasada: p })}><b>{porPasada.get(p) ?? 0}</b><span>{t(`ed.p.${p}`)}</span></button>)}
      </div>
      {filas.length > 0 && <div className="tabla"><table>
        <thead><tr><th>{t("ed.capitulo")}</th><th>{t("ed.palabras")}</th>{["frase", "parrafo", "ritmo", "variedad", "dialogo"].map((k) => col(k))}{formula && col("legible", { f: formula })}{col("estilo")}{col("narrativa")}</tr></thead>
        <tbody>{filas.map(({ id, titulo, m, porMil }) => (
          <tr key={id}><td><button onClick={() => onFiltrar({ cap: id })}>{titulo}</button></td><td>{m.palabras}</td><td>{trio(m.frase)}</td><td>{trio(m.parrafo)}</td><td>{m.ritmo} %</td><td>{m.variedad ?? "—"}</td><td>{m.dialogo} %</td>{formula && <td>{m.legible ?? "—"}</td>}<td>{porMil.estilo}</td><td>{porMil.narrativa}</td></tr>
        ))}</tbody>
      </table></div>}
      <h2>{t("ed.mirar")}</h2>
      {con.length ? <ul className="ed-mirar">{con.map((c) => <li key={c.id}><button onClick={() => onOpen(c.id)}>{c.titulo}</button> {c.mirar.map((x) => texto(x, en)).join(" ")}</li>)}</ul> : <p className="muted">{t("ed.mirar.nada")}</p>}
    </>
  );
}

// ---------- Corrections ----------
interface Filtro { pasada: Pasada | ""; regla: string; cap: string; gravedad: Gravedad | "" }
function Correcciones({ listo, caps, todos, reglas, en, filtro, setFiltro, cfg, onCfg, onAplicar, onTodas, onOpen }: {
  listo: boolean; caps: Cap[]; todos: Visto[]; reglas: Map<string, ReglaEd>; en: boolean; filtro: Filtro; setFiltro: (f: Filtro) => void; cfg: Editorial; onCfg: (f: (e: Editorial) => Editorial) => void;
  onAplicar: (h: Visto, por: string) => void; onTodas: (lista: Visto[]) => void; onOpen: (id: string, lugar?: Lugar) => void;
}) {
  const [pag, setPag] = useState(0), titulos = new Map(caps.map((c) => [c.id, c.titulo])), de = (h: Visto) => reglas.get(h.regla)!;
  const sinRegla = useMemo(() => todos.filter((h) => (!filtro.pasada || reglas.get(h.regla)!.pasada === filtro.pasada) && (!filtro.cap || h.escenaId === filtro.cap) && (!filtro.gravedad || h.gravedad === filtro.gravedad)).sort((a, b) => GRAVEDADES.indexOf(a.gravedad) - GRAVEDADES.indexOf(b.gravedad)), [todos, reglas, filtro]);
  const cuantas = useMemo(() => { const n = new Map<string, number>(); for (const h of sinRegla) n.set(h.regla, (n.get(h.regla) ?? 0) + 1); return [...n].sort((a, b) => b[1] - a[1]); }, [sinRegla]);
  const lista = filtro.regla ? sinRegla.filter((h) => h.regla === filtro.regla) : sinRegla;
  const listas = useMemo(() => { const enOrden = new Map<string, Visto[]>(); for (const h of lista) enOrden.set(h.escenaId, [...(enOrden.get(h.escenaId) ?? []), h]); return [...enOrden.values()].flatMap((l) => seguras(l.sort((a, b) => a.bloque - b.bloque || a.from - b.from)) as Visto[]); }, [lista]);
  const paginas = Math.max(1, Math.ceil(lista.length / POR_PAGINA)), p = Math.min(pag, paginas - 1);
  const poner = (f: Partial<Filtro>) => { setFiltro({ ...filtro, ...f }); setPag(0); };
  const callar = (h: Visto, donde: Ambito) => onCfg((e) => ignorar(e, claveDe(de(h), h, donde)));
  return (
    <>
      <div className="row ed-filtros">
        <select aria-label={t("ed.pasada")} value={filtro.pasada} onChange={(e) => poner({ pasada: e.target.value as Pasada | "", regla: "" })}><option value="">{t("ed.pasada")}: {t("ed.todas").toLowerCase()}</option>{PASADAS.map((x) => <option key={x} value={x}>{t(`ed.p.${x}`)}</option>)}</select>
        <select aria-label={t("ed.regla")} value={cuantas.some(([id]) => id === filtro.regla) ? filtro.regla : ""} onChange={(e) => poner({ regla: e.target.value })}><option value="">{t("ed.regla")}: {t("ed.todas").toLowerCase()}</option>{cuantas.map(([id, n]) => <option key={id} value={id}>{texto(reglas.get(id)!.porque, en)} ({n})</option>)}</select>
        <select aria-label={t("ed.gravedad")} value={filtro.gravedad} onChange={(e) => poner({ gravedad: e.target.value as Gravedad | "" })}><option value="">{t("ed.gravedad")}: {t("ed.todas").toLowerCase()}</option>{GRAVEDADES.map((g) => <option key={g} value={g}>{t(`ed.g.${g}`)}</option>)}</select>
        <select aria-label={t("ed.capitulo")} value={filtro.cap} onChange={(e) => poner({ cap: e.target.value })}><option value="">{t("ed.todoLibro")}</option>{caps.map((c) => <option key={c.id} value={c.id}>{c.titulo}</option>)}</select>
      </div>
      <div className="row"><span role="status" className="muted">{lista.length > 0 && t("ed.n", { n: lista.length })}</span><span className="spacer" />{listas.length > 0 && <button className="on" onClick={() => onTodas(listas)}>{t("ed.seguras", { n: listas.length })}</button>}</div>
      {listo && !lista.length && <Empty icon="check" text={t("ed.vacio")} />}
      {lista.slice(p * POR_PAGINA, (p + 1) * POR_PAGINA).map((h) => {
        const r = de(h), porque = texto(h.detalle ?? r.porque, en);
        return (
          <article className={`hallazgo ed-${h.gravedad}`} key={h.clave} aria-label={porque}>
            <p className="muted">{titulos.get(h.escenaId) ?? "—"} · {t(`ed.p.${r.pasada}`)} · {t(`ed.g.${h.gravedad}`)}</p>
            {h.cita && <blockquote>{h.antes && "…"}{h.antes}<mark>{h.cita}</mark>{h.despues}{h.despues && "…"}</blockquote>}
            <p>{porque}</p>
            {r.ejemplo && <p className="muted">{t("ed.ejemplo", { mal: r.ejemplo.mal, bien: r.ejemplo.bien })}</p>}
            <div className="row">
              {h.sug?.slice(0, 5).map((s) => <button key={s} className="sug" onClick={() => onAplicar(h, s)}>{s.trim() ? s : s ? t("ed.espacio") : t("ed.quitar")}</button>)}
              <button className="ghost" onClick={() => onOpen(h.escenaId, h.to ? { bloque: h.bloque, ini: h.from, fin: h.to } : undefined)}>{t("ed.ver")}</button>
              <Menu label={t("his.ignorar")}>
                {h.cita && <><button onClick={() => callar(h, "aqui")}>{t("ed.ignorar.aqui")}</button><button onClick={() => callar(h, "capitulo")}>{t("ed.ignorar.capitulo")}</button><button onClick={() => callar(h, "obra")}>{t("ed.ignorar.obra")}</button></>}
                {!h.cita && <button onClick={() => callar(h, "aqui")}>{t("ed.ignorar.capitulo")}</button>}
                <button onClick={() => onCfg((e) => alternar(e, r))}>{t("ed.ignorar.regla")}</button>
              </Menu>
            </div>
          </article>
        );
      })}
      {paginas > 1 && <div className="row"><button className="icon" disabled={!p} aria-label={t("ed.antes")} title={t("ed.antes")} onClick={() => setPag(p - 1)}><Icon name="back" /></button><span>{p + 1} / {paginas}</span><button className="icon" disabled={p === paginas - 1} aria-label={t("ed.despues")} title={t("ed.despues")} onClick={() => setPag(p + 1)}><Icon name="forward" /></button></div>}
      <Reponer cfg={cfg} onCfg={onCfg} />
    </>
  );
}
const Reponer = ({ cfg, onCfg }: { cfg: Editorial; onCfg: (f: (e: Editorial) => Editorial) => void }) => (cfg.ignorados.length ? <button onClick={() => onCfg((e) => ({ ...e, ignorados: [] }))}>{t("ed.reponer", { n: cfg.ignorados.length })}</button> : null);

// ---------- Voices ----------
function VocesTabla({ r }: { r: Voces }) {
  const total = r.voces.reduce((n, v) => n + v.palabras, 0);
  return (
    <>
      <p className="muted">{t("ed.voces.ayuda")}</p>
      {!r.voces.length ? <Empty icon="comment" text={t("ed.voces.nada")} /> : <div className="tabla"><table>
        <thead><tr><th>{t("ed.voces.personaje")}</th><th>{t("ed.voces.lineas")}</th><th>{t("ed.palabras")}</th><th title={t("ed.voces.parte.d")}>{t("ed.voces.parte")}</th><th>{t("ed.m.frase")}</th><th>¿?</th><th>¡!</th><th title={t("ed.voces.variedad.d")}>{t("ed.voces.variedad")}</th><th>{t("ed.voces.propias")}</th></tr></thead>
        <tbody>{r.voces.map((v) => <tr key={v.nombre}><td>{v.nombre}</td><td>{v.intervenciones}</td><td>{v.palabras}</td><td>{total ? Math.round((v.palabras * 100) / total) : 0} %</td><td>{v.frase}</td><td>{v.preguntas} %</td><td>{v.exclamaciones} %</td><td>{v.variedad} %</td><td>{v.propias.join(", ")}</td></tr>)}</tbody>
      </table></div>}
      {r.parecidas.map(([a, b]) => <p key={a + b} className="warn">{t("ed.voces.parecidas", { a, b })}</p>)}
      {r.sinAtribuir > 0 && <p className="muted">{t("ed.voces.sin", { n: r.sinAtribuir })}</p>}
    </>
  );
}

// ---------- Plan step by step ----------
function Plan({ obra, cfg, onCfg, en, ir }: { obra: Node; cfg: Editorial; onCfg: (f: (e: Editorial) => Editorial) => void; en: boolean; ir: Record<string, () => void> }) {
  const [abierta, setAbierta] = useState<string | null>(null);
  const clave = (paso: string, i?: number) => `${obra.id}:${paso}${i === undefined ? "" : `:${i}`}`, hecho = (paso: string, i: number) => cfg.hechos.includes(clave(paso, i));
  const cuenta = PLAN.map((x) => x.puntos.filter((_, i) => hecho(x.id, i)).length), siguiente = PLAN.findIndex((x, k) => cuenta[k] < x.puntos.length);
  const total = PLAN.reduce((n, x) => n + x.puntos.length, 0), van = cuenta.reduce((a, b) => a + b, 0);
  return (
    <div className="plan">
      <p>{t("ed.plan.ayuda")}</p>
      <div className="plan-total"><progress value={van} max={total} aria-hidden="true" /><span>{siguiente < 0 ? t("ed.plan.fin") : t("ed.plan.va", { n: van, de: total, p: texto(PLAN[siguiente].nombre, en) })}</span></div>
      <ol className="pasos">{PLAN.map((x, k) => {
        const lista = cuenta[k] === x.puntos.length, abre = abierta === null ? k === siguiente : abierta === x.id, nota = clave(x.id);
        return (
          <li key={x.id} className={`paso ${lista ? "hecho" : k === siguiente ? "ahora" : ""}`}>
            <button className="paso-cab" aria-expanded={abre} onClick={() => setAbierta(abre ? "" : x.id)}>
              <span className="num" aria-hidden="true">{lista ? <Icon name="check" /> : k + 1}</span>
              <span className="paso-tit"><b>{texto(x.nombre, en)}</b><small>{texto(x.como, en)}</small></span>
              <span className="muted">{cuenta[k]} / {x.puntos.length}</span>
            </button>
            {abre && <div className="paso-cuerpo">
              <p className="muted">{t("ed.plan.comprueba")}</p>
              {x.puntos.map((pt, i) => <label className="check" key={pt.es}><input type="checkbox" checked={hecho(x.id, i)} onChange={(e) => { const si = e.target.checked, c = clave(x.id, i); onCfg((v) => ({ ...v, hechos: si ? [...v.hechos, c] : v.hechos.filter((h) => h !== c) })); }} />{texto(pt, en)}</label>)}
              {ir[x.id] && <button onClick={ir[x.id]}>{t(`ed.plan.ir.${x.id}` as Key)}</button>}
              <label className="campo">{t("ed.plan.notas")}<textarea rows={3} placeholder={t("ed.plan.notas.ph")} value={cfg.notas[nota] ?? ""} onChange={(e) => { const v = e.target.value; onCfg((c) => ({ ...c, notas: { ...c.notas, [nota]: v } })); }} /></label>
            </div>}
          </li>
        );
      })}</ol>
    </div>
  );
}

// ---------- Rules and profiles ----------
function Reglas({ reglas, cfg, onCfg, en }: { reglas: ReglaEd[]; cfg: Editorial; onCfg: (f: (e: Editorial) => Editorial) => void; en: boolean }) {
  const { actual } = cfg.perfil, propio = cfg.perfil.propios.find((p) => p.id === actual);
  const nuevo = async () => { const n = await ask(t("ed.perfil.nombre")); if (n?.trim()) onCfg((e) => crearPerfil(e, n)); };
  return (
    <>
      <Perfil cfg={cfg} onCfg={onCfg}>
        <span className="spacer" />
        <button onClick={() => void nuevo()}>{t("ed.perfil.nuevo")}</button>
        {propio && <button className="danger" onClick={async () => { if (await confirmAsk(t("ed.perfil.borrarAsk", { n: propio.nombre }), t("ed.perfil.borrar"))) onCfg((e) => borrarPerfil(e, propio.id)); }}>{t("ed.perfil.borrar")}</button>}
      </Perfil>
      <p className="muted">{t("ed.reglas.ayuda")}</p>
      {PASADAS.map((p) => {
        const suyas = reglas.filter((r) => r.pasada === p);
        return (
          <details key={p} open={p === "correccion"}>
            <summary>{t("ed.reglas.n", { p: t(`ed.p.${p}`), n: suyas.filter((r) => gravedadDe(r, cfg)).length, de: suyas.length })}</summary>
            <ul className="ed-reglas">{suyas.map((r) => {
              const g = gravedadDe(r, cfg), porque = texto(r.porque, en);
              return (
                <li key={r.id}>
                  <label className="check"><input type="checkbox" checked={!!g} onChange={() => onCfg((e) => alternar(e, r))} /><span>{porque}{r.ejemplo && <small className="muted">{r.ejemplo.mal} → {r.ejemplo.bien}</small>}</span></label>
                  <select aria-label={`${t("ed.gravedad")}: ${porque}`} disabled={!g} value={g ?? r.gravedad} onChange={(e) => { const v = e.target.value as Gravedad; onCfg((x) => ({ ...x, gravedad: { ...x.gravedad, [r.id]: v } })); }}>{GRAVEDADES.map((v) => <option key={v} value={v}>{t(`ed.g.${v}`)}</option>)}</select>
                </li>
              );
            })}</ul>
          </details>
        );
      })}
      <Reponer cfg={cfg} onCfg={onCfg} />
    </>
  );
}
