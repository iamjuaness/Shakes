import { useLayoutEffect, useRef } from "react";
import type { ReactNode } from "react";

// A native <dialog>: the browser keeps the focus inside, blocks the page and gives the focus back at the end.
// The element with `data-autofocus` gets the focus first. Escape and a click outside call `onClose`.
export function Modal({ label, className = "", onClose, children }: { label: string; className?: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const d = ref.current!;
    d.showModal();
    d.querySelector<HTMLElement>("[data-autofocus]")?.focus();
    return () => d.close(); // before React removes it: without this, the focus does not go back
  }, []);
  return (
    <dialog ref={ref} className={`modal ${className}`} aria-label={label}
      onCancel={(e) => { e.preventDefault(); onClose(); }}
      onKeyDown={(e) => { if (e.key === "Escape") e.stopPropagation(); }} // the application uses Escape to leave the concentration mode
      onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      {children}
    </dialog>
  );
}
