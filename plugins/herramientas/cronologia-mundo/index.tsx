// Cronología del mundo: la historia de fondo (siglos, eras, guerras, nacimientos) separada de la línea de la novela,
// que solo ordena capítulos. Datos en project.ext.cronologia.
import { useState } from "react";
import { L } from "../../../src/comun/idioma";
import { guardar } from "../../../src/comun/guardar";
import { confirmAsk } from "../../../src/dialog";
import type { ToolHost, ToolPlugin } from "../types";
import { VACIA, aMarkdown, fecha, porEra } from "./logica";
import type { Crono, Era, Hecho } from "./logica";
import { Icon } from "../../../src/ui/Icon";

const entero = (s: string) => { const n = Math.trunc(Number(s)); return Number.isFinite(n) ? n : 0; };

function Panel({ host }: { host: ToolHost }) {
  const c: Crono = { ...VACIA, ...host.project.ext?.cronologia };
  const poner = (x: Partial<Crono>) => host.setDatos((d) => ({ ...VACIA, ...d, ...x }));
  const [año, setAño] = useState("");
  const [titulo, setTitulo] = useState("");
  const [eras, verEras] = useState(c.eras.length === 0);
  const hecho = (id: string, x: Partial<Hecho>) => poner({ hechos: c.hechos.map((h) => (h.id === id ? { ...h, ...x } : h)) });
  const era = (id: string, x: Partial<Era>) => poner({ eras: c.eras.map((e) => (e.id === id ? { ...e, ...x } : e)) });
  const añadir = () => {
    if (!titulo.trim() || año.trim() === "") return;
    poner({ hechos: [...c.hechos, { id: crypto.randomUUID(), año: entero(año), titulo: titulo.trim(), texto: "", fichas: [] }] });
    setTitulo("");
  };
  const nombre = (id: string) => host.cards.find((x) => x.id === id)?.name;
  return (
    <div className="panel crono">
      <p className="muted">{L("La historia de tu mundo antes y durante la novela: eras, guerras, fundaciones, nacimientos. La página «Cronología» junta esto con tus escenas.", "Your world's history before and during the novel: eras, wars, foundings, births. The page “Chronology” puts it together with your scenes.")}</p>
      <div className="row">
        <label>{L("Años negativos:", "Negative years:")} <input className="goal" style={{ width: 90 }} placeholder={L("a. C.", "BC")} value={c.antes} onChange={(e) => poner({ antes: e.target.value })} /></label>
        <label>{L("Positivos:", "Positive:")} <input className="goal" style={{ width: 90 }} placeholder={L("d. C.", "AD")} value={c.despues} onChange={(e) => poner({ despues: e.target.value })} /></label>
        <span style={{ flex: 1 }} />
        {c.hechos.length > 0 && <button onClick={async () => { const n = await guardar(`${host.project.book.title} - ${L("cronología", "timeline")}.md`, aMarkdown(L("Cronología del mundo", "World timeline"), c, nombre), "text/markdown"); if (n) host.notify(L(`Guardado: ${n}`, `Saved: ${n}`)); }}>{L("Guardar como Markdown", "Save as Markdown")}</button>}
      </div>

      <details open={eras} onToggle={(e) => verEras((e.target as HTMLDetailsElement).open)} className="preg">
        <summary><b>{L("Eras", "Eras")}</b> <span className="muted">{c.eras.length}</span></summary>
        <p className="muted">{L("Periodos con nombre («Edad de Hierro», «La Ocupación»). Deja «hasta» vacío si sigue abierta.", "Named periods (“Iron Age”, “The Occupation”). Leave “to” empty if it is still going on.")}</p>
        {c.eras.map((e) => (
          <div key={e.id} className="row">
            <input className="grow" aria-label={L("Nombre de la era", "Era name")} value={e.nombre} onChange={(x) => era(e.id, { nombre: x.target.value })} />
            <input type="number" className="goal" aria-label={L("Desde el año", "From year")} title={L("Desde", "From")} value={e.desde} onChange={(x) => era(e.id, { desde: entero(x.target.value) })} />
            <input type="number" className="goal" aria-label={L("Hasta el año", "To year")} title={L("Hasta", "To")} placeholder="…" value={e.hasta ?? ""} onChange={(x) => era(e.id, { hasta: x.target.value === "" ? undefined : entero(x.target.value) })} />
            <button className="icon" aria-label={L("Quitar era", "Remove era")} onClick={() => poner({ eras: c.eras.filter((y) => y.id !== e.id) })}><Icon name="close" /></button>
          </div>
        ))}
        <button onClick={() => poner({ eras: [...c.eras, { id: crypto.randomUUID(), nombre: L("Era nueva", "New era"), desde: c.eras.length ? Math.max(...c.eras.map((x) => x.hasta ?? x.desde)) + 1 : 0 }] })}>+ {L("Era", "Era")}</button>
      </details>

      <div className="row">
        <input type="number" className="goal" style={{ width: 100 }} aria-label={L("Año", "Year")} placeholder={L("Año", "Year")} value={año} onChange={(e) => setAño(e.target.value)} />
        <input className="grow" aria-label={L("Qué pasó", "What happened")} placeholder={L("Qué pasó (Intro para añadir)", "What happened (Enter to add)")} value={titulo} onChange={(e) => setTitulo(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") añadir(); }} />
        <button className="on" disabled={!titulo.trim() || año.trim() === ""} onClick={añadir}>+ {L("Hecho", "Event")}</button>
      </div>

      {c.hechos.length === 0 ? <p className="empty">{L("Aún no hay hechos. Escribe un año y qué pasó.", "No events yet. Type a year and what happened.")}</p> : porEra(c).map(({ era: e, hechos }, i) => (
        <section key={(e?.id ?? "sin") + i} className="crono-era">
          <h3>{e ? `${e.nombre} · ${fecha(e.desde, c)} – ${e.hasta === undefined ? "…" : fecha(e.hasta, c)}` : L("Fuera de las eras", "Outside any era")}</h3>
          <ol>
            {hechos.map((h) => (
              <li key={h.id}>
                <div className="row">
                  <input type="number" className="goal" aria-label={L("Año", "Year")} title={fecha(h.año, c)} value={h.año} onChange={(x) => hecho(h.id, { año: entero(x.target.value) })} />
                  <input className="grow" aria-label={L("Hecho", "Event")} value={h.titulo} onChange={(x) => hecho(h.id, { titulo: x.target.value })} />
                  <button className="icon" aria-label={L("Quitar hecho", "Remove event")} onClick={async () => { if (await confirmAsk(L(`¿Quitar «${h.titulo}»?`, `Remove “${h.titulo}”?`))) poner({ hechos: c.hechos.filter((y) => y.id !== h.id) }); }}><Icon name="close" /></button>
                </div>
                <textarea rows={1} aria-label={L("Detalles", "Details")} placeholder={L("Detalles, causas, consecuencias…", "Details, causes, consequences…")} value={h.texto} onChange={(x) => hecho(h.id, { texto: x.target.value })} />
                <div className="row chips">
                  {h.fichas.map((f) => nombre(f) && <button key={f} className="chip" title={L("Quitar", "Remove")} onClick={() => hecho(h.id, { fichas: h.fichas.filter((y) => y !== f) })}>{nombre(f)} ×</button>)}
                  {host.cards.length > h.fichas.length && (
                    <select aria-label={L("Vincular ficha", "Link card")} value="" onChange={(x) => x.target.value && hecho(h.id, { fichas: [...h.fichas, x.target.value] })}>
                      <option value="">+ {L("ficha", "card")}</option>
                      {host.cards.filter((f) => !h.fichas.includes(f.id)).map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
                    </select>
                  )}
                </div>
              </li>
            ))}
          </ol>
        </section>
      ))}
    </div>
  );
}

export default { Panel } satisfies ToolPlugin;
