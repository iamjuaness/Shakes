import { L } from "../../../src/comun/idioma";
import { guardar } from "../../../src/comun/guardar";
import { confirmAsk } from "../../../src/dialog";
import { today } from "../../../src/tree";
import type { ToolHost, ToolPlugin } from "../types";
import { ESTADOS, TIPOS, csv, limite, resumen, vencidos } from "./envios";
import type { Envio, Estado, Tipo } from "./envios";
import { Icon } from "../../../src/ui/Icon";

const tipoN = (x: Tipo) => ({ agente: L("Agente", "Agent"), editorial: L("Editorial", "Publisher"), revista: L("Revista", "Magazine"), concurso: L("Concurso", "Contest"), otro: L("Otro", "Other") })[x];
const estadoN = (x: Estado) => ({ enviado: L("Enviado, esperando", "Sent, waiting"), pidio: L("Pidió el manuscrito", "Requested manuscript"), oferta: L("Oferta", "Offer"), rechazo: L("Rechazo", "Rejection"), sinrespuesta: L("Sin respuesta", "No response"), retirado: L("Retirado", "Withdrawn") })[x];

function Panel({ host }: { host: ToolHost }) {
  const id = host.scope.id;
  const lista: Envio[] = host.project.ext?.envios?.[id] ?? [];
  const poner = (l: Envio[]) => host.setDatos((d) => ({ ...d, [id]: l }));
  const cambiar = (eid: string, x: Partial<Envio>) => poner(lista.map((e) => (e.id === eid ? { ...e, ...x } : e)));
  const hoy = today(), r = resumen(lista), tarde = new Set(vencidos(lista, hoy).map((e) => e.id));
  const orden = [...lista].sort((a, b) => b.fecha.localeCompare(a.fecha));
  const nuevo = () => poner([...lista, { id: crypto.randomUUID(), destino: "", tipo: "agente", fecha: hoy, estado: "enviado", semanas: 8, notas: "" }]);
  return (
    <div className="panel envios">
      <h3>{L("Envíos de", "Submissions of")} «{host.scope.title}»</h3>
      <p className="muted">{L("Anota a quién mandas la obra (agentes, editoriales, revistas, concursos) y en qué queda cada envío. Si pasa el plazo que anuncian, te avisa.", "Log who you send the work to (agents, publishers, magazines, contests) and how each one ends. If their stated reply time passes, you get a warning.")}</p>
      {r.total > 0 && <p>{L(`${r.total} envíos · ${r.abiertos} esperando · ${r.interes} con interés (${r.tasa} %)`, `${r.total} submissions · ${r.abiertos} waiting · ${r.interes} with interest (${r.tasa}%)`)}</p>}
      {tarde.size > 0 && <p className="warn">{tarde.size === 1 ? L("Uno lleva más del plazo sin respuesta: escribe para preguntar o márcalo «Sin respuesta».", "One is past its reply time: follow up or mark it “No response”.") : L(`${tarde.size} llevan más del plazo sin respuesta: escribe para preguntar o márcalos «Sin respuesta».`, `${tarde.size} are past their reply time: follow up or mark them “No response”.`)}</p>}
      <div className="row"><button className="on" onClick={nuevo}>+ {L("Envío", "Submission")}</button>
        {lista.length > 0 && <button onClick={async () => { const n = await guardar(`${host.scope.title} - ${L("envíos", "submissions")}.csv`, csv(orden, [L("Destino", "To"), L("Tipo", "Type"), L("Fecha", "Date"), L("Estado", "Status"), L("Semanas", "Weeks"), L("Plazo", "Due"), L("Notas", "Notes")]), "text/csv"); if (n) host.notify(L(`Guardado: ${n}`, `Saved: ${n}`)); }}>{L("Guardar como hoja de cálculo (.csv)", "Save as spreadsheet (.csv)")}</button>}
      </div>
      {lista.length > 0 && (
        <table className="tabla-envios">
          <thead><tr><th>{L("Destino", "To")}</th><th>{L("Tipo", "Type")}</th><th>{L("Fecha", "Date")}</th><th>{L("Estado", "Status")}</th><th title={L("Plazo de respuesta que anuncian", "Stated reply time")}>{L("Semanas", "Weeks")}</th><th>{L("Notas", "Notes")}</th><th /></tr></thead>
          <tbody>{orden.map((e) => (
            <tr key={e.id} className={tarde.has(e.id) ? "tarde" : ""}>
              <td><input aria-label={L("Destino", "To")} placeholder={L("Nombre de la agencia, editorial…", "Agency, publisher…")} value={e.destino} onChange={(x) => cambiar(e.id, { destino: x.target.value })} /></td>
              <td><select aria-label={L("Tipo", "Type")} value={e.tipo} onChange={(x) => cambiar(e.id, { tipo: x.target.value as Tipo })}>{TIPOS.map((t) => <option key={t} value={t}>{tipoN(t)}</option>)}</select></td>
              <td><input type="date" aria-label={L("Fecha", "Date")} value={e.fecha} onChange={(x) => cambiar(e.id, { fecha: x.target.value })} /></td>
              <td><select aria-label={L("Estado", "Status")} value={e.estado} onChange={(x) => cambiar(e.id, { estado: x.target.value as Estado })}>{ESTADOS.map((t) => <option key={t} value={t}>{estadoN(t)}</option>)}</select></td>
              <td><input type="number" min={0} className="goal" aria-label={L("Semanas", "Weeks")} title={limite(e) ? L(`Hasta el ${limite(e)}`, `Until ${limite(e)}`) : ""} value={e.semanas || ""} onChange={(x) => cambiar(e.id, { semanas: Math.max(0, Math.floor(Number(x.target.value))) || 0 })} /></td>
              <td><input aria-label={L("Notas", "Notes")} value={e.notas} onChange={(x) => cambiar(e.id, { notas: x.target.value })} /></td>
              <td><button className="icon" aria-label={L("Quitar", "Remove")} title={L("Quitar", "Remove")} onClick={async () => { if (await confirmAsk(L(`¿Quitar el envío a «${e.destino || "—"}»? No se puede deshacer.`, `Remove the submission to “${e.destino || "—"}”? You cannot undo this.`), L("Quitar", "Remove"))) poner(lista.filter((y) => y.id !== e.id)); }}><Icon name="close" /></button></td>
            </tr>
          ))}</tbody>
        </table>
      )}
    </div>
  );
}

export default { Panel } satisfies ToolPlugin;
