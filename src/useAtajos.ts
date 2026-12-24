// Atajos: Ctrl+S/Shift+S/N/O/F/, y Esc (salir de concentración). `ultimas` guarda siempre las funciones del último render.
import { useEffect, useRef } from "react";

export interface Atajos { hidden: boolean; teclas: Record<string, () => void>; escape: () => void; deshacer: (rehacer: boolean) => void }
export function useAtajos(a: Atajos) {
  const ultimas = useRef(a);
  ultimas.current = a;
  useEffect(() => {
    const f = (e: KeyboardEvent) => {
      if (ultimas.current.hidden) return;
      if (e.key === "Escape") return ultimas.current.escape();
      if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
      const k = e.shiftKey && ["s", "i"].includes(e.key.toLowerCase()) ? e.key.toUpperCase() : e.key.toLowerCase();
      // Ctrl+Z fuera de donde se escribe: el árbol. Dentro, cada campo deshace lo suyo.
      if ((k === "z" || k === "y") && !(e.target as HTMLElement).closest?.("input, textarea, select, [contenteditable=true], dialog")) { e.preventDefault(); return ultimas.current.deshacer(k === "y" || e.shiftKey); }
      const run = ultimas.current.teclas[k];
      if (run) { e.preventDefault(); run(); }
    };
    window.addEventListener("keydown", f);
    return () => window.removeEventListener("keydown", f);
  }, []);
}
