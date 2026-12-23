// The left side: the manuscript or the cards, what is in the trash, and the goal of the project.
import { t } from "./i18n";
import { devolver, leerPapelera, tirar, vaciar } from "./papelera";
import Tree, { Papelera } from "./TreeView";
import { ListaFichas } from "./PanelFichas";
import { cambiarEscena } from "./tramos";
import { conTexto, find, mismoArbol, move, shift, update } from "./tree";
import { estable } from "./ui/estable";
import type { Taller } from "./useApp";

const Arbol = estable(Tree, { book: mismoArbol }); // the text of a chapter does not change the tree

export function Lateral({ project, setProject, estructura, enArbol, setBook, irATramo, book, words, tab, setTab, selected, setSelected, cardId, setCardId, setCajon, anadirEn, editorActivo }: Taller) {
  const { goal } = project;
  return (
      <aside className="sidebar" aria-label={t(tab === "cards" || tab === "map" ? "tab.cards" : "tree.label")}>
        {tab !== "cards" && tab !== "map" ? (
          <Arbol
            book={book}
            selected={selected}
            onSelect={(id) => {
              setSelected(id); setCajon(false);
              // En estas páginas elegir un capítulo no cambia nada a la vista: se abre su texto.
              if (["cork", "timeline", "historia", "versions", "layout"].includes(tab) && conTexto(find(book, id)?.kind ?? "book")) setTab("book");
            }}
            onAdd={(id, kind) => { anadirEn(id, kind); setTab("book"); }}
            onRemove={(id) => {
              const q = estructura(t("des.borrar", { t: find(book, id)?.title ?? "" }), (p) => tirar(p, id));
              if (!find(q.book, selected)) setSelected(book.id);
            }}
            onRename={(id, title) => enArbol(t("des.renombrar", { t: title }), (b) => update(b, id, (n) => ({ ...n, title })))}
            onMove={(id, target) => enArbol(t("des.mover", { t: find(book, id)?.title ?? "" }), (b) => move(b, id, target))}
            onEscena={(x) => { irATramo(x); setCajon(false); }}
            onTitulo={(x, titulo) => setBook((b) => update(b, x.capId, (n) => cambiarEscena(n, { titulo }, x.id)))}
            onEscribir={() => editorActivo.current?.commands.focus()}
            onShift={(id, dir) => enArbol(t("des.mover", { t: find(book, id)?.title ?? "" }), (b) => shift(b, id, dir))}
          />
        ) : (
          <ListaFichas project={project} cardId={cardId} onAbrir={(id) => { setCardId(id); setCajon(false); }} />
        )}
        <Papelera lista={leerPapelera(project)} onDevolver={(id) => { const x = leerPapelera(project).find((y) => y.id === id)!; if (x.ficha) setProject((p) => devolver(p, id)); else estructura(t("des.devolver", { t: x.nodo!.title }), (p) => devolver(p, id)); }} onVaciar={() => setProject(vaciar)} />
        {goal > 0 && <footer><span>{t("proj.goal.label")}: {Math.round((words / goal) * 100)} %</span><progress aria-label={t("proj.goal.label")} value={Math.min(words, goal)} max={goal} /></footer>}
      </aside>
  );
}
