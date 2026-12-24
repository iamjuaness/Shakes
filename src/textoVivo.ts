// The text of a chapter stays in its editor while you write (REN-03). This store holds the project and the open editors.
// Warning: `actual()` is the only correct way to read the project when the text is important. It first moves the text of each
// changed editor to the project. `visto()` can be up to 2 s old: use it only for data that does not come from an editor.
// Test: node src/textoVivo.test.ts
import { esperaAutoguardado } from "./guardado.ts";
import { conIds } from "./tramos.ts";
import { find, update, type Node, type Project } from "./tree.ts";

// An open editor. `html`: the text of its chapter in the project, the last time that the two agreed.
export interface Vivo { id: string; html: string; sucio: boolean; leer(): string; poner(html: string, fijo?: boolean): void } // fijo: Ctrl+Z in the text does not reverse it
export interface Tecleo { primero: number; ultimo: number } // when the first and the last letter that were not in the project came
const conCortes = (n?: Node) => conIds(n?.content ?? "", n ?? { id: "" }); // the editor always gets the cuts with their ids (ESC-01)
const PAUSA = 400, TOPE = 2000; // ms after the last letter, and never more than this after the first one

export type ProyectoVivo = ReturnType<typeof crearProyectoVivo>;
export function crearProyectoVivo(inicial: Project, alCambiar: (p: Project, tecleo?: Tecleo) => void, preparar: (q: Project, antes: Project) => Project = (q) => q) {
  const vivos = new Set<Vivo>();
  let p = inicial, reloj: ReturnType<typeof setTimeout> | undefined, tecleo: Tecleo | undefined;
  let juntos: ((q: Project) => Project)[] = []; // what goes to the project together with the text

  function confirmar(q: Project, cuando?: Tecleo, fijo?: boolean) {
    if (q === p) return;
    p = preparar(q, p);
    // A change that did not come from the editor (replace, restore, undo) goes to the open editors.
    for (const v of vivos) {
      const n = find(p.book, v.id);
      if (n?.content === undefined || n.content === v.html) continue;
      const html = conCortes(n);
      if (html !== v.html) { v.html = html; v.poner(html, fijo); }
    }
    alCambiar(p, cuando);
  }
  function actual(): Project {
    clearTimeout(reloj);
    const cuando = tecleo;
    tecleo = undefined;
    let book = p.book;
    for (const v of vivos) {
      if (!v.sucio) continue;
      const html = v.leer(); // if this fails, the editor stays marked and the text is not lost
      v.html = html;
      v.sucio = false;
      book = update(book, v.id, (n) => (n.content === html ? n : { ...n, content: html }));
    }
    const mas = juntos;
    juntos = [];
    confirmar(mas.reduce((q, f) => f(q), book === p.book ? p : { ...p, book }), cuando);
    return p;
  }
  return {
    actual, visto: () => p,
    texto: (id: string) => conCortes(find(actual().book, id)), // the last letters of another editor can be in this chapter
    cambiar(f: Project | ((p: Project) => Project), fijo?: boolean) { const antes = actual(); confirmar(typeof f === "function" ? f(antes) : f, undefined, fijo); },
    // A change that belongs to the text that the user writes now, as the record of a change (REV-01): one repaint and one save for the two.
    conTexto(f: (p: Project) => Project) { juntos.push(f); clearTimeout(reloj); reloj = setTimeout(actual, PAUSA); },
    // The editor calls this for each letter: it must stay cheap.
    ensuciar(v: Vivo) {
      const ahora = Date.now();
      v.sucio = true;
      tecleo = { primero: tecleo?.primero ?? ahora, ultimo: ahora };
      clearTimeout(reloj);
      reloj = setTimeout(actual, esperaAutoguardado(tecleo.primero, ahora, PAUSA, TOPE));
    },
    abrir(v: Vivo) { vivos.add(v); },
    cerrar(v: Vivo) { if (v.sucio) actual(); vivos.delete(v); },
  };
}
