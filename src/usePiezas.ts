// The operations on the pieces of the manuscript, for the tree, the outline, the palette and the text (ESC-03). Each one is a step that Ctrl+Z
// reverses in the tree. The logic is in `estructura.ts`.
import { crear, desplazar, dividir, duplicarPieza as copiar, elegidos, heredar, moverFila, moverTramo, moverVarios, pasoFila, pasoTramo, siguiente, sitioNuevo, unirCapitulos, type Destino } from "./estructura";
import { t } from "./i18n";
import { tirar } from "./papelera";
import { tramoDe, tramos } from "./tramos";
import { ACEPTA, childKind, find, lugarDe, type Kind, type Node } from "./tree";
import type { Paneles } from "./usePaneles";
import type { Datos } from "./useProyecto";

export function usePiezas({ proyecto, estructura, enArbol }: Datos, { selected, setSelected, pendiente }: Paneles, avisar: (m: string) => void) {
  const libro = () => proyecto.actual().book, titulo = (id: string) => find(libro(), id)?.title ?? "";
  const mover = (ids: string[]) => (ids.length > 1 ? t("des.varios", { n: ids.length }) : t("des.mover", { t: titulo(ids[0]) }));
  // Opens a piece that is in the book. In a project that is only to read, the operation did nothing and the piece is not there.
  const abrir = (b: Node, id?: string) => { if (id && find(b, id)) setSelected(id); };
  const poner = (d: Destino, kind: Kind) => {
    const [b, n] = crear(libro(), d, kind);
    abrir(enArbol(t("des.anadir", { t: n.title }), () => b).book, n.id);
  };
  // Moves text from one chapter to another, or in the same one.
  const mudar = (nombre: string, f: (b: Node) => Node) => estructura(nombre, (p) => ({ ...p, book: f(p.book) }), true).book;
  const moverEscena = (id: string, nombre: string, f: (b: Node) => Node) => {
    const b = mudar(t("des.mover", { t: nombre }), f);
    return tramoDe(b, id)?.capId;
  };

  return {
    // «+»: after the chosen piece (`sitioNuevo`), not at the end.
    anadirEn(id: string, kind?: Kind) {
      const n = find(libro(), id), k = n && (kind && ACEPTA[n.kind].includes(kind) ? kind : childKind[n.kind]);
      if (k) poner(sitioNuevo(libro(), id, selected, k), k);
    },
    insertarJunto(id: string, despues: boolean) {
      const l = lugarDe(libro(), id);
      if (l) poner({ padreId: l.padreId, indice: l.indice + (despues ? 1 : 0) }, find(libro(), id)!.kind);
    },
    duplicarPieza(id: string) {
      let c: Node | null = null;
      const { book } = estructura(t("des.duplicar", { t: titulo(id) }), (p) => { const [q, x] = copiar(p, id); c = x; return q; });
      abrir(book, (c as Node | null)?.id);
    },
    unirPieza(id: string) {
      const b = siguiente(libro(), id);
      if (!b) return;
      const { book } = estructura(t("des.unir", { t: titulo(id) }), (p) => unirCapitulos(p, id), true);
      if (selected !== b.id || find(book, b.id)) return;
      pendiente.current = tramoDe(book, tramos(b)[0].id) ?? null; // the text that was on the screen stays there
      setSelected(id);
    },
    moverPiezas: (ids: string[], dir: -1 | 1) => { enArbol(mover(ids), (b) => desplazar(b, ids, dir)); },
    soltarPiezas: (ids: string[], d: Destino) => { enArbol(mover(ids), (b) => moverVarios(b, ids, d)); },
    // These two give the chapter where the scene is now.
    soltarEscena: (id: string, nombre: string, capId: string, indice: number) => moverEscena(id, nombre, (b) => moverTramo(b, id, capId, indice)),
    pasarEscena: (id: string, nombre: string, dir: -1 | 1) => moverEscena(id, nombre, (b) => pasoTramo(b, id, dir)),
    // A row of the outline: the scene, or its chapter if it has only that one.
    soltarFila: (id: string, nombre: string, sobre: string, despues: boolean) => { moverEscena(id, nombre, (b) => moverFila(b, id, sobre, despues)); },
    pasarFila: (id: string, nombre: string, dir: -1 | 1) => { moverEscena(id, nombre, (b) => pasoFila(b, id, dir)); },
    borrarPiezas(ids: string[]) {
      const { book } = estructura(ids.length > 1 ? t("des.borrarVarios", { n: ids.length }) : t("des.borrar", { t: titulo(ids[0]) }), (p) => (ids[0] === p.book.id ? tirar(p, ids[0]) : elegidos(p.book, ids).reduce((q, n) => tirar(q, n.id), p)));
      if (!find(book, selected)) setSelected(book.id);
    },
    // The text of the open editor before and after the cursor. The writer goes on in the new chapter.
    dividirEn(id: string, antes: string, despues: string) {
      let n: Node | null = null;
      const nombre = titulo(id), { book } = estructura(t("des.dividir", { t: nombre }), (p) => { const [b, x] = dividir(p.book, id, antes, despues); n = x; return x ? heredar({ ...p, book: b }, id, x.id) : p; }, true);
      const nuevo = (n as Node | null)?.id;
      if (!nuevo || !find(book, nuevo)) return;
      if (id === selected) { pendiente.current = (e) => void e.commands.focus("start"); setSelected(nuevo); }
      avisar(t("st.dividido", { t: nombre }));
    },
  };
}
