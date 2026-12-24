import { useMemo, useState } from "react";
import { Card, CardType, Node, Project, Style, analyze, countWords, dialogueShare, diffVersions, esObra, find, prosa, scenes, today, totalWords, writtenOn } from "./tree";
import type { Crono } from "./cronologia";
import { confirmAsk } from "./dialog";
import { textoFecha } from "./fecha";
import { datosDe } from "./tramos";
import { Icon } from "./ui/Icon";
import { Empty } from "./ui/States";
import { cambios, comparar } from "./revision";
import { getLang, t } from "./i18n";
import { cuota, mejorRacha, racha, sumarDias } from "./progreso";
import type { Metas } from "./progreso";
import { curve, layout } from "./mapLayout";
import { BotonesZoom, COLORES, PERSONA, useLienzo } from "./comun/lienzo";

// ---------- Mapa de conexiones entre fichas (orden automático, zoom, nodos arrastrables, relaciones curvas con flecha) ----------
interface Drag { id: string; ox: number; oy: number; px: number; py: number; x: number; y: number }
// icono de cada tipo de ficha, dibujado en una caja de 24×24
const ICONS: Record<CardType, string> = {
  character: PERSONA,
  place: "M12 2 1 12h3v10h6v-6h4v6h6V12h3z",
  object: "M12 2l9 4.500-9 4.500-9-4.500zM2 8.500l9 4.500v9l-9-4.500zM22 8.500l-9 4.500v9l9-4.500z",
  faction: "M12 1 3 5v6c0 6 4 10 9 12 5-2 9-6 9-12V5z",
};

