import { useEffect, useRef } from "react";
import type { KeyboardEvent, ReactNode } from "react";
import { Icon } from "./Icon";

// A menu of the top bar, on <details>: it opens without JavaScript state. It closes when you choose a button, click outside,
// press Escape or move the focus away. The arrow keys go through the buttons. Fields inside do not close it.
export function Menu({ label, className = "", children }: { label: ReactNode; className?: string; children: ReactNode }) {
  const ref = useRef<HTMLDetailsElement>(null);
  const close = () => { const d = ref.current; if (d) [d, ...d.querySelectorAll("details")].forEach((x) => (x.open = false)); };
  useEffect(() => {
    const out = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) close(); };
    document.addEventListener("mousedown", out);
    return () => document.removeEventListener("mousedown", out);
  }, []);
  // The button that you chose is not on the screen after the menu closes. The focus goes to the menu, and a dialog or a panel gives it back there (INT-03).
  const chosen = () => { const d = ref.current!, inside = d.contains(document.activeElement); close(); if (inside) d.querySelector("summary")!.focus(); };
  const onKeyDown = (e: KeyboardEvent<HTMLDetailsElement>) => {
    const d = e.currentTarget, summary = d.querySelector("summary")!;
    if (e.key === "Escape" && d.open) { e.stopPropagation(); close(); return summary.focus(); } // the application also uses Escape
    if ((e.key !== "ArrowDown" && e.key !== "ArrowUp") || (e.target as HTMLElement).matches("input, select")) return;
    e.preventDefault();
    d.open = true;
    const stops = [...d.querySelectorAll<HTMLElement>("summary, button:not(:disabled), input, select")].filter((x) => x.getClientRects().length); // a closed submenu has no boxes
    const i = stops.indexOf(document.activeElement as HTMLElement), n = stops.length;
    stops[(i + (e.key === "ArrowDown" ? 1 : -1) + n) % n]?.focus();
  };
  return (
    <details ref={ref} className={`menu ${className}`} onKeyDown={onKeyDown} onBlur={(e) => { if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) close(); }}>
      <summary>{label}<Icon name="down" /></summary>
      <div onClick={(e) => { if ((e.target as HTMLElement).closest("button")) chosen(); }}>{children}</div>
    </details>
  );
}

export const Submenu = ({ label, children }: { label: string; children: ReactNode }) => (
  <details className="submenu" name="submenu"><summary>{label}<Icon name="down" /></summary><div>{children}</div></details>
);
