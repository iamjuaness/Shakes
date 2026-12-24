// Chat Stories: se escribe como un guion y se ve como un teléfono. Las historias viven en project.ext.chatStories.
import { useMemo, useState } from "react";
import { confirmAsk } from "../../../src/dialog";
import { Cabecera } from "../../../src/comun/formulario";
import { guardar as guardarArchivo } from "../../../src/comun/guardar";
import type { ToolHost, ToolPlugin } from "../types";
import { TEMAS, burbujas, cssChat, leer, paginaHtml, textoPlano, type Historia, type Tema } from "./chat";
import { Empty } from "../../../src/ui/States";

const EJEMPLO = `# Las líneas con # no salen. Escribe «Nombre: mensaje». El primero que habla va a la derecha.
Ana: ¿Dónde estás?
Luis: En camino
Luis: el tren se ha parado
[20 minutos después]
Ana: Luis.
Ana: Sé lo de la carta.
Luis: [foto] el andén vacío
Luis: Déjame explicarte`;

function Panel({ host: h }: { host: ToolHost }) {
  const es = h.lang === "es";
  const L = (a: string, b: string) => (es ? a : b);
  const historias: Historia[] = h.project.ext?.chatStories ?? [];
  const [sel, setSel] = useState("");
  const hi = historias.find((x) => x.id === sel) ?? historias[0];
  const guardar = (l: Historia[]) => h.setDatos(() => l);
  const poner = (patch: Partial<Historia>) => guardar(historias.map((x) => (x.id === hi!.id ? { ...x, ...patch } : x)));
  const chat = useMemo(() => leer(hi?.guion ?? "", hi?.yo), [hi?.guion, hi?.yo]);
  const cabecera = (
    <Cabecera items={historias.map((x) => ({ ...x, nombre: x.titulo }))} actual={hi && { ...hi, nombre: hi.titulo }} onSelect={setSel}
      onChange={(l) => guardar(l.map(({ nombre, ...x }) => ({ ...x, titulo: nombre })))}
      crear={(id, nombre) => ({ id, nombre, titulo: nombre, guion: EJEMPLO, tema: "claro" as Tema })}
      textos={{ nuevo: L("+ Chat", "+ Chat"), pedir: L("Título del chat", "Chat title"), borrar: L("Borrar chat", "Delete chat"), nombre: L("Título del chat", "Chat title"), confirmar: (n) => L(`¿Borrar el chat «${n}»? No se puede deshacer.`, `Delete the chat “${n}”? You cannot undo this.`) }} />
  );
  if (!hi) return <div className="panel chats">{cabecera}<Empty icon="tools" text={L("Crea un chat y escríbelo como un guion: «Ana: hola». Verás las burbujas al instante.", "Create a chat and write it like a script: “Ana: hi”. You will see the bubbles at once.")} /></div>;
  const exportar = async () => { const n = await guardarArchivo(`${hi.titulo || "chat"}.html`, paginaHtml(hi, chat, es), "text/html"); if (n) h.notify(L(`Guardado «${n}»`, `Saved “${n}”`)); };
  const copiar = async () => { await navigator.clipboard?.writeText(textoPlano(chat)); h.notify(L("Chat copiado como texto", "Chat copied as text")); };
  return (
    <div className="panel chats">
      <style>{CSS + cssChat(hi.tema)}</style>
      {cabecera}
      <div className="cs-cols">
        <div>
          <textarea className="cs-guion" aria-label={L("Guion del chat", "Chat script")} rows={16} value={hi.guion} onChange={(e) => poner({ guion: e.target.value })} spellCheck={false} />
          <div className="row">
            {chat.personas.map((p) => <button key={p} className={p === chat.yo ? "on" : ""} aria-pressed={p === chat.yo} title={L("Poner a la derecha", "Put on the right")} onClick={() => poner({ yo: p })}>{p}</button>)}
            <button onClick={() => poner({ guion: hi.guion.replace(/\s*$/, "\n") + (chat.personas[chat.mensajes.length % 2 ? 0 : 1] ?? chat.personas[0] ?? L("Nombre", "Name")) + ": " })}>{L("+ Mensaje", "+ Message")}</button>
          </div>
          <div className="row">
            <label>{L("Estilo", "Style")}<select value={hi.tema} onChange={(e) => poner({ tema: e.target.value as Tema })}>{TEMAS.map(([id, a, b]) => <option key={id} value={id}>{es ? a : b}</option>)}</select></label>
            <label>{L("Ritmo de la página", "Page pace")}<select value={hi.ritmo ?? 1} onChange={(e) => poner({ ritmo: Number(e.target.value) })}><option value={0.5}>{L("Rápido", "Fast")}</option><option value={1}>{L("Normal", "Normal")}</option><option value={1.8}>{L("Lento", "Slow")}</option></select></label>
          </div>
          <div className="row"><button className="on" onClick={exportar}>{L("Exportar página HTML", "Export HTML page")}</button><button onClick={copiar}>{L("Copiar como texto", "Copy as text")}</button>
            <button onClick={async () => { if (await confirmAsk(L("¿Volver al ejemplo? Se pierde el guion actual y no se puede deshacer.", "Reset to the example? The current script is lost and you cannot undo this."), L("Volver al ejemplo", "Reset to the example"))) poner({ guion: EJEMPLO }); }}>{L("Ejemplo", "Example")}</button></div>
          {chat.avisos.length > 0 && <ul className="avisos">{chat.avisos.map((a) => <li key={a}>{a}</li>)}</ul>}
          <p className="muted">{L("«[2 horas después]» pone una nota. «Luis: [foto] el andén» pone una imagen. Una línea sin nombre continúa el mensaje anterior. «#» es un comentario.", "“[2 hours later]” adds a note. “Luis: [photo] the platform” adds an image. A line with no name continues the previous message. “#” is a comment.")}</p>
        </div>
        <div className="cs-tel" aria-label={L("Vista previa", "Preview")}>
          <div className="cs-barra">{hi.titulo}</div>
          <div className="chat" dangerouslySetInnerHTML={{ __html: burbujas(chat) }} />
        </div>
      </div>
    </div>
  );
}

const CSS = `.chats .cs-cols{display:grid;grid-template-columns:minmax(0,1fr) 320px;gap:18px;align-items:start}@media(max-width:900px){.chats .cs-cols{grid-template-columns:1fr}}
.cs-guion{width:100%;font-family:ui-monospace,monospace;font-size:13px;box-sizing:border-box}.chats .row{flex-wrap:wrap;gap:8px;margin:8px 0;align-items:flex-end}.chats label{display:flex;flex-direction:column;font-size:12px;gap:2px}
.cs-tel{border:6px solid #222;border-radius:26px;overflow:hidden;height:560px;display:flex;flex-direction:column;background:#000}.cs-tel .chat{flex:1;overflow:auto}
.cs-barra{background:#222;color:#fff;padding:8px 14px;font-weight:600;font-size:14px}`;

export default { Panel } satisfies ToolPlugin;