export function RelationMap({ cards, onSelect, onMove, onReorder }: { cards: Card[]; onSelect: (id: string) => void; onMove: (id: string, x: number, y: number) => void; onReorder: () => void }) {
  const [drag, setDrag] = useState<Drag | null>(null);
  const [hover, setHover] = useState<string | null>(null);
  const auto = useMemo(() => layout(cards.map((c) => c.id), cards.flatMap((c) => (c.links ?? []).map((l): [string, string] => [c.id, l.to]))), [cards]);
  const placed = new Map(cards.map((c) => [c.id, c.x !== undefined && c.y !== undefined ? { x: c.x, y: c.y } : auto.get(c.id)!]));
  const pos = drag ? new Map(placed).set(drag.id, { x: drag.x, y: drag.y }) : placed;
  const links = cards.flatMap((c) => (c.links ?? []).filter((l) => l.to !== c.id && placed.has(l.to)).map((l) => ({ from: c, to: l.to, text: l.label, pair: [c.id, l.to].sort().join() })));
  // cuantas más conexiones, más grande el nodo
  const degree = new Map<string, number>();
  for (const l of links) for (const id of [l.from.id, l.to]) degree.set(id, (degree.get(id) ?? 0) + 1);
  const most = Math.max(1, ...degree.values());
  const radius = (id: string) => 20 + (16 * (degree.get(id) ?? 0)) / most;
  // misma relación, mismo color: así se distinguen las de una misma pareja
  const kinds = [...new Set(links.map((l) => l.text.trim().toLowerCase()))];
  const edges = links.flatMap((l, k) => {
    const same = links.filter((o) => o.pair === l.pair);
    const g = curve(pos.get(l.from.id)!, pos.get(l.to)!, same.indexOf(l), same.length, l.from.id > l.to, Math.max(...same.map((o) => o.text.length)) * 7 + 12, radius(l.from.id), radius(l.to));
    const color = kinds.indexOf(l.text.trim().toLowerCase()) % COLORES.length;
    return g ? [{ ...l, ...g, color, key: k, dim: !!hover && hover !== l.from.id && hover !== l.to }] : [];
  });
  const near = new Set(links.flatMap((l) => (l.from.id === hover ? [l.to] : l.to === hover ? [l.from.id] : [])).concat(hover ?? []));
  // el encuadre se calcula sin el arrastre en curso, para que no se mueva bajo el cursor
  const xs = [...placed.values()].map((p) => p.x), ys = [...placed.values()].map((p) => p.y);
  const w = Math.max(600, Math.max(...xs) - Math.min(...xs) + 200), h = Math.max(450, Math.max(...ys) - Math.min(...ys) + 200);
  const fit = { x: (Math.max(...xs) + Math.min(...xs) - w) / 2, y: (Math.max(...ys) + Math.min(...ys) - h) / 2, w, h };
  const lienzo = useLienzo(fit, !!cards.length);
  const pt = lienzo.point, svg = lienzo.svg;
  if (!cards.length) return <Empty icon="tools" title={t("map.vacio.t")} text={t("map.empty")} />;
  return (
    <>
      <div className="row hint">
        <span className="muted">{t("map.hint")}</span>
        <BotonesZoom lienzo={lienzo} />
        {cards.some((c) => c.x !== undefined) && <button onClick={onReorder}>{t("map.reorder")}</button>}
      </div>
      <svg
        ref={svg}
        className="map"
        aria-label={t("map.title")}
        viewBox={lienzo.viewBox}
        onPointerDown={lienzo.panStart} // arrastrar el fondo desplaza el mapa
        onPointerMove={(e) => {
          if (drag) { const p = pt(e); setDrag({ ...drag, x: p.x + drag.ox, y: p.y + drag.oy }); }
          lienzo.panMove(e);
        }}
        onPointerCancel={() => { lienzo.panEnd(); setDrag(null); }}
        onPointerUp={() => {
          lienzo.panEnd();
          if (!drag) return;
          if (Math.hypot(drag.x - (drag.px + drag.ox), drag.y - (drag.py + drag.oy)) > 4) onMove(drag.id, Math.round(drag.x), Math.round(drag.y));
          else onSelect(drag.id);
          setDrag(null);
        }}
      >
        <defs>
          {COLORES.map((color, i) => (
            <marker key={color} id={`arrow${i}`} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto">
              <path d="M0 0L10 5L0 10z" fill={color} />
            </marker>
          ))}
        </defs>
        {edges.map((e) => (
          <path key={e.key} className={`link ${e.dim ? "dim" : ""}`} d={e.path} stroke={COLORES[e.color]} markerEnd={`url(#arrow${e.color})`}>
            <title>{`${e.from.name} → ${e.text} → ${cards.find((c) => c.id === e.to)!.name}`}</title>
          </path>
        ))}
        {cards.map((c) => {
          const p = pos.get(c.id)!, r = radius(c.id);
          return (
            <g
              key={c.id}
              className={`node ${hover && !near.has(c.id) ? "dim" : ""}`}
              onPointerEnter={() => setHover(c.id)}
              onPointerLeave={() => setHover(null)}
              onPointerDown={(e) => {
                e.stopPropagation();
                const s = pt(e);
                setDrag({ id: c.id, ox: p.x - s.x, oy: p.y - s.y, px: s.x, py: s.y, x: p.x, y: p.y });
                try { svg.current!.setPointerCapture(e.pointerId); } catch {} // sigue el arrastre fuera del nodo
              }}
            >
              <circle cx={p.x} cy={p.y} r={r} fill="var(--bg)" />
              <path d={ICONS[c.type]} transform={`translate(${p.x - r} ${p.y - r}) scale(${r / 12})`} fill="var(--accent)">
                <title>{t(`type.${c.type}`)}</title>
              </path>
              <text className="name" x={p.x} y={p.y + r + 17} textAnchor="middle">{c.name}</text>
            </g>
          );
        })}
        {edges.map((e) => (
          <text key={e.key} className={`edge ${e.dim ? "dim" : ""}`} x={e.label.x} y={e.label.y + 4} textAnchor="middle" fill={COLORES[e.color]}>
            {e.text}
          </text>
        ))}
      </svg>
    </>
  );
}

// ---------- Estilo y progreso ----------
const level = (n: number) => t(`lv.${n < 40 ? 1 : n < 55 ? 2 : n < 65 ? 3 : n < 80 ? 4 : 5}` as "lv.1");

