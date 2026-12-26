// The page «Escaleta» (ESC-04): the cards, the table and the plan against the text (NAR-01) are three views of the same rows (`escaleta.ts`).
// Keyboard: the arrows move, Enter edits, Escape leaves the old text, Ctrl+Enter opens the scene, and Alt+arrow moves it in the manuscript.
import { useLayoutEffect, useMemo, useRef, useState, type DragEvent, type KeyboardEvent } from "react";
import { CampoFecha } from "./CampoFecha";
import { Contraste } from "./PanelContraste";
import { leerCrono, type Crono } from "./cronologia";
import { COLUMNAS, FORMAS, GRUPOS, SIN_FILTRO, agrupar, cambiarFila, enTrama, etiquetasDe, grupoInicial, hayFiltro, leerVista, lugares, sePuedeOrdenar, tramasDe, type Agrupar, type Cambio, type Columna, type EnTrama, type Fila, type Filtro, type Grupo } from "./escaleta";
import { textoFecha } from "./fecha";
import { getLang, t } from "./i18n";
import { leerHistoria, type Trama } from "./relato";
import { STATUSES, update, type Card, type Node, type Project, type Status } from "./tree";
import { estable } from "./ui/estable";
import { Icon } from "./ui/Icon";
import { Menu } from "./ui/Menu";
import { Empty } from "./ui/States";
import { Tabs } from "./ui/Tabs";

type Campo = "titulo" | Columna;
const FIJAS: readonly Campo[] = ["palabras"]; // the app writes these ones
interface Activa { clave: string; col: Campo } // clave: «group|scene». A scene can be in more than one group.

export interface PropsEscaleta {
  project: Project; book: Node; cards: Card[]; lang: string; lectura: boolean;
  setProject: (f: (p: Project) => Project) => void;
  onPaso: (nombre: string, f: (p: Project) => Project) => void; // a change with a step of Ctrl+Z
  onMover: (f: Fila, sobre: Fila, despues: boolean) => void;
  onPasar: (f: Fila, dir: -1 | 1) => void;
  onNueva: () => string | undefined; // adds an empty scene at the end, and gives its id
  onAbrir: (id: string) => void; onAviso: (m: string) => void;
}

