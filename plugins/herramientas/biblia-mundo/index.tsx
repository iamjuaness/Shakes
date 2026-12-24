// Biblia del mundo: el «wiki» de la obra por áreas (geografía, historia, religión, poder, economía…). Cada área trae
// preguntas guía y admite entradas propias (una ciudad, un dios, una ley). Datos en project.ext.biblia (comunes a la saga).
import { L } from "../../../src/comun/idioma";
import { guardar } from "../../../src/comun/guardar";
import { Cuestionario, aMarkdown, avance } from "../../../src/comun/preguntas";
import type { Respuestas } from "../../../src/comun/preguntas";
import { confirmAsk } from "../../../src/dialog";
import type { ToolHost, ToolPlugin } from "../types";
import { AREAS } from "./datos";
import { Icon } from "../../../src/ui/Icon";

export interface Entrada { id: string; area: string; titulo: string; texto: string }
export interface Biblia { resp: Respuestas; entradas: Entrada[] }
const VACIA: Biblia = { resp: {}, entradas: [] };

// Markdown de toda la biblia: respuestas y entradas de cada área.
export function bibliaMd(titulo: string, b: Biblia): string {
  const partes = AREAS().flatMap((a) => {
    const resp = aMarkdown([a], b.resp, 3).replace(/^### .*\n\n/, "");
    const ent = b.entradas.filter((e) => e.area === a.id && (e.titulo.trim() || e.texto.trim())).map((e) => `### ${e.titulo.trim() || L("Sin título", "Untitled")}\n\n${e.texto.trim()}`);
    return resp || ent.length ? [`## ${a.titulo}\n\n${[resp, ...ent].filter(Boolean).join("\n\n")}`] : [];
  });
  return `# ${L("Biblia del mundo", "World bible")}: ${titulo}\n\n${partes.join("\n\n")}\n`;
}

function Panel({ host }: { host: ToolHost }) {
  const b: Biblia = { ...VACIA, ...host.project.ext?.biblia };
  const poner = (x: Partial<Biblia>) => host.setDatos((d) => ({ ...VACIA, ...d, ...x }));
  const areas = AREAS(), av = avance(areas, b.resp);
  const cambiar = (id: string, x: Partial<Entrada>) => poner({ entradas: b.entradas.map((e) => (e.id === id ? { ...e, ...x } : e)) });
  return (
    <div className="panel biblia">
      <p className="muted">{L("Responde lo que te sirva, en el orden que quieras: nada es obligatorio. Las preguntas sin responder no salen al guardar.", "Answer whatever helps, in any order: nothing is required. Unanswered questions are left out when saving.")}</p>
      <div className="row">
        <progress value={av.hechas} max={av.total} aria-label={L("Avance", "Progress")} />
        <span className="muted">{L(`${av.hechas} de ${av.total} preguntas · ${b.entradas.length} entradas`, `${av.hechas} of ${av.total} questions · ${b.entradas.length} entries`)}</span>
        <span className="spacer" style={{ flex: 1 }} />
        <button onClick={async () => { const n = await guardar(`${host.project.book.title} - ${L("biblia del mundo", "world bible")}.md`, bibliaMd(host.project.book.title, b), "text/markdown"); if (n) host.notify(L(`Guardado: ${n}`, `Saved: ${n}`)); }}>{L("Guardar como Markdown", "Save as Markdown")}</button>
      </div>
      <Cuestionario grupos={areas} resp={b.resp} onResp={(k, v) => poner({ resp: { ...b.resp, [k]: v } })} extra={(a) => (
        <div className="entradas">
          {b.entradas.filter((e) => e.area === a.id).map((e) => (
            <div key={e.id} className="entrada">
              <div className="row">
                <input className="grow" aria-label={L("Título de la entrada", "Entry title")} placeholder={L("Título (una ciudad, un dios, una ley…)", "Title (a city, a god, a law…)")} value={e.titulo} onChange={(x) => cambiar(e.id, { titulo: x.target.value })} />
                <button className="icon" aria-label={L("Quitar entrada", "Remove entry")} title={L("Quitar entrada", "Remove entry")} onClick={async () => { if (await confirmAsk(L(`¿Quitar «${e.titulo || "sin título"}» y su texto? No se puede deshacer.`, `Remove “${e.titulo || "untitled"}” and its text? You cannot undo this.`), L("Quitar entrada", "Remove entry"))) poner({ entradas: b.entradas.filter((y) => y.id !== e.id) }); }}><Icon name="close" /></button>
              </div>
              <textarea rows={3} aria-label={L("Descripción", "Description")} value={e.texto} onChange={(x) => cambiar(e.id, { texto: x.target.value })} />
            </div>
          ))}
          <button onClick={() => poner({ entradas: [...b.entradas, { id: crypto.randomUUID(), area: a.id, titulo: "", texto: "" }] })}>+ {L("Entrada propia", "Own entry")}</button>
        </div>
      )} />
    </div>
  );
}

export default { Panel } satisfies ToolPlugin;
