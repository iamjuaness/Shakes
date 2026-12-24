// The page «Estructura» (UNI-07): the premise, the theme, the ending and the beats of the story, in `project.ext.estructura`. Before, they were in the
// tool «Borrador de historia». The operations on the tree are in `estructura.ts`. Test: node src/esqueleto.test.ts
import { limpiar } from "./escena.ts";
import { addChild, books, esObra, find, update, type Node, type Project } from "./tree.ts";

export interface Momento { id: string; nombre: string; texto: string; escenaId?: string } // a beat. escenaId: the scene that tells it
export interface Esqueleto { premisa: string; tema: string; final: string; beats: Momento[] }
type Ext = Record<string, any>;
const esObjeto = (x: unknown): x is Ext => !!x && typeof x === "object" && !Array.isArray(x);
const texto = (x: unknown) => (typeof x === "string" ? x : "");
const lista = (x: unknown): Ext[] => (Array.isArray(x) ? x.filter(esObjeto) : []);
// Tolerant read: what is damaged is not on the screen, and it never stops the app.
export function leerEsqueleto(ext: Ext | undefined): Esqueleto {
  const e = esObjeto(ext?.estructura) ? ext!.estructura : {};
  return { premisa: texto(e.premisa), tema: texto(e.tema), final: texto(e.final), beats: lista(e.beats).filter((b) => typeof b.id === "string").map((b) => ({ id: b.id, nombre: texto(b.nombre), texto: texto(b.texto), ...(typeof b.escenaId === "string" ? { escenaId: b.escenaId } : {}) })) };
}
export const ponerEsqueleto = (p: Project, f: (e: Esqueleto) => Partial<Esqueleto>): Project => { const e = leerEsqueleto(p.ext); return { ...p, ext: { ...p.ext, estructura: { ...p.ext?.estructura, ...e, ...f(e) } } }; };
export const nuevoMomento = (nombre: string): Momento => ({ id: crypto.randomUUID(), nombre, texto: "" });
export function moverMomento(l: Momento[], id: string, dir: -1 | 1): Momento[] {
  const i = l.findIndex((b) => b.id === id), j = i + dir;
  if (i < 0 || j < 0 || j >= l.length) return l;
  const out = [...l];
  [out[i], out[j]] = [out[j], out[i]];
  return out;
}

// Adds an empty scene at the end of a work: a chapter in a book, in its last part if it ends with one, or a scene in the last act of a script.
export function alFinal(raiz: Node, obra: Node | undefined, titulo: string, patch: Partial<Node> = {}): [Node, Node | null] {
  if (!obra) return [raiz, null];
  const ult = obra.children[obra.children.length - 1], padre = ult && (ult.kind === "part" || ult.kind === "act") ? ult : obra;
  const [libro, n] = addChild(raiz, padre.id, obra.kind === "script" ? "scene" : "chapter");
  if (!n) return [raiz, null];
  const puesto = { ...n, title: titulo.trim() || n.title, ...patch };
  return [update(libro, n.id, () => puesto), puesto];
}
const obraDe = (raiz: Node, cerca: Node | undefined): Node | undefined => (cerca && (esObra(cerca.kind) || cerca.kind === "blank") ? cerca : books(cerca ?? raiz).pop());
// An empty scene more, for the outline.
export const escenaNueva = (p: Project, ambito: string): [Project, Node | null] => { const [book, n] = alFinal(p.book, obraDe(p.book, find(p.book, ambito)), ""); return n ? [{ ...p, book }, n] : [p, null]; };
// Makes an empty scene from a beat, and keeps the link between the two. null: there is no work for it here.
export function escenaDe(p: Project, ambito: string, id: string): [Project, Node | null] {
  const b = leerEsqueleto(p.ext).beats.find((x) => x.id === id), [book, n] = b ? alFinal(p.book, obraDe(p.book, find(p.book, ambito)), b.nombre, b.texto.trim() ? { summary: b.texto } : {}) : [p.book, null];
  return n ? [ponerEsqueleto({ ...p, book }, (e) => ({ beats: e.beats.map((x) => (x.id === id ? { ...x, escenaId: n.id } : x)) })), n] : [p, null];
}

