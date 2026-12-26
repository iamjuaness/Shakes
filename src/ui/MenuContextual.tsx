import { useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";
import { createPortal } from "react-dom";

export interface Opcion { nombre: string; tecla?: string; run: () => void }

// A menu at a point of the screen: the one of the right click and of a button «⋯» (ARIA «menu» pattern). It takes the focus and gives it back.
export function MenuContextual({ x, y, nombre, opciones, onClose }: { x: number; y: number; nombre: string; opciones: Opcion[]; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null), antes = useRef<HTMLElement | null>(null), [sitio, setSitio] = useState({ left: x, top: y });
  const cerrar = () => { antes.current?.focus(); onClose(); };
  useLayoutEffect(() => {
    const el = ref.current!, r = el.getBoundingClientRect();
    antes.current = document.activeElement as HTMLElement | null;
    setSitio({ left: Math.max(8, Math.min(x, window.innerWidth - r.width - 8)), top: Math.max(8, Math.min(y, window.innerHeight - r.height - 8)) });
    el.querySelector<HTMLElement>("button")?.focus();
    const fuera = (e: Event) => { if (!el.contains(e.target as Node)) onClose(); };
    document.addEventListener("mousedown", fuera);
    return () => document.removeEventListener("mousedown", fuera);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const onKeyDown = (e: KeyboardEvent) => {
    const l = [...ref.current!.querySelectorAll<HTMLElement>("button")], i = l.indexOf(document.activeElement as HTMLElement), n = l.length;
    const a = e.key === "ArrowDown" ? (i + 1) % n : e.key === "ArrowUp" ? (i - 1 + n) % n : e.key === "Home" ? 0 : e.key === "End" ? n - 1 : -1;
    if (a >= 0) l[a].focus(); else if (e.key === "Escape" || e.key === "Tab") cerrar(); else return;
    e.preventDefault();
    e.stopPropagation();
  };
  return createPortal(
    <div ref={ref} className="sug-menu" role="menu" aria-label={nombre} style={sitio} onKeyDown={onKeyDown} onContextMenu={(e) => e.preventDefault()}>
      {opciones.map((o) => <button key={o.nombre} type="button" role="menuitem" tabIndex={-1} onClick={() => { cerrar(); o.run(); }}>{o.nombre}{o.tecla && <kbd>{o.tecla}</kbd>}</button>)}
    </div>, document.body);
}