export function Escaleta({ project, book, cards, lang, lectura, setProject, onPaso, onMover, onPasar, onNueva, onAbrir, onAviso }: PropsEscaleta) {
  const vista = leerVista(project.ext), historia = project.ext?.historia, ls = useMemo(() => lugares(book), [book]);
  const tramas = useMemo(() => leerHistoria({ historia }).tramas, [historia]), de = useMemo(() => tramasDe(ls, tramas), [ls, tramas]);
  const [filtro, setFiltro] = useState<Filtro>(SIN_FILTRO), [activa, setActiva] = useState<Activa>(), [editando, setEditando] = useState(false);
  const grupo = vista.grupo ?? grupoInicial(ls), poner = (x: Partial<typeof vista>) => setProject((p) => ({ ...p, ext: { ...p.ext, escaleta: { ...p.ext?.escaleta, ...x } } }));
  const crono = useMemo(() => leerCrono(project.ext), [project.ext?.cronologia]); // eslint-disable-line react-hooks/exhaustive-deps
  const caja = useRef<HTMLDivElement>(null), aFoco = useRef(false);

  // While the user edits, no row changes its group or goes away: the field would lose the focus.
  const puestos = useRef<Grupo[]>([]), filas = useMemo(() => new Map(ls.flatMap((l) => l.filas.map((f) => [f.id, f]))), [ls]);
  const calculados = useMemo(() => agrupar(ls, grupo, filtro, cards, tramas), [ls, grupo, filtro, cards, tramas]);
  if (!editando) puestos.current = calculados;
  const caps = useMemo(() => new Map(ls.map((l) => [l.cap.id, l.cap])), [ls]);
  const grupos = puestos.current.map((g) => ({ ...g, ...(g.cap ? { cap: caps.get(g.cap.id) ?? g.cap } : {}), filas: g.filas.flatMap((f) => filas.get(f.id) ?? []) }));
  const orden = grupos.flatMap((g) => g.filas.map((f) => ({ clave: `${g.id}|${f.id}`, f }))), total = ls.reduce((n, l) => n + l.filas.length, 0);
  const ordenable = sePuedeOrdenar(grupo, filtro) && !lectura, plan = vista.forma === "plan", tabla = vista.forma === "tabla";
  const cols: Campo[] = tabla ? ["titulo", ...vista.columnas] : ["resumen"];
  const suya = activa && (orden.find((x) => x.clave === activa.clave) ?? orden.find((x) => activa.clave.endsWith(`|${x.f.id}`))) || orden[0]; // a scene that moved can be in another group
  const en: Activa | undefined = suya && { clave: suya.clave, col: activa && cols.includes(activa.col) ? activa.col : cols[0] };

  useLayoutEffect(() => {
    if (!aFoco.current || editando || !en) return;
    aFoco.current = false;
    caja.current?.querySelector<HTMLElement>(`[data-celda="${CSS.escape(`${en.clave}|${en.col}`)}"]`)?.focus();
  });
  const ir = (a: Activa, editar = false) => { setActiva(a); setEditando(editar && !lectura && !FIJAS.includes(a.col)); aFoco.current = !editar; };
  const salir = (a: Activa, foco: boolean) => { setEditando(false); setActiva(a); aFoco.current = foco; };
  const mover = (f: Fila, dir: -1 | 1) => { if (!ordenable) return onAviso(t("esl.sinOrden")); aFoco.current = true; setActiva(en); onPasar(f, dir); };

  // Text goes to the project at each letter, like the text of a chapter. A choice in a list is a step of Ctrl+Z.
  const cambiar = (f: Fila, patch: Cambio, paso = false) => { const g = (p: Project) => ({ ...p, book: cambiarFila(p.book, f, patch) }); if (paso) onPaso(t("des.datos", { t: f.nombre }), g); else setProject(g); };
  const enlazar = (f: Fila, id: string, dentro: boolean) => setProject((p) => enTrama(p, f, id, dentro));

  function onKey(e: KeyboardEvent, a: Activa, f: Fila) {
    if ((e.target as HTMLElement).closest("input, textarea, select")) return; // the field has its own keys
    const i = orden.findIndex((x) => x.clave === a.clave), c = cols.indexOf(a.col), k = e.key;
    if ((e.ctrlKey || e.metaKey) && k === "Enter") onAbrir(f.id);
    else if (e.altKey && /^Arrow(Up|Down|Left|Right)$/.test(k)) mover(f, k === "ArrowUp" || k === "ArrowLeft" ? -1 : 1);
    else if (e.ctrlKey || e.metaKey || e.altKey) return;
    else if (k === "Enter" || k === "F2") ir(a, true);
    else if (tabla && (k === "ArrowLeft" || k === "ArrowRight")) { const sig = cols[c + (k === "ArrowRight" ? 1 : -1)]; if (sig) ir({ ...a, col: sig }); }
    else if (tabla && (k === "ArrowUp" || k === "ArrowDown")) { const sig = orden[i + (k === "ArrowDown" ? 1 : -1)]; if (sig) ir({ ...a, clave: sig.clave }); }
    else if (k === "Home" || k === "End") ir(tabla ? { ...a, col: cols[k === "Home" ? 0 : cols.length - 1] } : { ...a, clave: orden[k === "Home" ? 0 : orden.length - 1].clave });
    else if (/^Arrow/.test(k)) { const sig = vecina(e.currentTarget, k); if (sig) ir({ ...a, clave: sig }); }
    else return;
    e.preventDefault();
  }
  // The card that is nearest in a direction: how many there are in a line depends on the width of the page.
  function vecina(el: Element, k: string): string | undefined {
    const l = [...caja.current!.querySelectorAll<HTMLElement>("[data-tarjeta]")], i = l.indexOf(el as HTMLElement);
    if (k === "ArrowLeft" || k === "ArrowRight") return l[i + (k === "ArrowRight" ? 1 : -1)]?.dataset.tarjeta;
    const abajo = k === "ArrowDown", r = el.getBoundingClientRect(), otras = l.map((x) => ({ x, r: x.getBoundingClientRect() })).filter((o) => (abajo ? o.r.top > r.top + 1 : o.r.top < r.top - 1));
    const fila = otras.length ? (abajo ? Math.min : Math.max)(...otras.map((o) => o.r.top)) : 0;
    return otras.filter((o) => Math.abs(o.r.top - fila) < 2).sort((a, b) => Math.abs(a.r.left - r.left) - Math.abs(b.r.left - r.left))[0]?.x.dataset.tarjeta;
  }

  // ---------- Drag ----------
  const arrastre = useRef<Fila | null>(null), [linea, setLinea] = useState<{ clave: string; despues: boolean } | null>(null);
  const arrastrar = (clave: string, f: Fila) => ({
    onDragOver: (e: DragEvent) => {
      const a = arrastre.current;
      if (!a || a.id === f.id) return setLinea(null);
      const r = e.currentTarget.getBoundingClientRect(), despues = tabla ? e.clientY > r.top + r.height / 2 : e.clientX > r.left + r.width / 2;
      e.preventDefault();
      if (linea?.clave !== clave || linea.despues !== despues) setLinea({ clave, despues });
    },
    onDrop: (e: DragEvent) => { e.preventDefault(); if (arrastre.current && linea) onMover(arrastre.current, f, linea.despues); arrastre.current = null; setLinea(null); },
  });
  const asa = (f: Fila) => ({ draggable: ordenable, onDragStart: (e: DragEvent) => { arrastre.current = f; e.dataTransfer?.setData("text/plain", f.nombre); }, onDragEnd: () => { arrastre.current = null; setLinea(null); } });
  const enLinea = (clave: string) => (linea?.clave === clave ? (linea.despues ? " soltar-despues" : " soltar-antes") : "");

  const nombreGrupo = (g: Grupo) => (g.id === "-" ? t(`esl.sin.${grupo as "pov" | "estado" | "trama"}`) : grupo === "estado" ? t(`status.${g.id as Status}`) : g.nombre);
  const cabeza = (g: Grupo) => <>
    {g.cap ? <button className="linklike" onClick={() => onAbrir(g.cap!.id)}>{g.nombre}</button> : nombreGrupo(g)}
    <span className="muted">{g.ruta ? `${g.ruta} · ` : ""}{t("words.n", { n: g.filas.reduce((n, f) => n + f.palabras, 0) })}</span>
  </>;
  // A chapter with more than one scene keeps its own summary: it is on the row of the group.
  const sinopsis = (g: Grupo) => g.cap && g.filas.some((f) => !f.sola) && <textarea rows={1} disabled={lectura} aria-label={t("esl.sinopsisDe", { t: g.nombre })} placeholder={t("esl.resumenCap")} value={g.cap.summary ?? ""} onChange={(e) => { const summary = e.target.value; setProject((p) => ({ ...p, book: update(p.book, g.cap!.id, (n) => ({ ...n, summary: summary || undefined })) })); }} />;
  // The chapters with one scene go together: the title of the chapter is on its row.
  const bloques: { g: Grupo; titulo: boolean; filas: { g: Grupo; f: Fila }[] }[] = [];
  for (const g of grupos) {
    const titulo = g.cap ? g.filas.some((f) => !f.sola) : grupos.length > 1 || g.id === "-", u = bloques[bloques.length - 1], filas = g.filas.map((f) => ({ g, f }));
    if (u && !titulo && !u.titulo) u.filas.push(...filas); else bloques.push({ g, titulo, filas });
  }
  const comunes = (g: Grupo, f: Fila) => {
    const clave = `${g.id}|${f.id}`, activo = en?.clave === clave ? en.col : undefined;
    return { key: clave, fila: f, tramas: de.get(f.id) ?? NADA, clave, activo, editando: !!activo && editando, cards, todas: tramas, crono, onIr: ir, onSalir: salir, onCambiar: cambiar, onTrama: enlazar, onAbrir, onKey };
  };

  return (
    <div className="panel escaleta" ref={caja}>
      <div className="row">
        <Tabs className="segmented" label={t("cro.vista")} value={vista.forma} onChange={(v) => { setEditando(false); poner({ forma: v as typeof vista.forma }); }} items={FORMAS.map((id) => ({ id, label: t(`esl.${id}`) }))} />
        {!plan && <>
          <label className="fld">{t("esl.agrupar")} <select value={grupo} onChange={(e) => poner({ grupo: e.target.value as Agrupar })}>{GRUPOS.map((g) => <option key={g} value={g}>{t(`esl.g.${g}`)}</option>)}</select></label>
          {tabla && <Menu label={t("esl.columnas")}>{COLUMNAS.map((c) => <label key={c} className="check"><input type="checkbox" checked={vista.columnas.includes(c)} onChange={(e) => poner({ columnas: COLUMNAS.filter((x) => (x === c ? e.target.checked : vista.columnas.includes(x))) })} />{t(`esl.c.${c}`)}</label>)}</Menu>}
          <Filtros filtro={filtro} onChange={(x) => { setEditando(false); setFiltro(x); }} cards={cards} />
          {hayFiltro(filtro) && <span className="muted" role="status">{t("esl.n", { n: new Set(orden.map((x) => x.f.id)).size, t: total })}</span>}
          <span className="spacer" />
          {!lectura && <button onClick={() => { const id = onNueva(); if (!id) return onAviso(t("idea.sinEscena")); setFiltro(SIN_FILTRO); ir({ clave: `|${id}`, col: "titulo" }); }}><Icon name="add" />{t("esl.nueva")}</button>}
        </>}
      </div>
      {!total ? <Empty icon="list" text={t("esl.vacia")} />
        : plan ? <Contraste ls={ls} tramas={tramas} cards={cards} book={book} ext={project.ext} lang={lang} onAbrir={onAbrir} />
        : !orden.length ? <Empty icon="search" text={t("esl.nada")} />
        : tabla ? (
          <div className="tabla"><table role="grid" aria-label={t("tab.escaleta")}>
            <thead><tr><td />{cols.map((c) => <th key={c} scope="col" className={`c-${c}`}>{t(`esl.c.${c}`)}</th>)}</tr></thead>
            {bloques.map((b) => (
              <tbody key={b.g.id}>
                {b.titulo && <tr className="grupo"><th colSpan={cols.length + 1} scope="rowgroup"><div>{cabeza(b.g)}{sinopsis(b.g)}</div></th></tr>}
                {b.filas.map(({ g, f }) => { const { key, ...x } = comunes(g, f); return <FilaTabla key={key} {...x} cols={cols} clase={enLinea(key)} asa={asa(f)} arrastrar={arrastrar(key, f)} />; })}
              </tbody>
            ))}
          </table></div>
        ) : bloques.map((b) => (
          <section key={b.g.id} aria-label={b.titulo ? nombreGrupo(b.g) : t("esl.tarjetas")}>
            {b.titulo && <><h2 className="grupo">{cabeza(b.g)}</h2>{sinopsis(b.g)}</>}
            <div className="tarjetas">{b.filas.map(({ g, f }) => { const { key, ...x } = comunes(g, f); return <Tarjeta key={key} {...x} clase={enLinea(key)} asa={asa(f)} arrastrar={arrastrar(key, f)} />; })}</div>
          </section>
        ))}
    </div>
  );
}
const NADA: EnTrama[] = [];