// The data of the tool «Borrador de historia» become data of the app: the ideas go to the tray, each scene of its board that is not in the manuscript
// becomes an empty chapter with its goal, its conflict and its outcome, and the rest goes to `ext.estructura`. Nothing goes away: the old data stay in
// `ext.legado` until the version 3.1. The ids come from the old ones: two computers that convert the same project get the same result.
export function absorberBorrador<P extends { book: Node; last?: string; ext?: Ext }>(p: P, ahora: string): P {
  const { borrador: viejo, ...ext } = p.ext ?? {};
  if (!esObjeto(viejo)) return p;
  const previo = leerEsqueleto(ext), beats: Momento[] = lista(viejo.beats).filter((b) => typeof b.id === "string" && !previo.beats.some((x) => x.id === b.id)).map((b) => ({ id: b.id, nombre: texto(b.name), texto: texto(b.text) }));
  const ideas = lista(ext.ideas), nuevas = lista(viejo.ideas).filter((i) => texto(i.text).trim()).map((i, k) => ({ id: texto(i.id) || `borrador-idea-${k}`, texto: texto(i.text), en: ahora }));
  const obra = books(p.book).find((b) => p.last && find(b, p.last)) ?? obraDe(p.book, p.book.kind === "blank" ? p.book : undefined);
  let book = p.book, escenas = 0;
  lista(viejo.escenas).forEach((e, k) => {
    const id = `borrador-${texto(e.id) || k}`, beat = beats.find((b) => b.id === e.beat), datos = limpiar({ objetivo: texto(e.goal), conflicto: texto(e.conflict), resultado: texto(e.outcome) });
    if (e.done || find(book, id) || (!datos && !texto(e.title).trim())) return;
    const [b, n] = alFinal(book, obra && find(book, obra.id), texto(e.title), { id, ...(datos ? { escenas: { [id]: datos } } : {}) });
    if (n) { book = b; escenas++; if (beat) beat.escenaId = id; }
    else nuevas.push({ id, texto: [e.title, e.goal, e.conflict, e.outcome].map(texto).filter((x) => x.trim()).join("\n"), en: ahora }); // no work to put it in
  });
  const junta = (a: string, b: unknown) => (a.trim() || !texto(b).trim() ? a : texto(b)), todos = [...previo.beats, ...beats];
  const estructura = { premisa: junta(previo.premisa, viejo.premisa), tema: junta(previo.tema, viejo.tema), final: junta(previo.final, viejo.final), beats: todos };
  const hay = todos.length > 0 || !!(estructura.premisa || estructura.tema || estructura.final);
  return { ...p, book, ext: {
    ...ext, ...(hay ? { estructura: { ...ext.estructura, ...estructura } } : {}), ...(nuevas.length ? { ideas: [...ideas, ...nuevas.filter((n) => !ideas.some((i) => i.id === n.id))] } : {}),
    ...(hay || nuevas.length || escenas ? { migracion: { ...ext.migracion, borrador: escenas } } : {}), migrado: { ...ext.migrado, borrador: ahora }, legado: { ...ext.legado, borrador: viejo },
  } };
}

// ---------- Templates and questions ----------
type Dos = { es: string; en: string };
const l = (es: string, en: string): { es: string[]; en: string[] } => ({ es: es.split(" | "), en: en.split(" | ") });
export const PLANTILLAS: { nombre: Dos; beats: { es: string[]; en: string[] } }[] = [
  { nombre: { es: "Tres actos", en: "Three acts" }, beats: l("Planteamiento | Detonante | Primer giro | Nudo: complicaciones | Punto medio | Segundo giro | Clímax | Desenlace", "Setup | Inciting incident | First turn | Middle: complications | Midpoint | Second turn | Climax | Resolution") },
  { nombre: { es: "Save the Cat", en: "Save the Cat" }, beats: l("Imagen inicial | Tema | Planteamiento | Catalizador | Debate | Paso al acto 2 | Trama B | Diversión y juegos | Punto medio | Los malos aprietan | Todo está perdido | Noche oscura del alma | Paso al acto 3 | Final | Imagen final", "Opening image | Theme stated | Setup | Catalyst | Debate | Break into two | B story | Fun and games | Midpoint | Bad guys close in | All is lost | Dark night of the soul | Break into three | Finale | Final image") },
  { nombre: { es: "Viaje del héroe", en: "Hero's journey" }, beats: l("Mundo ordinario | Llamada a la aventura | Rechazo | Mentor | Cruce del umbral | Pruebas, aliados y enemigos | Acercamiento | Calvario | Recompensa | Camino de vuelta | Resurrección | Regreso con el elixir", "Ordinary world | Call to adventure | Refusal | Mentor | Crossing the threshold | Tests, allies and enemies | Approach | Ordeal | Reward | The road back | Resurrection | Return with the elixir") },
];
export const PREGUNTAS = l("¿Qué quiere el protagonista y qué se lo impide? | ¿Qué pasaría si el protagonista fallara por completo? | ¿Qué secreto cambia todo si sale a la luz? | ¿Quién se opone y por qué tiene razón desde su punto de vista? | ¿Qué decisión irreversible toma el protagonista? | ¿Qué pierde antes de ganar?",
  "What does the protagonist want and what stands in the way? | What would happen if the protagonist failed completely? | Which secret changes everything if it comes out? | Who opposes them, and why are they right from their own side? | What irreversible decision does the protagonist make? | What do they lose before they win?");
