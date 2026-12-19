import { useEffect, useRef, useState } from "react";
import type { Idea } from "./bandeja";
import { t } from "./i18n";

// Captura rápida: se abre con Ctrl+Shift+I desde cualquier espacio, guarda con Enter y devuelve el foco a donde estabas.
export function Ideas({ ideas, onAdd, onRemove, onClose }: { ideas: Idea[]; onAdd: (texto: string) => void; onRemove: (id: string) => void; onClose: () => void }) {
  const [texto, setTexto] = useState("");
  const antes = useRef<Element | null>(document.activeElement); // para no perder el sitio donde escribías
  useEffect(() => () => { (antes.current as HTMLElement | null)?.focus?.(); }, []);
  const guardar = () => { if (texto.trim()) onAdd(texto); onClose(); };
  return (
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && guardar()}>
      <div className="dialog ideas" role="dialog" aria-modal="true" aria-label={t("idea.titulo")}
        onKeyDown={(e) => { if (e.key === "Escape") { e.stopPropagation(); guardar(); } }}>
        <p><b>{t("idea.titulo")}</b></p>
        <textarea autoFocus rows={3} value={texto} placeholder={t("idea.ph")} onChange={(e) => setTexto(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); guardar(); } }} />
        <p className="hint">{t("idea.ayuda")}</p>
        {ideas.length > 0 && (
          <ul className="options">
            {ideas.map((i) => (
              <li key={i.id}>
                <span>{i.texto}</span>
                <button aria-label={t("idea.quitar")} title={t("idea.quitar")} onClick={() => onRemove(i.id)}>×</button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