function Filtros({ filtro, onChange, cards }: { filtro: Filtro; onChange: (f: Filtro) => void; cards: Card[] }) {
  const etiquetas = etiquetasDe(cards), elegir = (que: "pov" | "estado" | "etiqueta", ops: [string, string][], sin?: string) => (
    <select aria-label={t(`esl.f.${que}`)} value={filtro[que]} onChange={(e) => onChange({ ...filtro, [que]: e.target.value })}>
      <option value="">{t(`esl.f.${que}`)}</option>{ops.map(([id, n]) => <option key={id} value={id}>{n}</option>)}{sin && <option value="-">{sin}</option>}
    </select>
  );
  return <>
    <input type="search" className="filtro" placeholder={t("esl.buscar")} aria-label={t("esl.buscar")} value={filtro.texto} onChange={(e) => onChange({ ...filtro, texto: e.target.value })} />
    {elegir("pov", cards.filter((c) => c.type === "character").map((c) => [c.id, c.name]), t("esl.sin.pov"))}
    {elegir("estado", STATUSES.map((s) => [s, t(`status.${s}`)]), t("esl.sin.estado"))}
    {etiquetas.length > 0 && elegir("etiqueta", etiquetas.map((e) => [e, e]))}
    {hayFiltro(filtro) && <button onClick={() => onChange(SIN_FILTRO)}>{t("esl.quitar")}</button>}
  </>;
}