// `es`: adverbios en -mente y legibilidad INFLESZ solo tienen sentido en español.
function Stats({ s, dialogue, es }: { s: Style; dialogue: number; es: boolean }) {
  const m: [string, string | number][] = [
    [t("stat.words"), s.words], [t("stat.sentences"), s.sentences], [t("stat.avg"), s.avgSentence], [t("stat.longest"), s.longest],
    ...(es ? [[t("stat.adverbs"), s.adverbs] as [string, number]] : []), [t("stat.dialogue"), dialogue + " %"], ...(es ? [[t("stat.read", { l: level(s.readability) }), s.readability] as [string, number]] : []),
  ];
  return (
    <>
      <div className="stats">{m.map(([l, v]) => <div className="stat" key={l}><b>{v}</b><span>{l}</span></div>)}</div>
      <p className="muted">{t("stat.top")}</p>
      <div className="chips">{s.top.map(([w, n]) => <span className="chip" key={w}>{w} · {n}</span>) || null}</div>
      {s.near.length > 0 && (
        <>
          <p className="muted">{t("stat.near")}</p>
          <div className="chips">{s.near.map(([w, n]) => <span className="chip warnchip" key={w}>{w} · {n}</span>)}</div>
        </>
      )}
    </>
  );
}

// ---------- Constancia: racha, calendario y fecha límite ----------
const SEMANAS = 18;
export function Constancia({ project, palabras, onGoal, onMetas }: { project: Project; palabras: number; onGoal: (n: number) => void; onMetas: (m: Metas) => void }) {
  const m: Metas = project.ext?.metas ?? {};
  const libres = m.libres ?? [], hoy = today(), meta = project.dailyGoal;
  const actual = racha(project.log, meta, libres, hoy), mejor = mejorRacha(project.log, meta, libres, hoy);
  const hoyN = writtenOn(project.log, hoy);
  const q = project.goal > 0 ? cuota(palabras, hoyN, project.goal, m.fecha, hoy, libres) : null;
  // Calendario: columnas = semanas (lunes arriba), la última es la actual.
  const lunes = sumarDias(hoy, -((new Date(hoy + "T12:00").getDay() + 6) % 7) - 7 * (SEMANAS - 1));
  const tope = Math.max(meta, 1, ...Object.keys(project.log).map((d) => writtenOn(project.log, d)));
  const nivel = (n: number) => (!n ? 0 : meta ? (n >= meta ? 4 : n >= meta / 2 ? 2 : 1) : Math.min(4, 1 + Math.floor((n / tope) * 3.99)));
  const semana = Array.from({ length: 7 }, (_, i) => new Date(2026, 10, 30 + i)); // lunes a domingo
  const nombres = semana.map((d) => d.toLocaleDateString(getLang(), { weekday: "narrow" })), largos = semana.map((d) => d.toLocaleDateString(getLang(), { weekday: "long" }));
  const fmt = (n: number) => n.toLocaleString(getLang());
  return (
    <section className="constancia">
      <div className="row">
        <span className="racha" title={t("streak.title")}>{actual === 1 ? t("streak.n1") : t("streak.n", { n: actual })}</span>
        <span className="muted">{t("streak.best", { n: mejor })}</span>
      </div>
      <div className="heat" role="img" aria-label={t("streak.cal")}>
        {Array.from({ length: SEMANAS * 7 }, (_, i) => {
          const d = sumarDias(lunes, Math.floor(i / 7) * 7 + (i % 7));
          const n = writtenOn(project.log, d);
          return <i key={d} className={`n${d > hoy ? "x" : nivel(n)}`} style={{ gridRow: (i % 7) + 1, gridColumn: Math.floor(i / 7) + 1 }} title={`${d}: ${fmt(n)}`} />;
        })}
      </div>
      <div className="row">
        <label className="fld">{t("proj.goal.label")}<input type="number" min={0} className="goal" placeholder="0" value={project.goal || ""} onChange={(e) => onGoal(Math.max(0, Math.floor(Number(e.target.value))) || 0)} /></label>
        <label className="fld">{t("streak.deadline")}<input type="date" value={m.fecha ?? ""} onChange={(e) => onMetas({ ...m, fecha: e.target.value || undefined })} /></label>
        <span className="fld">{t("streak.off")}
          <span className="libres">{[1, 2, 3, 4, 5, 6, 0].map((d, i) => (
            <label key={d} title={t("streak.off.title")}><input type="checkbox" aria-label={largos[i]} checked={libres.includes(d)} onChange={(e) => onMetas({ ...m, libres: e.target.checked ? [...libres, d] : libres.filter((x) => x !== d) })} />{nombres[i]}</label>
          ))}</span>
        </span>
      </div>
      {m.fecha && !project.goal && <p className="muted">{t("streak.needGoal")}</p>}
      {q && (q.diaria === 0 ? <p className="ok">{t("streak.done")}</p>
        : q.diaria === Infinity ? <p className="warn">{t("streak.noDays")}</p>
        : <p>{t("streak.quota", { n: fmt(q.diaria), d: q.dias, f: new Date(m.fecha + "T12:00").toLocaleDateString(getLang(), { day: "numeric", month: "long" }) })} <span className="muted">{t("streak.todayQ", { n: fmt(Math.max(0, q.diaria - hoyN)) })}</span></p>)}
      {project.goal > 0 && m.fecha && m.fecha < hoy && <p className="muted">{t("streak.past")}</p>}
    </section>
  );
}

