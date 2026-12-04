import { L } from "../_comun/idioma";
import { useReducer } from "react";
import { Extension } from "@tiptap/react";
import { Plugin } from "@tiptap/pm/state";
import type { ToolPlugin } from "../types";

// Escribir sin poder borrar: el primer borrador sale entero y se corrige después. Estado del módulo: vale para todos los capítulos.
const CLAVE = "shakes.soloAvanzar";
const S = { on: typeof localStorage !== "undefined" && localStorage.getItem(CLAVE) === "1", evitados: 0, pinta: () => {} };
export const borra = (e: { key: string; ctrlKey?: boolean; metaKey?: boolean }) => e.key === "Backspace" || e.key === "Delete" || (!!(e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "x");
const evita = () => { S.evitados++; S.pinta(); return true; };

const SoloAvanzar = Extension.create({
  name: "soloAvanzar",
  addProseMirrorPlugins: () => [new Plugin({
    props: {
      handleKeyDown: (_v, e) => (S.on && borra(e) ? evita() : false),
      // Con texto seleccionado, escribir no lo sustituye: se añade detrás.
      handleTextInput: (view, from, to, text) => {
        if (!S.on || from === to) return false;
        view.dispatch(view.state.tr.insertText(text, to));
        return true;
      },
      handleDOMEvents: {
        cut: (_v, e) => { if (!S.on) return false; e.preventDefault(); return evita(); },
        beforeinput: (_v, e) => { if (!S.on || !/^delete/.test((e as InputEvent).inputType)) return false; e.preventDefault(); return evita(); }, // teclados del móvil
      },
    },
  })],
});

function Overlay() {
  const [, tick] = useReducer((x) => x + 1, 0);
  S.pinta = tick;
  const cambiar = () => { S.on = !S.on; S.evitados = 0; localStorage.setItem(CLAVE, S.on ? "1" : "0"); tick(); };
  return (
    <div className="solo-avanzar">
      <button className={S.on ? "on" : ""} aria-pressed={S.on} title={L("Mientras está activo no se puede borrar: escribe hacia delante y corrige después.", "While on, you can't delete: keep writing forward and fix it later.")} onClick={cambiar}>
        ⏩ {L("Solo avanzar", "Forward only")}
      </button>
      {S.on && S.evitados > 0 && <span className="muted">{L(`${S.evitados} borrados evitados`, `${S.evitados} deletions blocked`)}</span>}
    </div>
  );
}

export const soloAvanzar: ToolPlugin = { id: "solo-avanzar", name: "Solo avanzar", extensions: () => [SoloAvanzar], Overlay };
