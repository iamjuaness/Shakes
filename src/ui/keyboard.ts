// The keyboard in the parts that the browser does not know (INT-03): a drawing in SVG, and a side panel that is not a dialog.
import { useLayoutEffect, useState } from "react";
import type { KeyboardEvent, RefObject } from "react";

const DIRECTIONS: Record<string, [number, number]> = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowUp: [0, -1] };

// Put these on an element of a drawing: Enter and Space press it. Only the `stop` gets the Tab key; the arrows go to the others.
export const pressable = (label: string, run: () => void, stop: boolean) => ({
  role: "button", tabIndex: stop ? 0 : -1, "aria-label": label,
  onKeyDown: (e: KeyboardEvent) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); run(); } },
});

// Put it in `onKeyDown` of the <svg>. An arrow goes to the nearest element in that direction, so it also works in a tree or in a map.
export function moveInDrawing(e: KeyboardEvent<SVGSVGElement>) {
  const d = DIRECTIONS[e.key], from = (e.target as Element).closest("[role=button]");
  if (!d || !from || e.shiftKey || e.ctrlKey || e.altKey || e.metaKey) return;
  e.preventDefault();
  const middle = (el: Element) => { const r = el.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; };
  const [x, y] = middle(from);
  let best: SVGElement | null = null, least = Infinity;
  for (const el of e.currentTarget.querySelectorAll<SVGElement>("[role=button]")) {
    const [a, b] = middle(el), ahead = (a - x) * d[0] + (b - y) * d[1], aside = Math.abs((a - x) * d[1]) + Math.abs((b - y) * d[0]);
    if (ahead > 1 && ahead + aside * 3 < least) { least = ahead + aside * 3; best = el; }
  }
  best?.focus();
}

// A side panel: when it closes with the focus inside, the focus goes back to the element that had it.
export function useFocusBack(ref: RefObject<HTMLElement | null>) {
  const [before] = useState(() => document.activeElement as HTMLElement | null);
  useLayoutEffect(() => {
    const el = ref.current;
    return () => { if (el?.contains(document.activeElement)) before?.focus(); }; // before React removes it, as in Modal.tsx
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
}
