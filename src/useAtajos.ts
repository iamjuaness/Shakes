// The keys of the app (the table is in `atajos.ts`), and Esc, which leaves the concentration. `ultimas` always has the functions of the last render.
import { useEffect, useRef } from "react";
import { accionDe, comboDe, type IdDe } from "./atajos";
import { getSettings } from "./settings";

export interface Atajos { hidden: boolean; acciones: Record<IdDe<"app">, () => void>; escape: () => void; deshacer: (rehacer: boolean) => void }
export function useAtajos(a: Atajos) {
  const ultimas = useRef(a);
  ultimas.current = a;
  useEffect(() => {
    const f = (e: KeyboardEvent) => {
      if (ultimas.current.hidden) return;
      if (e.key === "Escape") return ultimas.current.escape();
      const combo = comboDe(e), { atajos } = getSettings(), id = accionDe(combo, atajos, "app");
      if (id) { e.preventDefault(); return ultimas.current.acciones[id](); }
      // Ctrl+Z fuera de donde se escribe: el árbol. Dentro, cada campo deshace lo suyo.
      const paso = accionDe(combo, atajos, "editor");
      if ((paso === "deshacer" || paso === "rehacer") && !(e.target as HTMLElement).closest?.("input, textarea, select, [contenteditable=true], dialog")) { e.preventDefault(); ultimas.current.deshacer(paso === "rehacer"); }
    };
    window.addEventListener("keydown", f);
    return () => window.removeEventListener("keydown", f);
  }, []);
}