// ---------- One row, one card and one cell ----------
interface PropsFila {
  fila: Fila; tramas: EnTrama[]; todas: Trama[]; clave: string; activo?: Campo; editando: boolean; cards: Card[]; crono: Crono; clase: string;
  asa: Record<string, unknown>; arrastrar: Record<string, unknown>;
  onIr: (a: Activa, editar?: boolean) => void; onSalir: (a: Activa, foco: boolean) => void; onKey: (e: KeyboardEvent, a: Activa, f: Fila) => void;
  onCambiar: (f: Fila, patch: Cambio, paso?: boolean) => void; onTrama: (f: Fila, id: string, dentro: boolean) => void; onAbrir: (id: string) => void;
}
const texto = (f: Fila, c: Campo, cards: Card[], crono: Crono, tramas: EnTrama[]): string => {
  const ficha = (id?: string) => (id ? cards.find((x) => x.id === id)?.name ?? t("esc.huerfana") : "");
  return c === "titulo" ? f.titulo : c === "resumen" ? f.resumen : c === "pov" ? ficha(f.datos.pov) : c === "lugar" ? ficha(f.datos.lugar) : c === "estado" ? (f.estado ? t(`status.${f.estado}`) : "") : c === "palabras" ? String(f.palabras)
    : c === "meta" ? String(f.meta || "") : c === "fecha" ? (f.datos.fecha ? textoFecha(f.datos.fecha, getLang(), crono) : "") : tramas.map((x) => x.trama.nombre).join(", ");
};
const FilaTabla = estable(function FilaTabla(p: PropsFila & { cols: Campo[] }) {
  const { fila: f, clave, activo, cols, clase } = p;
  return (
    <tr className={"fila" + clase} {...p.arrastrar}>
      <th scope="row" className="asa" {...p.asa}><button className="icon" tabIndex={-1} aria-label={t("esl.abrir", { t: f.nombre })} title={t("esl.abrir", { t: f.nombre })} onClick={() => p.onAbrir(f.id)}><Icon name="forward" /></button></th>
      {cols.map((c) => {
        const a = { clave, col: c }, abierta = p.editando && activo === c;
        return (
          <td key={c} role="gridcell" data-celda={`${clave}|${c}`} tabIndex={activo === c && !abierta ? 0 : -1} className={`c-${c}`} aria-readonly={FIJAS.includes(c) || undefined} onKeyDown={(e) => p.onKey(e, a, f)} onClick={() => { if (!abierta) p.onIr(a, true); }}>
            {abierta ? <Editar {...p} col={c} /> : c === "tramas" && p.tramas.length ? <span className="chips">{p.tramas.map((x) => <span key={x.trama.id} className="chip">{x.trama.nombre}</span>)}</span>
              : c === "estado" && f.estado ? <span className={`chip st-${f.estado}`}>{t(`status.${f.estado}`)}</span> : texto(f, c, p.cards, p.crono, p.tramas) || (c === "titulo" ? <span className="muted">{f.nombre}</span> : null)}
          </td>
        );
      })}
    </tr>
  );
});
const Tarjeta = estable(function Tarjeta(p: PropsFila) {
  const { fila: f, clave, activo } = p, a = { clave, col: "resumen" as const }, chip = [texto(f, "pov", p.cards, p.crono, NADA), texto(f, "lugar", p.cards, p.crono, NADA), ...p.tramas.map((x) => x.trama.nombre)].filter(Boolean);
  return (
    <article className={"note" + p.clase} data-tarjeta={clave} data-celda={`${clave}|resumen`} tabIndex={activo && !p.editando ? 0 : -1} aria-label={f.nombre} onKeyDown={(e) => p.onKey(e, a, f)} onFocus={(e) => { if (e.target === e.currentTarget && !activo) p.onIr(a); }} {...p.asa} draggable={!p.editando && !!p.asa.draggable} {...p.arrastrar}>
      <button className="linklike" tabIndex={-1} title={t("esl.abrir", { t: f.nombre })} onClick={() => p.onAbrir(f.id)}>{f.nombre}</button>
      {(f.estado || chip.length > 0) && <span className="chips muted">{f.estado && <span className={`chip st-${f.estado}`}>{t(`status.${f.estado}`)}</span>}{chip.map((x, i) => <span key={i} className="chip">{x}</span>)}</span>}
      {p.editando ? <Editar {...p} col="resumen" /> : <p className={"sinopsis" + (f.resumen ? "" : " muted")} onClick={() => p.onIr(a, true)}>{f.resumen || t("esl.sinopsis")}</p>}
      <span className="muted">{f.palabras}{f.meta ? ` / ${f.meta}` : ""} {t("stat.words")}{f.datos.fecha ? ` · ${texto(f, "fecha", p.cards, p.crono, NADA)}` : ""}</span>
    </article>
  );
});

