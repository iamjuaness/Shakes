// The project on the screen, the store that holds the newest one (REN-03) and the operations that change it.
import { useRef, useState } from "react";
import { anotarPaso, aplicar, pilaVacia } from "./deshacer";
import { seguirAnclas } from "./estructura";
import { cuadrar } from "./papelera";
import { crearProyectoVivo, type Tecleo } from "./textoVivo";
import { conDia, sinEscribir, type Card, type Node, type Project } from "./tree";

// `project` is for the screen. To save, export, search or change the project, use `proyecto.actual()` or `setProject`.
export function useProyecto(initial: Project, lectura: boolean) {
  const preparar = lectura ? undefined : conDia;
  const [project, pintar] = useState(() => (preparar ? preparar(initial, initial) : initial));
  const tecleo = useRef<Tecleo | undefined>(undefined); // when the last change was typed; undefined: it was not typed
  const [proyecto] = useState(() => crearProyectoVivo(project, (p, t) => { tecleo.current = t; pintar(p); }, preparar));
  const [setProject] = useState<typeof proyecto.cambiar>(() => (lectura ? () => {} : proyecto.cambiar));
  const setBook = (f: (b: Node) => Node) => setProject((p) => ({ ...p, book: f(p.book) }));
  const setCards = (f: (c: Card[]) => Card[]) => setProject((p) => ({ ...p, cards: f(p.cards) }));
  const patchCard = (id: string, patch: Partial<Card>) => setCards((cs) => cs.map((c) => (c.id === id ? { ...c, ...patch } : c)));
  // Operaciones de estructura (SEG-06): quedan anotadas para Ctrl+Z fuera del editor.
  const pila = useRef(pilaVacia());
  // `texto`: it moves text from one chapter to another. Then Ctrl+Z in the text does not bring that text back: it would be in two places.
  function estructura(nombre: string, f: (p: Project) => Project, texto = false) {
    const p = proyecto.actual();
    if (lectura) return p;
    const q = seguirAnclas(sinEscribir(p, f(p)));
    pila.current = anotarPaso(pila.current, { nombre, antes: p.book, despues: q.book, ...(texto ? { texto } : {}) });
    setProject(q, texto);
    return q;
  }
  const enArbol = (nombre: string, f: (b: Node) => Node) => estructura(nombre, (p) => ({ ...p, book: f(p.book) }));
  // Moves one step back or forward. null: there is no step. Without `book`: the project changed too much, and nothing moved.
  function moverPaso(rehacer: boolean): { nombre: string; book?: Node } | null {
    const { hechos, deshechos } = pila.current, lista = rehacer ? deshechos : hechos, paso = lista[lista.length - 1], p = proyecto.actual();
    if (!paso || lectura) return null;
    const r = rehacer ? aplicar(p.book, paso.antes, paso.despues, paso.texto) : aplicar(p.book, paso.despues, paso.antes, paso.texto);
    if (!r) return { nombre: paso.nombre };
    pila.current = rehacer ? { hechos: [...hechos, paso], deshechos: deshechos.slice(0, -1) } : { hechos: hechos.slice(0, -1), deshechos: [...deshechos, paso] };
    setProject(seguirAnclas(sinEscribir(p, cuadrar({ ...p, book: r.book }, r.caidos))), paso.texto);
    return { nombre: paso.nombre, book: r.book };
  }
  const olvidarPasos = () => { pila.current = pilaVacia(); };
  return { project, proyecto, setProject, tecleo, setBook, setCards, patchCard, estructura, enArbol, moverPaso, olvidarPasos };
}
export type Datos = ReturnType<typeof useProyecto>;
