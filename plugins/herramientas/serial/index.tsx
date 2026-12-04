import { L } from "../_comun/idioma";
import { countWords, scenes, today } from "../../../src/tree";
import type { ToolHost, ToolPlugin } from "../types";
import { PLATAFORMAS, calendario, formatear, sumarDias } from "./serial";
import type { Entrega } from "./serial";

interface Ajustes { plataforma: string; cada: number; proximo: string; caps: Record<string, Entrega> }

// Sin permiso para la API del portapapeles (algunas vistas web): se selecciona una copia oculta y se usa «copiar» clásico.
function copiarClasico(texto: string, html: boolean) {
  const d = document.createElement("div");
  d.contentEditable = "true";
  d.style.cssText = "position:fixed;left:-9999px;white-space:pre-wrap";
  if (html) d.innerHTML = texto; else d.textContent = texto;
  document.body.appendChild(d);
  const r = document.createRange();
  r.selectNodeContents(d);
  getSelection()?.removeAllRanges();
  getSelection()?.addRange(r);
  const ok = document.execCommand("copy");
  d.remove();
  if (!ok) throw new Error("copy");
}

async function copiar(texto: string, html: boolean) {
  try {
    if (html && typeof ClipboardItem !== "undefined") {
      // Con HTML el editor de la plataforma conserva cursivas y negritas; el texto plano va de respaldo.
      const plano = formatear(texto, "texto");
      await navigator.clipboard.write([new ClipboardItem({ "text/html": new Blob([texto], { type: "text/html" }), "text/plain": new Blob([plano], { type: "text/plain" }) })]);
    } else await navigator.clipboard.writeText(texto);
  } catch { copiarClasico(texto, html); }
}

function Panel({ host }: { host: ToolHost }) {
  const id = host.scope.id;
  const a: Ajustes = { plataforma: "wattpad", cada: 7, proximo: today(), caps: {}, ...host.project.ext?.serial?.[id] };
  const set = (x: Partial<Ajustes>) => host.setProject((p) => ({ ...p, ext: { ...p.ext, serial: { ...p.ext?.serial, [id]: { ...a, ...x } } } }));
  const caps = scenes(host.scope).map((s) => s.scene);
  const plat = PLATAFORMAS.find((x) => x.id === a.plataforma) ?? PLATAFORMAS[0];
  const cal = calendario(caps.map((c) => c.id), a.caps, a.proximo, a.cada);
  const fecha = (d: string) => new Date(d + "T12:00").toLocaleDateString(host.lang, { weekday: "short", day: "numeric", month: "short" });
  return (
    <div className="panel serial">
      <h3>{L("Publicar por entregas", "Serial publishing")}</h3>
      <p className="muted">{L("Copia cada capítulo listo para pegar en la plataforma (con cursivas, sin imágenes) y lleva el calendario de lo que tienes en reserva.", "Copy each chapter ready to paste on the platform (italics kept, no images) and keep track of your backlog.")}</p>
      <div className="row">
        <label className="fld">{L("Dónde publicas", "Where you publish")} <select value={plat.id} onChange={(e) => set({ plataforma: e.target.value })}>{PLATAFORMAS.map((x) => <option key={x.id} value={x.id}>{x.id === "texto" ? L("Texto plano", "Plain text") : x.nombre}</option>)}</select></label>
        <label className="fld">{L("Un capítulo cada", "One chapter every")} <input type="number" min={1} className="goal" value={a.cada} onChange={(e) => set({ cada: Math.max(1, Math.floor(Number(e.target.value))) || 1 })} /> {L("días", "days")}</label>
        <label className="fld">{L("Próxima entrega", "Next release")} <input type="date" value={a.proximo} onChange={(e) => set({ proximo: e.target.value || today() })} /></label>
      </div>
      <p className={cal.reserva < 3 ? "warn" : ""}>{L(`En reserva: ${cal.reserva} ${cal.reserva === 1 ? "capítulo" : "capítulos"} (${cal.semanas} ${cal.semanas === 1 ? "semana" : "semanas"} a este ritmo).`, `Backlog: ${cal.reserva} ${cal.reserva === 1 ? "chapter" : "chapters"} (${cal.semanas} ${cal.semanas === 1 ? "week" : "weeks"} at this pace).`)}{cal.reserva < 3 && L(" Conviene escribir más antes de seguir publicando.", " Better write more before you keep publishing.")}</p>
      <table className="tabla-envios">
        <thead><tr><th>{L("Capítulo", "Chapter")}</th><th>{L("Palabras", "Words")}</th><th>{L("Publicado / previsto", "Published / planned")}</th><th /></tr></thead>
        <tbody>{caps.map((c) => {
          const pub = a.caps[c.id]?.publicado;
          return (
            <tr key={c.id}>
              <td><button className="link" onClick={() => host.openScene(c.id)}>{c.title}</button></td>
              <td>{countWords(c.content)}</td>
              <td>{pub ? `✓ ${fecha(pub)}` : <span className="muted">{fecha(cal.fechas[c.id])}</span>}</td>
              <td className="row">
                <button onClick={async () => {
                  try { await copiar(formatear(c.content ?? "", plat.formato), plat.formato === "html"); host.notify(L(`«${c.title}» copiado para ${plat.nombre}`, `“${c.title}” copied for ${plat.nombre}`)); }
                  catch { host.notify(L("⚠ No se pudo copiar al portapapeles.", "⚠ Couldn't copy to the clipboard.")); }
                }}>{L("Copiar", "Copy")}</button>
                <button onClick={() => set({ caps: { ...a.caps, [c.id]: { id: c.id, publicado: pub ? undefined : today() } }, ...(!pub && cal.fechas[c.id] === a.proximo ? { proximo: sumarDias(a.proximo, a.cada) } : {}) })}>
                  {pub ? L("Desmarcar", "Unmark") : L("Marcar publicado", "Mark published")}
                </button>
              </td>
            </tr>
          );
        })}</tbody>
      </table>
    </div>
  );
}

export const serial: ToolPlugin = { id: "serial", name: "Publicar por entregas", Panel };
