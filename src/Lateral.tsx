// The left side: the manuscript or the cards, what is in the trash, and the goal of the project.
import { useLayoutEffect, useRef } from "react";
import { t } from "./i18n";
import { devolver, leerPapelera, vaciar } from "./papelera";
import Tree, { Papelera } from "./TreeView";
import { ListaFichas } from "./PanelFichas";
import { cambiarEscena, nombreTramo } from "./tramos";
import { PAGINAS } from "./formas/paginas";
import { conTexto, find, mismoArbol, update } from "./tree";
import { estable } from "./ui/estable";
import type { Taller } from "./useApp";

const Arbol = estable(Tree, { book: mismoArbol }); // the text of a chapter does not change the tree

export function Lateral({ project, setProject, estructura, enArbol, setBook, irATramo, book, words, tab, setTab, selected, setSelected, cardId, setCardId, cajon, setCajon, anadirEn, insertarJunto, duplicarPieza, unirPieza, moverPiezas, soltarPiezas, soltarEscena, pasarEscena, borrarPiezas, editorActivo }: Taller) {
  const { goal } = project;
  // In a small window the tree opens over the text. When it closes with the focus inside, the focus goes to the button that opens it (INT-03).
  const caja = useRef<HTMLElement>(null), estaba = useRef(cajon);
  useLayoutEffect(() => {
    if (estaba.current && !cajon && caja.current?.contains(document.activeElement)) document.querySelector<HTMLElement>(".topbar > button")?.focus();
    estaba.current = cajon;
  }, [cajon]);
  return (
      <aside ref={caja} className="sidebar" aria-label={t(tab === "cards" || tab === "map" ? "tab.cards" : "tree.label")}>
        {tab !== "cards" && tab !== "map" ? (
          <Arbol
            book={book}
            selected={selected}
            onSelect={(id) => {
              setSelected(id); setCajon(false);
              // En estas páginas elegir un capítulo no cambia nada a la vista: se abre su texto.
              if (["escaleta", "timeline", "historia", "editorial", "versions", "layout", "fuentes", ...PAGINAS].includes(tab) && conTexto(find(book, id)?.kind ?? "book")) setTab("book");
            }}
            onAdd={(id, kind) => { anadirEn(id, kind); setTab("book"); }}
            onRemove={borrarPiezas}
            onRename={(id, title) => enArbol(t("des.renombrar", { t: title }), (b) => update(b, id, (n) => ({ ...n, title })))}
            onJunto={(id, despues) => { insertarJunto(id, despues); setTab("book"); }}
            onDuplicar={(id) => { duplicarPieza(id); setTab("book"); }}
            onUnir={unirPieza}
            onSoltar={soltarPiezas}
            onSoltarEscena={(x, capId, indice) => soltarEscena(x.id, nombreTramo(x), capId, indice)}
            onShiftEscena={(x, dir) => pasarEscena(x.id, nombreTramo(x), dir)}
            onEscena={(x) => { irATramo(x); setCajon(false); }}
            onTitulo={(x, titulo) => setBook((b) => update(b, x.capId, (n) => cambiarEscena(n, { titulo }, x.id)))}
            onEscribir={() => editorActivo.current?.commands.focus()}
            onShift={moverPiezas}
          />
        ) : (
          <ListaFichas project={project} cardId={cardId} onAbrir={(id) => { setCardId(id); setCajon(false); }} />
        )}
        <Papelera lista={leerPapelera(project)} onDevolver={(id) => { const x = leerPapelera(project).find((y) => y.id === id)!; if (x.ficha) setProject((p) => devolver(p, id)); else estructura(t("des.devolver", { t: x.nodo!.title }), (p) => devolver(p, id)); }} onVaciar={() => setProject(vaciar)} />
        {goal > 0 && <footer><span>{t("proj.goal.label")}: {Math.round((words / goal) * 100)} %</span><progress aria-label={t("proj.goal.label")} value={Math.min(words, goal)} max={goal} /></footer>}
      </aside>
  );
}
