import { L } from "../../../src/comun/idioma";
import { useState } from "react";
import { listaEscenas } from "../../../src/tree";
import type { ToolHost, ToolPlugin } from "../types";
import { Icon } from "../../../src/ui/Icon";

const mes = (y: number, m: number) => new Date(y, m - 1, 1).toLocaleDateString(L("es", "en"), { month: "long" });

function Panel({ host }: { host: ToolHost }) {
  // Only the scenes with a full date. The page «Cronología» of the app shows all of them.
  const fechas = listaEscenas(host.project.book).flatMap((x) => { const f = x.datos?.fecha; return f?.mes && f.dia ? [{ id: x.id, titulo: x.titulo, iso: [String(f.año).padStart(4, "0"), String(f.mes).padStart(2, "0"), String(f.dia).padStart(2, "0")].join("-") }] : []; });
  const first = fechas.map((x) => x.iso).sort()[0];
  const [ym, setYm] = useState(() => (first ?? new Date().toLocaleDateString("sv")).slice(0, 7));
  const [y, m] = ym.split("-").map(Number);
  const go = (d: number) => { const t = new Date(y, m - 1 + d, 1); setYm(`${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, "0")}`); };
  const lead = (new Date(y, m - 1, 1).getDay() + 6) % 7; // semana desde el lunes
  const days = new Date(y, m, 0).getDate();
  return (
    <div className="panel">
      <div className="row"><button className="icon" aria-label={L("Mes anterior", "Previous month")} onClick={() => go(-1)}><Icon name="back" /></button><b>{mes(y, m)} {y}</b><button className="icon" aria-label={L("Mes siguiente", "Next month")} onClick={() => go(1)}><Icon name="forward" /></button>
        <span className="muted">{fechas.length} {L("escenas con fecha (la fecha se pone en «Datos de la escena», bajo el título)", "dated scenes (set the date in “Scene details”, under the title)")}</span></div>
      <div className="cal">
        {L("L M X J V S D", "Mo Tu We Th Fr Sa Su").split(" ").map((d) => <b key={d} className="muted">{d}</b>)}
        {Array.from({ length: lead }, (_, i) => <div key={"e" + i} />)}
        {Array.from({ length: days }, (_, i) => {
          const iso = `${ym}-${String(i + 1).padStart(2, "0")}`;
          return (
            <div key={iso} className="day">
              {i + 1}
              {fechas.filter((x) => x.iso === iso).map((x) => <button key={x.id} className="chip" onClick={() => host.openScene(x.id)}>{x.titulo}</button>)}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default { Panel } satisfies ToolPlugin;
