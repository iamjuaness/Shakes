import { useEffect, useRef } from "react";
import type { KeyboardEvent, ReactNode } from "react";

export interface TabItem { id: string; label: ReactNode }

// A row of tabs with one stop for the Tab key. The arrow keys, Home and End move the selection (ARIA «tabs» pattern).
// `className`: "tabs" for the navigation, "seg" for the sections of a view, "segmented" for a short choice.
export function Tabs({ items, value, onChange, label, className = "tabs" }: { items: TabItem[]; value: string | undefined; onChange: (id: string) => void; label: string; className?: string }) {
  const stop = items.some((x) => x.id === value) ? value : items[0]?.id; // no tab is selected: the first one takes the focus
  const row = useRef<HTMLDivElement>(null);
  // A narrow window shows only some of the tabs: the selected one is always in sight.
  useEffect(() => {
    const r = row.current!, tab = r.querySelector<HTMLElement>("[aria-selected=true]");
    if (tab && r.scrollWidth > r.clientWidth) r.scrollLeft += tab.getBoundingClientRect().left - r.getBoundingClientRect().left - (r.clientWidth - tab.offsetWidth) / 2;
  }, [value]);
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const i = items.findIndex((x) => x.id === (e.target as HTMLElement).dataset.tab), n = items.length;
    const to = e.key === "ArrowRight" ? (i + 1) % n : e.key === "ArrowLeft" ? (i - 1 + n) % n : e.key === "Home" ? 0 : e.key === "End" ? n - 1 : -1;
    if (i < 0 || to < 0) return;
    e.preventDefault();
    e.currentTarget.querySelectorAll<HTMLElement>("[role=tab]")[to].focus();
    onChange(items[to].id);
  };
  return (
    <div ref={row} className={className} role="tablist" aria-label={label} onKeyDown={onKeyDown}>
      {items.map((x) => <button key={x.id} type="button" role="tab" data-tab={x.id} aria-selected={x.id === value} tabIndex={x.id === stop ? 0 : -1} onClick={() => onChange(x.id)}>{x.label}</button>)}
    </div>
  );
}
