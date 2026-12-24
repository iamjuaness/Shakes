import { useState } from "react";
import type { KeyboardEvent, ReactNode } from "react";
import { ACEPTA, Kind, Node, conTexto, etiqueta, formatoDe } from "./tree";
import { nombreTramo, tramos, type Tramo } from "./tramos";
import { ask, confirmAsk } from "./dialog";
import { t } from "./i18n";
import type { EnPapelera } from "./papelera";
import { Icon } from "./ui/Icon";

interface Props {
  book: Node;
  selected: string;
  onSelect: (id: string) => void;
  onAdd: (id: string, kind?: Kind) => void;
  onRemove: (id: string) => void;
  onRename: (id: string, title: string) => void;
  onMove: (id: string, targetId: string) => void;
  onEscribir: () => void; // pasa el foco al texto
  onEscena: (x: Tramo) => void; // a scene of a chapter (ESC-01): only the chapters with more than one show them
  onTitulo: (x: Tramo, titulo: string) => void;
  onShift: (id: string, dir: -1 | 1) => void;
}

// Lo borrado del árbol y de las fichas, al final de los dos. Vaciarla es lo único que borra de verdad.
export function Papelera({ lista, onDevolver, onVaciar }: { lista: EnPapelera[]; onDevolver: (id: string) => void; onVaciar: () => void }) {
  if (!lista.length) return null;
  return (
    <details className="papelera">
      <summary>{t("pap.titulo")} ({lista.length})</summary>
      <ul>
        {lista.map((x) => {
          const nombre = x.nodo?.title ?? x.ficha!.name;
          return <li key={x.id}><span title={`${nombre} · ${new Date(x.borrado).toLocaleString()}`}>{nombre}</span><button aria-label={t("pap.devolver", { t: nombre })} onClick={() => onDevolver(x.id)}>{t("ver.restore")}</button></li>;
        })}
      </ul>
      <button onClick={async () => (await confirmAsk(t("pap.vaciarAsk", { n: lista.length }), t("pap.vaciar"))) && onVaciar()}>{t("pap.vaciar")}</button>
    </details>
  );
}

// Árbol del manuscrito: arrastrar con ratón; con teclado ↑↓ navegar, Entrar escribir, ←→ plegar, F2 renombrar, Supr eliminar, Alt+↑↓ reordenar.

