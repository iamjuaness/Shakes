// Emociones y sentidos: «mostrar, no contar». Señales físicas, gestos y sensaciones de cada emoción, y palabras por
// sentido. Clic en una señal = se copia para pegarla en el texto. Solo consulta: no guarda nada en el proyecto.
import { useState } from "react";
import { L, enIngles } from "../_comun/idioma";
import type { ToolHost, ToolPlugin } from "../types";
import { EMOCIONES, SENTIDOS } from "./datos";

async function copiar(s: string, host: ToolHost) {
  try { await navigator.clipboard.writeText(s); host.notify(L(`Copiado: «${s}»`, `Copied: “${s}”`)); }
  catch { host.notify(L("No se pudo copiar: selecciónalo con el ratón.", "Could not copy: select it with the mouse.")); }
}

function Panel({ host }: { host: ToolHost }) {
  const [i, setI] = useState(0);
  const lang = enIngles() ? "en" : "es";
  const emo = EMOCIONES[i][lang];
  const lista = (titulo: string, xs: string[]) => (
    <section>
      <h3>{titulo}</h3>
      <div className="row chips">{xs.map((x) => <button key={x} className="chip" title={L("Copiar", "Copy")} onClick={() => void copiar(x, host)}>{x}</button>)}</div>
    </section>
  );
  return (
    <div className="panel emociones">
      <p className="muted">{L("En vez de «estaba nerviosa», muestra lo que se ve y se siente. Elige una emoción; clic en una señal para copiarla.", "Instead of “she was nervous”, show what can be seen and felt. Pick an emotion; click a cue to copy it.")}</p>
      <div className="row chips" role="tablist" aria-label={L("Emociones", "Emotions")}>
        {EMOCIONES.map((x, k) => <button key={k} role="tab" aria-selected={k === i} className={k === i ? "on" : ""} onClick={() => setI(k)}>{x[lang].n}</button>)}
      </div>
      <h2>{emo.n}</h2>
      {lista(L("En el cuerpo", "In the body"), emo.cuerpo)}
      {lista(L("Lo que hace", "What they do"), emo.actos)}
      {lista(L("Por dentro", "Inside"), emo.dentro)}
      <p><b>{L("Cuando crece:", "When it grows:")}</b> {emo.mas}</p>
      <p className="muted">{L("Truco: elige una sola señal fuerte por momento; tres seguidas suenan a lista.", "Tip: pick one strong cue per moment; three in a row read like a list.")}</p>
      <h2>{L("Los cinco sentidos", "The five senses")}</h2>
      {SENTIDOS.map((s) => <div key={s.es[0]}>{lista(s[lang][0], s[lang][1])}</div>)}
    </div>
  );
}

export const emociones: ToolPlugin = { id: "emociones", name: "Emociones y sentidos", Panel };