export function Analysis({ book, current, cards, project, onDailyGoal, lang, onGoal, onMetas }: { book: Node; current?: Node; cards: Card[]; project: Project; onDailyGoal: (n: number) => void; lang: string; onGoal: (n: number) => void; onMetas: (m: Metas) => void }) {
  const es = /^es(-|$)/i.test(lang);
  const names = cards.map((c) => c.name);
  const days = Array.from({ length: 14 }, (_, i) => { const d = new Date(); d.setDate(d.getDate() - i); return d.toLocaleDateString("sv"); });
  const max = Math.max(project.dailyGoal, 1, ...days.map((d) => writtenOn(project.log, d)));
  return (
    <div className="panel">
      <div className="row"><h2>{t("prog.title")}</h2><span className="spacer" /><label className="fld">{t("prog.goal.label")}<input type="number" min={0} className="goal" placeholder="0" value={project.dailyGoal || ""} onChange={(e) => onDailyGoal(Math.max(0, Math.floor(Number(e.target.value))) || 0)} /></label></div>
      <Constancia project={project} palabras={totalWords(project.book)} onGoal={onGoal} onMetas={onMetas} />
      <div className="days">
        {days.filter((d) => d === today() || project.log[d]).map((d) => {
          const n = writtenOn(project.log, d);
          return (
            <div className="day" key={d}>
              <span className="muted">{d === today() ? t("prog.today") : new Date(d + "T12:00").toLocaleDateString(getLang(), { weekday: "short", day: "numeric", month: "short" })}</span>
              <div className="bar"><i style={{ width: `${(n / max) * 100}%` }} className={project.dailyGoal && n >= project.dailyGoal ? "done" : ""} /></div>
              <span>{n}</span>
            </div>
          );
        })}
      </div>
      <h2>{t("prog.book")}</h2>
      <Stats es={es} s={analyze(prosa(book), names)} dialogue={dialogueShare(book)} />
      {current && current.id !== book.id && !esObra(current.kind) && (
        <>
          <h2>{current.title}</h2>
          <Stats es={es} s={analyze(prosa(current), names)} dialogue={dialogueShare(current)} />
        </>
      )}
    </div>
  );
}

