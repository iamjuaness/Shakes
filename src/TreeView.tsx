import { useLayoutEffect, useRef, useState } from "react";
import type { DragEvent, KeyboardEvent, MouseEvent, ReactNode } from "react";
import { ACEPTA, Kind, Node, conTexto, etiqueta, formatoDe } from "./tree";
import { nombreTramo, tramos, type Tramo } from "./tramos";
import { ask, confirmAsk } from "./dialog";
import { accionDe, comboDe } from "./atajos";
import { destinoDe, siguiente, type Destino, type Zona } from "./estructura";
import { getSettings, teclaDe } from "./settings";
import { t } from "./i18n";
import type { EnPapelera } from "./papelera";
import { Icon } from "./ui/Icon";
import { MenuContextual, type Opcion } from "./ui/MenuContextual";

interface Props {
  book: Node;
  selected: string;
  onSelect: (id: string) => void;
  onAdd: (id: string, kind?: Kind) => void;
  onRemove: (ids: string[]) => void;
  onRename: (id: string, title: string) => void;
  onJunto: (id: string, despues: boolean) => void; // a new piece before or after this one
  onDuplicar: (id: string) => void;
  onUnir: (id: string) => void; // with the next chapter
  onSoltar: (ids: string[], destino: Destino) => void;
  onEscribir: () => void; // pasa el foco al texto
  onEscena: (x: Tramo) => void; // a scene of a chapter (ESC-01): only the chapters with more than one show them
  onTitulo: (x: Tramo, titulo: string) => void;
  onShift: (ids: string[], dir: -1 | 1) => void;
  // The two give the chapter where the scene is now.
  onSoltarEscena: (x: Tramo, capId: string, indice: number) => string | undefined;
  onShiftEscena: (x: Tramo, dir: -1 | 1) => string | undefined;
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

// The tree of the manuscript. Mouse: drag to move, Ctrl+click and Shift+click to choose several, right click or «⋯» for the menu. Keyboard:
// ↑↓ go, Enter writes, ←→ fold, F2 renames, Delete deletes, Alt+↑↓ moves, Shift+↑↓ chooses several.
type Arrastre = { ids: string[] } | { escena: Tramo };
export default function Tree(p: Props) {
  // What the user folded or opened. If not, everything is open, and only the chosen chapter shows its scenes: a long book has a lot of them.
  const [plegado, setPlegado] = useState<Record<string, boolean>>({});
  const abierto = (n: Node) => (plegado[n.id] === undefined ? n.children.length > 0 || n.id === p.selected : !plegado[n.id]);
  const toggle = (n: Node) => setPlegado((s) => ({ ...s, [n.id]: abierto(n) }));
  const [varios, setVarios] = useState<string[]>([]); // the chosen pieces, if there is more than one
  const grupo = (id: string) => (varios.length > 1 && varios.includes(id) ? varios : [id]);
  const [menu, setMenu] = useState<{ x: number; y: number; nombre: string; opciones: Opcion[] } | null>(null);
  const raiz = useRef<HTMLUListElement>(null), aEscena = useRef("");
  useLayoutEffect(() => { if (!aEscena.current) return; raiz.current?.querySelector<HTMLElement>(`[data-escena="${CSS.escape(aEscena.current)}"]`)?.focus(); aEscena.current = ""; }); // a scene that went to another chapter keeps the focus

  async function rename(n: Node) {
    const title = await ask(t("d.newTitle"), n.title);
    if (title?.trim()) p.onRename(n.id, title.trim());
  }
  async function del(n: Node) {
    const ids = grupo(n.id), todo = n.id === p.book.id;
    if (await confirmAsk(ids.length > 1 ? t("tree.eliminarVarios", { n: ids.length }) : todo ? t("d.emptyProject", { t: n.title }) : t("d.deleteNode", { t: n.title }), t("d.aPapelera"))) { setVarios([]); p.onRemove(ids); }
  }
  // Mover una escena puede llevarla a otro capítulo: se abre para que se siga viendo.
  const pasar = (x: Tramo, dir: -1 | 1) => enCapitulo(x, p.onShiftEscena(x, dir));
  const enCapitulo = (x: Tramo, cap?: string) => { if (!cap) return; aEscena.current = x.id; setPlegado((s) => ({ ...s, [cap]: false })); };

  // ---------- Several pieces ----------
  const nodos = (el: Element) => [...el.closest("[role=tree]")!.querySelectorAll<HTMLElement>("[data-nodo]")].map((x) => x.dataset.nodo!).filter((id) => id !== p.book.id);
  const hasta = (el: Element, id: string) => { const l = nodos(el), a = Math.max(0, l.indexOf(p.selected)), b = l.indexOf(id); if (b >= 0) setVarios(l.slice(Math.min(a, b), Math.max(a, b) + 1)); };
  function elegir(e: MouseEvent, n: Node) {
    if (e.shiftKey) return hasta(e.currentTarget, n.id);
    if (!e.ctrlKey && !e.metaKey) { setVarios([]); return p.onSelect(n.id); }
    if (n.id === p.book.id) return;
    const l = varios.length ? varios : [p.selected].filter((id) => id !== p.book.id);
    setVarios(l.includes(n.id) ? l.filter((id) => id !== n.id) : [...l, n.id]);
  }

  // ---------- Drag ----------
  const arrastre = useRef<Arrastre | null>(null), [linea, setLinea] = useState<{ id: string; zona: Zona } | null>(null);
  const soltado = () => { arrastre.current = null; setLinea(null); };
  // Where the piece goes if the user drops it here, and how. null: it cannot go here.
  function destino(e: DragEvent, n: Node, x?: Tramo): [Zona, () => void] | null {
    const a = arrastre.current, r = e.currentTarget.getBoundingClientRect(), y = (e.clientY - r.top) / (r.height || 1), mitad: Zona = y < 0.5 ? "antes" : "despues";
    if (!a) return null;
    if ("escena" in a) {
      if (!conTexto(n.kind) || x?.id === a.escena.id) return null;
      return x ? [mitad, () => enCapitulo(a.escena, p.onSoltarEscena(a.escena, n.id, x.indice + (mitad === "antes" ? 0 : 1)))] : ["dentro", () => enCapitulo(a.escena, p.onSoltarEscena(a.escena, n.id, Infinity))];
    }
    const zona: Zona = !ACEPTA[n.kind].length ? mitad : y < 0.25 ? "antes" : y > 0.75 && !(n.children.length && abierto(n)) ? "despues" : "dentro";
    for (const z of x ? [] : [zona, mitad]) { const d = destinoDe(p.book, a.ids, n.id, z); if (d) return [z, () => p.onSoltar(a.ids, d)]; }
    return null;
  }
  const arrastrar = (id: string, que: () => Arrastre, n: Node, x?: Tramo) => ({
    draggable: n.id !== p.book.id || !!x,
    onDragStart: (e: DragEvent) => { arrastre.current = que(); e.dataTransfer?.setData("text/plain", ""); },
    onDragOver: (e: DragEvent) => { const d = destino(e, n, x); if (d) e.preventDefault(); if (linea?.id !== (d ? id : undefined) || linea?.zona !== d?.[0]) setLinea(d && { id, zona: d[0] }); },
    onDragLeave: () => setLinea(null),
    onDrop: (e: DragEvent) => { e.preventDefault(); destino(e, n, x)?.[1](); soltado(); },
    onDragEnd: soltado,
  });
  const enLinea = (id: string) => (linea?.id === id ? ` soltar-${linea.zona}` : "");

  // ---------- Menu ----------
  const abrirMenu = (e: MouseEvent, nombre: string, opciones: Opcion[]) => {
    e.preventDefault(); e.stopPropagation();
    const r = e.currentTarget.getBoundingClientRect(), raton = e.type === "contextmenu" && e.clientX + e.clientY > 0;
    setMenu({ x: raton ? e.clientX : r.left, y: raton ? e.clientY : r.bottom, nombre, opciones });
  };
  function opcionesDe(n: Node): Opcion[] {
    const ids = grupo(n.id), uno = ids.length === 1 && n.id !== p.book.id;
    return [
      ...(uno ? [{ nombre: t("tree.antes"), run: () => p.onJunto(n.id, false) }, { nombre: t("tree.despues"), run: () => p.onJunto(n.id, true) }, { nombre: t("tree.duplicar"), run: () => p.onDuplicar(n.id) }] : []),
      ...(uno && siguiente(p.book, n.id) ? [{ nombre: t("tree.unir"), run: () => p.onUnir(n.id) }] : []),
      ...(ids.length === 1 ? [{ nombre: t("at.renombrar"), tecla: teclaDe("renombrar"), run: () => void rename(n) }] : []),
      ...(n.id === p.book.id ? [] : [{ nombre: t("at.subir"), tecla: teclaDe("subir"), run: () => p.onShift(ids, -1) }, { nombre: t("at.bajar"), tecla: teclaDe("bajar"), run: () => p.onShift(ids, 1) }]),
      { nombre: t("tree.delete"), tecla: teclaDe("eliminar"), run: () => void del(n) },
    ];
  }
  const opcionesEscena = (x: Tramo): Opcion[] => [{ nombre: t("at.renombrar"), tecla: teclaDe("renombrar"), run: () => void titular(x) }, { nombre: t("at.subir"), tecla: teclaDe("subir"), run: () => pasar(x, -1) }, { nombre: t("at.bajar"), tecla: teclaDe("bajar"), run: () => pasar(x, 1) }];
  const nombreMenu = (n: Node) => (grupo(n.id).length > 1 ? t("tree.varios", { n: grupo(n.id).length }) : t("tree.menu", { t: n.title }));

  function onKey(e: KeyboardEvent<HTMLDivElement>, n: Node) {
    const el = e.currentTarget;
    const items = [...el.closest<HTMLElement>("[role=tree]")!.querySelectorAll<HTMLElement>(".item")];
    const go = (t?: HTMLElement | null) => { if (t) { t.focus(); t.click(); } };
    const parent = el.parentElement?.parentElement?.parentElement?.querySelector<HTMLElement>(":scope > .item");
    const k = e.key, accion = accionDe(comboDe(e.nativeEvent), getSettings().atajos, "arbol");
    if (accion === "subir" || accion === "bajar") p.onShift(grupo(n.id), accion === "subir" ? -1 : 1);
    else if (accion === "renombrar") rename(n);
    else if (accion === "eliminar") del(n);
    else if (e.shiftKey && (k === "ArrowDown" || k === "ArrowUp")) {
      const l = items.filter((x) => x.dataset.nodo && x.dataset.nodo !== p.book.id), sig = l[l.indexOf(el) + (k === "ArrowDown" ? 1 : -1)];
      if (sig) { sig.focus(); hasta(sig, sig.dataset.nodo!); }
    }
    else if (k === "Escape" && varios.length) setVarios([]);
    else if (k === "ArrowDown") go(items[items.indexOf(el) + 1]);
    else if (k === "ArrowUp") go(items[items.indexOf(el) - 1]);
    else if (k === "ArrowRight") { if (el.ariaExpanded === "false") toggle(n); else go(el.nextElementSibling?.querySelector<HTMLElement>(".item")); }
    else if (k === "ArrowLeft") { if (el.ariaExpanded === "true") toggle(n); else go(parent); }
    else if (k === "Enter" || k === " ") { setVarios([]); p.onSelect(n.id); if (k === "Enter") p.onEscribir(); }
    else return;
    e.preventDefault();
  }

  async function titular(x: Tramo) {
    const titulo = await ask(t("esc.nombre"), x.datos?.titulo ?? "");
    if (titulo !== null) p.onTitulo(x, titulo.trim());
  }
  function onKeyEscena(e: KeyboardEvent<HTMLDivElement>, x: Tramo) {
    const el = e.currentTarget, items = [...el.closest<HTMLElement>("[role=tree]")!.querySelectorAll<HTMLElement>(".item")], i = items.indexOf(el), k = e.key;
    const go = (t?: HTMLElement | null) => { if (t) { t.focus(); t.click(); } }, accion = accionDe(comboDe(e.nativeEvent), getSettings().atajos, "arbol");
    if (accion === "subir" || accion === "bajar") pasar(x, accion === "subir" ? -1 : 1);
    else if (accion === "renombrar") void titular(x);
    else if (k === "ArrowDown") go(items[i + 1]);
    else if (k === "ArrowUp") go(items[i - 1]);
    else if (k === "ArrowLeft") go(el.parentElement?.parentElement?.parentElement?.querySelector<HTMLElement>(":scope > .item"));
    else if (k === "Enter" || k === " ") { p.onEscena(x); if (k === "Enter") p.onEscribir(); }
    else return;
    e.preventDefault();
  }
  const mas = (nombre: string, opciones: () => Opcion[]) => <button tabIndex={-1} title={nombre} aria-label={nombre} aria-haspopup="menu" onClick={(e) => abrirMenu(e, nombre, opciones())}><Icon name="more" /></button>;
  const escena = (x: Tramo, level: number, cap: Node) => (
    <li key={x.id} role="none">
      <div role="treeitem" aria-level={level} tabIndex={-1} className={"item escena" + enLinea(x.id + "~")} data-escena={x.id} onClick={() => { setVarios([]); p.onEscena(x); }} onKeyDown={(e) => onKeyEscena(e, x)}
        onContextMenu={(e) => abrirMenu(e, t("tree.menu", { t: nombreTramo(x) }), opcionesEscena(x))} {...arrastrar(x.id + "~", () => ({ escena: x }), cap, x)}>
        <span className="caret" /><span className="label" onDoubleClick={() => void titular(x)}>{nombreTramo(x)}</span>
        <span className="actions">{mas(t("tree.menu", { t: nombreTramo(x) }), () => opcionesEscena(x))}</span>
      </div>
    </li>
  );

  const item = (n: Node, level: number): ReactNode => {
    const partes = conTexto(n.kind) ? tramos(n) : [], escenas = partes.length > 1 ? partes : [], plegable = n.children.length + escenas.length > 0;
    const open = abierto(n), elegido = varios.length ? varios.includes(n.id) : n.id === p.selected;
    const NOM = (k: Kind) => etiqueta(k, formatoDe(p.book, n.id), false); // «poema», «entrada», «página»…
    return (
      <li key={n.id} role="none">
        <div
          role="treeitem"
          aria-level={level}
          aria-selected={elegido}
          aria-expanded={plegable ? open : undefined}
          tabIndex={n.id === p.selected ? 0 : -1}
          data-nodo={n.id}
          className={`item ${n.kind} ${n.id === p.selected ? "active" : ""} ${varios.length && elegido ? "elegido" : ""}${enLinea(n.id)}`}
          onClick={(e) => elegir(e, n)}
          onKeyDown={(e) => onKey(e, n)}
          onContextMenu={(e) => abrirMenu(e, nombreMenu(n), opcionesDe(n))}
          {...arrastrar(n.id, () => ({ ids: grupo(n.id) }), n)}
        >
          {plegable ? (
            <button className={`caret ${open ? "open" : ""}`} tabIndex={-1} aria-label={open ? t("tree.fold") : t("tree.unfold")} onClick={(e) => { e.stopPropagation(); toggle(n); }} />
          ) : <span className="caret" />}
          <span className="label" onDoubleClick={() => rename(n)}>{n.title}</span>
          {n.status && <span className={`stdot st-${n.status}`} title={t(`status.${n.status}`)} />}
          <span className="actions">
            {ACEPTA[n.kind].map((k, _i, a) => <button key={k} className={a.length > 1 ? "txt" : undefined} tabIndex={-1} title={t("tree.add", { k: NOM(k) })} aria-label={t("tree.add", { k: NOM(k) })} onClick={(e) => { e.stopPropagation(); p.onAdd(n.id, k); }}>{a.length > 1 ? `+ ${NOM(k)}` : <Icon name="add" />}</button>)}
            {mas(nombreMenu(n), () => opcionesDe(n))}
          </span>
        </div>
        {plegable && open && <ul role="group">{escenas.map((x) => escena(x, level + 1, n))}{n.children.map((c) => item(c, level + 1))}</ul>}
      </li>
    );
  };

  return (
    <>
      <ul className="tree" role="tree" aria-label={t("tree.label")} aria-multiselectable="true" ref={raiz}>{item(p.book, 1)}</ul>
      {menu && <MenuContextual key={`${menu.x},${menu.y}`} {...menu} onClose={() => setMenu(null)} />}
    </>
  );
}
