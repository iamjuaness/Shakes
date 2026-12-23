import type { ReactNode } from "react";

export interface Crumb { label: string; onClick?: () => void }

// Where you are, from the mode to the parent of this page. The page itself is the title, not a crumb.
export const Crumbs = ({ items, label }: { items: Crumb[]; label: string }) => (
  <nav aria-label={label}><ol className="crumbs">{items.map((x, i) => <li key={i}>{x.onClick ? <button type="button" onClick={x.onClick}>{x.label}</button> : x.label}</li>)}</ol></nav>
);

// The header of every module but the manuscript: that one has its title on the page.
export function PageHeader({ crumbs, crumbsLabel, title, description, children }: { crumbs: Crumb[]; crumbsLabel: string; title: ReactNode; description?: string; children?: ReactNode }) {
  return (
    <header className="page-head">
      <div>
        {crumbs.length > 0 && <Crumbs items={crumbs} label={crumbsLabel} />}
        <h1>{title}</h1>
        {description && <p>{description}</p>}
      </div>
      {children && <div className="actions">{children}</div>}
    </header>
  );
}