// ---------- Versiones (con comparación contra el texto actual) ----------
// Los cambios de un capítulo, palabra a palabra: tachado lo que había en la versión, subrayado lo que hay ahora. Se calculan al abrirlo.
function CambiosDe({ titulo, antes, despues, onRestaurar }: { titulo: string; antes: string; despues: string; onRestaurar: () => void }) {
  const [abierto, setAbierto] = useState(false);
  const lista = useMemo(() => (abierto ? cambios(comparar(antes, despues)) : []), [abierto, antes, despues]);
  return (
    <details onToggle={(e) => setAbierto(e.currentTarget.open)}>
      <summary>{titulo}</summary>
      <button onClick={onRestaurar}>{t("ver.capitulo")}</button>
      {lista.slice(0, MAX_CAMBIOS).map((x) => <p key={x.id}>…{x.previo}{x.antes && <del>{x.antes}</del>}{x.antes && x.despues ? " " : ""}{x.despues && <ins>{x.despues}</ins>}{x.siguiente}…</p>)}
      {lista.length > MAX_CAMBIOS && <p className="muted">{t("ver.mas", { n: lista.length - MAX_CAMBIOS })}</p>}
    </details>
  );
}
const MAX_CAMBIOS = 100; // cambios a la vista por capítulo
export function Versions({ project, onRestore, onCapitulo, onFichas, onDelete }: {
  onCapitulo: (version: string, capitulo: string) => void; // restaura solo ese capítulo
  onFichas: (version: string) => void;
  project: Project;
  onRestore: (id: string) => void;
  onDelete: (id: string) => void;
}) {
  const [open, setOpen] = useState<string | null>(null);
  if (!project.versions.length) return <Empty icon="clock" title={t("ver.none.t")} text={t("ver.none")} />;
  return (
    <div className="panel">
      <ul className="versions">
        {project.versions.map((v) => {
          const d = open === v.id ? diffVersions(v.book, project.book) : null;
          return (
            <li key={v.id}>
              <div className="v-head">
                <span>{v.label || t("ver.noName")}{v.auto && <em className="muted">{t("ver.auto")}</em>}<span className="muted">{new Date(v.at).toLocaleString(getLang(), { dateStyle: "medium", timeStyle: "short" })}</span></span>
                <button onClick={() => setOpen(open === v.id ? null : v.id)}>{d ? t("ver.hide") : t("ver.compare")}</button>
                <button onClick={async () => (await confirmAsk(t("ver.restoreAsk"))) && onRestore(v.id)}>{t("ver.restore")}</button>
                <button className="icon" aria-label={t("ver.delete")} title={t("ver.delete")} onClick={async () => (await confirmAsk(t("ver.deleteAsk"), t("ver.delete"))) && onDelete(v.id)}><Icon name="close" /></button>
              </div>
              {d && (
                <div className="diff">
                  <p>{t("ver.vs", { d: (d.wordDelta >= 0 ? "+" : "") + d.wordDelta })}</p>
                  <button onClick={async () => (await confirmAsk(t("ver.fichasAsk", { n: v.cards.length }))) && onFichas(v.id)}>{t("ver.fichas")}</button>
                  {d.changed.map((s) => <CambiosDe key={s.scene.id} titulo={s.scene.title} antes={find(v.book, s.scene.id)?.content ?? ""} despues={s.scene.content ?? ""} onRestaurar={() => onCapitulo(v.id, s.scene.id)} />)}
                  {d.removed.map((s) => <CambiosDe key={s.scene.id} titulo={`${s.scene.title} (${t("ver.removed").toLowerCase()})`} antes={s.scene.content ?? ""} despues="" onRestaurar={() => onCapitulo(v.id, s.scene.id)} />)}
                  {d.added.length > 0 && <p><b>{t("ver.added")}:</b> {d.added.map((s) => s.scene.title).join(", ")}</p>}
                  {!d.changed.length && !d.added.length && !d.removed.length && <p className="muted">{t("ver.same")}</p>}
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

// ---------- Corcho ----------
export function Corkboard({ book, crono, onSelect, onSummary }: { book: Node; crono: Crono; onSelect: (id: string) => void; onSummary: (id: string, text: string) => void }) {
  const list = scenes(book), fecha = (cap: Node) => datosDe(cap)?.fecha;
  if (!list.length) return <Empty icon="list" text={t("cork.empty")} />;
  return (
    <div className="cork">
      {list.map(({ scene, path }) => (
        <div className="note" key={scene.id}>
          <button className="linklike" onClick={() => onSelect(scene.id)}>{scene.title}</button>
          <span className="chips muted">{path}{scene.status && <span className={`chip st-${scene.status}`}>{t(`status.${scene.status}`)}</span>}</span>
          <textarea aria-label={t("cork.synopsisOf", { t: scene.title })} placeholder={t("cork.synopsis")} value={scene.summary ?? ""} onChange={(e) => onSummary(scene.id, e.target.value)} />
          <span className="muted">{countWords(scene.content)}{scene.goal ? ` / ${scene.goal}` : ""} {t("stat.words")}{fecha(scene) ? ` · ${textoFecha(fecha(scene)!, getLang(), crono)}` : ""}</span>
        </div>
      ))}
    </div>
  );
}