export default function Tree(p: Props) {
  // What the user folded or opened. If not, everything is open, and only the chosen chapter shows its scenes: a long book has a lot of them.
  const [plegado, setPlegado] = useState<Record<string, boolean>>({});
  const abierto = (n: Node) => (plegado[n.id] === undefined ? n.children.length > 0 || n.id === p.selected : !plegado[n.id]);
  const toggle = (n: Node) => setPlegado((s) => ({ ...s, [n.id]: abierto(n) }));

  async function rename(n: Node) {
    const title = await ask(t("d.newTitle"), n.title);
    if (title?.trim()) p.onRename(n.id, title.trim());
  }
  async function del(n: Node) {
    const raiz = n.id === p.book.id;
    if (await confirmAsk(raiz ? t("d.emptyProject", { t: n.title }) : t("d.deleteNode", { t: n.title }))) p.onRemove(n.id);
  }

  function onKey(e: KeyboardEvent<HTMLDivElement>, n: Node) {
    const el = e.currentTarget;
    const items = [...el.closest<HTMLElement>("[role=tree]")!.querySelectorAll<HTMLElement>(".item")];
    const go = (t?: HTMLElement | null) => { if (t) { t.focus(); t.click(); } };
    const parent = el.parentElement?.parentElement?.parentElement?.querySelector<HTMLElement>(":scope > .item");
    const k = e.key;
    if (e.altKey && (k === "ArrowUp" || k === "ArrowDown")) p.onShift(n.id, k === "ArrowUp" ? -1 : 1);
    else if (k === "ArrowDown") go(items[items.indexOf(el) + 1]);
    else if (k === "ArrowUp") go(items[items.indexOf(el) - 1]);
    else if (k === "ArrowRight") { if (el.ariaExpanded === "false") toggle(n); else go(el.nextElementSibling?.querySelector<HTMLElement>(".item")); }
    else if (k === "ArrowLeft") { if (el.ariaExpanded === "true") toggle(n); else go(parent); }
    else if (k === "Enter" || k === " ") { p.onSelect(n.id); if (k === "Enter") p.onEscribir(); }
    else if (k === "F2") rename(n);
    else if (k === "Delete") del(n);
    else return;
    e.preventDefault();
  }

  async function titular(x: Tramo) {
    const titulo = await ask(t("esc.nombre"), x.datos?.titulo ?? "");
    if (titulo !== null) p.onTitulo(x, titulo.trim());
  }
  function onKeyEscena(e: KeyboardEvent<HTMLDivElement>, x: Tramo) {
    const el = e.currentTarget, items = [...el.closest<HTMLElement>("[role=tree]")!.querySelectorAll<HTMLElement>(".item")], i = items.indexOf(el), k = e.key;
    const go = (t?: HTMLElement | null) => { if (t) { t.focus(); t.click(); } };
    if (k === "ArrowDown") go(items[i + 1]);
    else if (k === "ArrowUp") go(items[i - 1]);
    else if (k === "ArrowLeft") go(el.parentElement?.parentElement?.parentElement?.querySelector<HTMLElement>(":scope > .item"));
    else if (k === "Enter" || k === " ") { p.onEscena(x); if (k === "Enter") p.onEscribir(); }
    else if (k === "F2") void titular(x);
    else return;
    e.preventDefault();
  }
  const escena = (x: Tramo, level: number) => (
    <li key={x.id} role="none">
      <div role="treeitem" aria-level={level} tabIndex={-1} className="item escena" onClick={() => p.onEscena(x)} onKeyDown={(e) => onKeyEscena(e, x)}>
        <span className="caret" /><span className="label" onDoubleClick={() => void titular(x)}>{nombreTramo(x)}</span>
      </div>
    </li>
  );

  const item = (n: Node, level: number): ReactNode => {
    const partes = conTexto(n.kind) ? tramos(n) : [], escenas = partes.length > 1 ? partes : [], plegable = n.children.length + escenas.length > 0;
    const open = abierto(n);
    const NOM = (k: Kind) => etiqueta(k, formatoDe(p.book, n.id), false); // «poema», «entrada», «página»…
    return (
      <li key={n.id} role="none">
        <div
          role="treeitem"
          aria-level={level}
          aria-selected={n.id === p.selected}
          aria-expanded={plegable ? open : undefined}
          tabIndex={n.id === p.selected ? 0 : -1}
          className={`item ${n.kind} ${n.id === p.selected ? "active" : ""}`}
          onClick={() => p.onSelect(n.id)}
          onKeyDown={(e) => onKey(e, n)}
          draggable={n.id !== p.book.id}
          onDragStart={(e) => e.dataTransfer.setData("text/plain", n.id)}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => { e.preventDefault(); p.onMove(e.dataTransfer.getData("text/plain"), n.id); }}
        >
          {plegable ? (
            <button className={`caret ${open ? "open" : ""}`} tabIndex={-1} aria-label={open ? t("tree.fold") : t("tree.unfold")} onClick={(e) => { e.stopPropagation(); toggle(n); }} />
          ) : <span className="caret" />}
          <span className="label" onDoubleClick={() => rename(n)}>{n.title}</span>
          {n.status && <span className={`stdot st-${n.status}`} title={t(`status.${n.status}`)} />}
          <span className="actions">
            {ACEPTA[n.kind].map((k, _i, a) => <button key={k} className={a.length > 1 ? "txt" : undefined} tabIndex={-1} title={t("tree.add", { k: NOM(k) })} aria-label={t("tree.add", { k: NOM(k) })} onClick={(e) => { e.stopPropagation(); p.onAdd(n.id, k); }}>{a.length > 1 ? `+ ${NOM(k)}` : <Icon name="add" />}</button>)}
            <button tabIndex={-1} title={t("tree.delete")} aria-label={t("tree.delete")} onClick={(e) => { e.stopPropagation(); del(n); }}><Icon name="close" /></button>
          </span>
        </div>
        {plegable && open && <ul role="group">{escenas.map((x) => escena(x, level + 1))}{n.children.map((c) => item(c, level + 1))}</ul>}
      </li>
    );
  };

  return <ul className="tree" role="tree" aria-label={t("tree.label")}>{item(p.book, 1)}</ul>;
}
