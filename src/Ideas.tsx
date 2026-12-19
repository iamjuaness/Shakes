import { useEffect, useRef, useState } from "react";
import { ESTADOS, type EstadoIdea, type Idea } from "./bandeja";
import { t } from "./i18n";

// Captura rápida y jardín: se abre con Ctrl+Shift+I desde cualquier espacio, guarda con Enter y devuelve el foco a donde estabas.
// Cada idea crece (semilla, brote, lista), se enlaza con otras y se convierte en escena o ficha.
export function Ideas({ ideas, ejercicio, onAdd, onRemove, onEstado, onVincular, onConvertir, onClose }: {
  ideas: Idea[]; ejercicio: () => string; onAdd: (texto: string) => void; onRemove: (id: string) => void;
  onEstado: (id: string, e: EstadoIdea) => void; onVincular: (a: string, b: string) => void; onConvertir: (id: string, tipo: "escena" | "ficha") => void; onClose: () => void;
}) {
  const [texto, setTexto] = useState("");
  const [reto, setReto] = useState("");
  const antes = useRef<Element | null>(document.activeElement); // para no perder el sitio donde escribías
  useEffect(() => () => { (antes.current as HTMLElement | null)?.focus?.(); }, []);
  const guardar = () => { if (texto.trim()) onAdd(texto); onClose(); };
  const nombre = (id: string) => ideas.find((i) => i.id === id)?.texto.slice(0, 30) ?? "?";
  return (
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && guardar()}>
      <div className="dialog ideas" role="dialog" aria-modal="true" aria-label={t("idea.titulo")}
        onKeyDown={(e) => { if (e.key === "Escape") { e.stopPropagation(); guardar(); } }}>
        <p><b>{t("idea.titulo")}</b></p>
        <textarea autoFocus rows={3} value={texto} placeholder={t("idea.ph")} onChange={(e) => setTexto(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); guardar(); } }} />
        <p className="hint">{t("idea.ayuda")}</p>
        <p><button onClick={() => setReto(ejercicio())}>{t("idea.ejercicio")}</button>{reto && <> <span className="reto">{reto}</span> <button onClick={() => { onAdd(reto); setReto(""); }}>{t("idea.guardarReto")}</button></>}</p>
        {ideas.length > 0 && (
          <ul className="options jardin">
            {ideas.map((i) => (
              <li key={i.id}>
                <span>{i.texto}</span>
                {i.convertida && <span className="muted">{t(i.convertida.tipo === "escena" ? "idea.esEscena" : "idea.esFicha")}</span>}
                <select aria-label={t("idea.estado")} value={i.estado ?? "semilla"} onChange={(e) => onEstado(i.id, e.target.value as EstadoIdea)}>
                  {ESTADOS.map((s) => <option key={s} value={s}>{t(`idea.${s}` as "idea.semilla")}</option>)}
                </select>
                {!i.convertida && <><button onClick={() => onConvertir(i.id, "escena")}>{t("idea.aEscena")}</button><button onClick={() => onConvertir(i.id, "ficha")}>{t("idea.aFicha")}</button></>}
                {ideas.length > 1 && (
                  <select aria-label={t("idea.vincular")} value="" onChange={(e) => e.target.value && onVincular(i.id, e.target.value)}>
                    <option value="">{t("idea.vincular")}</option>
                    {ideas.filter((o) => o.id !== i.id).map((o) => <option key={o.id} value={o.id}>{i.vinculos?.includes(o.id) ? "✓ " : ""}{o.texto.slice(0, 30)}</option>)}
                  </select>
                )}
                {i.vinculos?.map((v) => <span key={v} className="chip">{nombre(v)}</span>)}
                <button aria-label={t("idea.quitar")} title={t("idea.quitar")} onClick={() => onRemove(i.id)}>×</button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