// The field of a cell. Enter keeps the text, and so does a click in another place. Escape puts the old one back.
const valorDe = (f: Fila, c: Campo) => (c === "titulo" || c === "resumen" || c === "estado" || c === "meta" ? f[c] : f.datos[c as "pov"]);
function Editar({ fila: f, col, tramas, todas, cards, crono, clave, onSalir, onCambiar, onTrama }: PropsFila & { col: Campo }) {
  const a = { clave, col }, nombre = `${t(`esl.c.${col}`)}: ${f.nombre}`, [antes] = useState(() => valorDe(f, col)), caja = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => { const el = caja.current?.querySelector<HTMLInputElement>("input, textarea, select"); el?.focus(); if (el?.matches("input:not([type=number]), textarea")) el.setSelectionRange(el.value.length, el.value.length); }, []);
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === "Escape") { if (col !== "tramas" && valorDe(f, col) !== antes) onCambiar(f, { [col]: antes }); }
    else if (e.key !== "Enter" || e.shiftKey || (e.target as HTMLElement).closest("button")) return;
    e.preventDefault(); e.stopPropagation();
    onSalir(a, true);
  };
  const lista = (valor: string | undefined, ops: [string, string][], al: (v: string | undefined) => void) => (
    <select aria-label={nombre} value={valor ?? ""} onChange={(e) => al(e.target.value || undefined)}>
      <option value="">—</option>{ops.map(([id, n]) => <option key={id} value={id}>{n}</option>)}{valor && !ops.some(([id]) => id === valor) && <option value={valor}>{t("esc.huerfana")}</option>}
    </select>
  );
  const fichas = (tipo: Card["type"]) => cards.filter((c) => c.type === tipo).map((c): [string, string] => [c.id, c.name]);
  const libres = todas.filter((x) => !tramas.some((y) => y.trama.id === x.id));
  return (
    <div ref={caja} className="editar" onKeyDown={onKeyDown} onClick={(e) => e.stopPropagation()} onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) onSalir(a, false); }}>
      {col === "titulo" ? <input aria-label={nombre} value={f.titulo} placeholder={f.nombre} onChange={(e) => onCambiar(f, { titulo: e.target.value })} />
        : col === "resumen" ? <textarea rows={4} aria-label={t("esl.sinopsisDe", { t: f.nombre })} placeholder={t("esl.sinopsis")} value={f.resumen} onChange={(e) => onCambiar(f, { resumen: e.target.value })} />
        : col === "meta" ? <input type="number" min={0} aria-label={nombre} value={f.meta || ""} onChange={(e) => onCambiar(f, { meta: Math.max(0, Math.floor(Number(e.target.value))) || undefined })} />
        : col === "pov" ? lista(f.datos.pov, fichas("character"), (pov) => onCambiar(f, { pov }, true))
        : col === "lugar" ? lista(f.datos.lugar, fichas("place"), (lugar) => onCambiar(f, { lugar }, true))
        : col === "estado" ? lista(f.estado, STATUSES.map((s) => [s, t(`status.${s}`)]), (estado) => onCambiar(f, { estado: estado as Status }, true))
        : col === "fecha" ? <CampoFecha valor={f.datos.fecha} calendario={crono.calendario} nombre={nombre} onChange={(fecha) => onCambiar(f, { fecha })} />
        : <div className="chips">
            {tramas.map((x) => <button key={x.trama.id} className="chip" title={t("esl.sacar")} aria-label={`${t("esl.sacar")}: ${x.trama.nombre}`} onClick={() => onTrama(f, x.trama.id, false)}>{x.trama.nombre} ×</button>)}
            {libres.length > 0 ? <select aria-label={nombre} value="" onChange={(e) => { if (e.target.value) onTrama(f, e.target.value, true); }}><option value="">+ {t("esl.trama")}</option>{libres.map((x) => <option key={x.id} value={x.id}>{x.nombre}</option>)}</select>
              : !todas.length && <input readOnly aria-label={nombre} value={t("esl.sinTramas")} />}
          </div>}
    </div>
  );
}
