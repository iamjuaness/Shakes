import { L } from "../_comun/idioma";
import { guardar } from "../_comun/guardar";
import { Extension } from "@tiptap/react";
import { Plugin } from "@tiptap/pm/state";
import { plainText, scenes, today, totalWords } from "../../../src/tree";
import type { ToolHost, ToolPlugin } from "../types";
import { anotar, huella, informeHtml, totales } from "./proceso";
import type { Dia, Pegado, Registro } from "./proceso";

// Lo que pasa en el editor se acumula aquí y se vuelca al proyecto cada pocos segundos (no en cada tecla).
const B = { d: { tecleado: 0, pegado: 0, borrado: 0, minutos: 0 } as Dia, pegados: [] as Pegado[], minuto: 0 };
const activo = () => { const m = Math.floor(Date.now() / 60000); if (m !== B.minuto) { B.minuto = m; B.d.minutos++; } };
function volcar(host: ToolHost) {
  if (!B.d.tecleado && !B.d.pegado && !B.d.borrado && !B.d.minutos) return;
  const d = B.d, pegados = B.pegados;
  B.d = { tecleado: 0, pegado: 0, borrado: 0, minutos: 0 };
  B.pegados = [];
  host.setProject((p) => ({ ...p, ext: { ...p.ext, proceso: anotar(p.ext?.proceso, today(), d, pegados) } }));
}

const Registrar = (host: () => ToolHost) => Extension.create({
  name: "registroProceso",
  addProseMirrorPlugins: () => [new Plugin({
    props: {
      handleTextInput: (_v, _f, _t, text) => { B.d.tecleado += text.length; activo(); return false; },
      handleKeyDown: (_v, e) => {
        if (e.key === "Backspace" || e.key === "Delete") { B.d.borrado++; activo(); }
        else if (e.key === "Enter") { B.d.tecleado++; activo(); }
        return false;
      },
      handlePaste: (_v, _e, slice) => {
        const n = slice.content.textBetween(0, slice.content.size, "\n").length;
        if (n) { B.d.pegado += n; B.pegados.push({ fecha: new Date().toISOString(), cap: host().current?.id ?? "", n }); activo(); }
        return false;
      },
    },
    view: () => {
      const t = setInterval(() => volcar(host()), 8000);
      return { destroy: () => { clearInterval(t); volcar(host()); } };
    },
  })],
});

const textos = () => ({
  titulo: L("Registro del proceso de escritura", "Writing process record"), obra: L("Obra", "Work"), autor: L("Autoría declarada", "Stated author"),
  palabras: L("Palabras", "Words"), generado: L("Generado", "Generated"), periodo: L("Periodo registrado", "Recorded period"),
  tecleado: L("Tecleado", "Typed"), pegado: L("Pegado", "Pasted"), borrado: L("Borrados", "Deletions"), minutos: L("Minutos activos", "Active minutes"), dias: L("Días", "Days"),
  porDia: L("Día a día", "Day by day"), fecha: L("Fecha", "Date"), pegados: L("Pegados de 200 caracteres o más", "Pastes of 200 characters or more"), capitulo: L("Capítulo", "Chapter"), car: L("caracteres", "characters"),
  huella: L("Huella del texto (SHA-256)", "Text fingerprint (SHA-256)"),
  huellaD: L("Se calcula sobre el texto completo de la obra al generar el informe. Si cambia una sola letra, la huella cambia: así se comprueba que el informe corresponde a esta versión.", "Computed from the full text of the work when the report was generated. If a single letter changes, the fingerprint changes: this shows the report belongs to this version."),
  aviso: L("Este informe resume cómo se escribió el texto dentro de Shakes desde que se activó el registro: cuánto se tecleó, cuánto se pegó y cuándo. No prueba quién lo escribió ni detecta inteligencia artificial: un texto ajeno también puede teclearse. Es un registro del proceso, no un certificado de autoría.", "This report summarizes how the text was written inside Shakes since recording started: how much was typed, how much was pasted and when. It does not prove who wrote it or detect artificial intelligence: someone else's text can be typed too. It is a record of the process, not a certificate of authorship."),
});

function Panel({ host }: { host: ToolHost }) {
  const r: Registro | undefined = host.project.ext?.proceso;
  const t = r ? totales(r) : null;
  const n = (x: number) => x.toLocaleString(host.lang);
  const caps = Object.fromEntries(scenes(host.project.book).map((s) => [s.scene.id, s.scene.title]));
  async function informe() {
    if (!r) return;
    volcar(host);
    const html = informeHtml({ obra: host.scope.title, autor: host.scope.meta?.author ?? "", palabras: totalWords(host.scope), hash: await huella(plainText(host.scope)), registro: host.project.ext?.proceso ?? r, ahora: new Date().toISOString(), caps, tx: textos(), lang: host.lang });
    const f = await guardar(`${host.scope.title} - ${L("proceso de escritura", "writing process")}.html`, html, "text/html");
    if (f) host.notify(L(`Informe guardado: ${f}`, `Report saved: ${f}`));
  }
  return (
    <div className="panel proceso">
      <h3>{L("Registro del proceso", "Process record")}</h3>
      <p className="muted">{L("Mientras este plugin esté instalado, Shakes anota en tu proyecto cuánto tecleas, pegas y borras cada día, y los minutos con actividad. No guarda lo que escribes ni sale de tu equipo.", "While this plugin is installed, Shakes notes in your project how much you type, paste and delete each day, and the minutes with activity. It doesn't store what you write and nothing leaves your computer.")}</p>
      <p><strong>{L("No prueba autoría ni detecta IA: enseña tu proceso a quien te lo pida (editorial, concurso, docente).", "It doesn't prove authorship or detect AI: it shows your process to whoever asks (publisher, contest, teacher).")}</strong></p>
      {!r || !t ? <p>{L("Aún no hay nada registrado. Escribe un poco y vuelve.", "Nothing recorded yet. Write a bit and come back.")}</p> : <>
        <p>{L(`Desde el ${r.desde}: ${n(t.tecleado)} caracteres tecleados (${t.pctTecleado} %), ${n(t.pegado)} pegados, ${n(t.borrado)} borrados, ${n(t.minutos)} minutos activos en ${t.dias} ${t.dias === 1 ? "día" : "días"}.`, `Since ${r.desde}: ${n(t.tecleado)} characters typed (${t.pctTecleado}%), ${n(t.pegado)} pasted, ${n(t.borrado)} deletions, ${n(t.minutos)} active minutes over ${t.dias} ${t.dias === 1 ? "day" : "days"}.`)}</p>
        <button className="on" onClick={informe}>{L("Guardar informe (.html)", "Save report (.html)")}</button>
        {r.pegados.some((p) => p.n >= 200) && <>
          <h3>{L("Pegados grandes", "Large pastes")}</h3>
          <ul>{r.pegados.filter((p) => p.n >= 200).slice(-10).reverse().map((p, i) => <li key={i}>{p.fecha.slice(0, 16).replace("T", " ")} · {caps[p.cap] ?? "—"} · {n(p.n)} {L("caracteres", "characters")}</li>)}</ul>
        </>}
      </>}
    </div>
  );
}

export const proceso: ToolPlugin = { id: "proceso", name: "Registro del proceso", extensions: (host) => [Registrar(host)], Panel };
