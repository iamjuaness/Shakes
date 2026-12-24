// The plan of the editorial review step by step (UNI-06). The ids and the order of the points are in the projects (`hechos`): do not change them.
import type { Bilingue } from "./lengua/motor.ts";

export interface PasoPlan { id: string; nombre: Bilingue; como: Bilingue; puntos: Bilingue[] }
const b = (es: string, en: string): Bilingue => ({ es, en });
export const PLAN: PasoPlan[] = [
  { id: "estructura", nombre: b("Estructura", "Structure"), como: b("Lee de un tirón sin corregir frases. Usa Escaleta, Cronología e Historia.", "Read straight through without fixing sentences. Use Outline, Chronology and Story."), puntos: [
    b("El conflicto central aparece pronto", "The central conflict appears early"), b("Cada acto cambia algo irreversible", "Each act changes something for good"), b("No hay capítulos que se puedan quitar sin que se note", "No chapter could be cut without anyone noticing"),
    b("El clímax resuelve la pregunta del principio", "The climax answers the opening question"), b("Ninguna trama queda abandonada", "No plot is left hanging")] },
  { id: "personajes", nombre: b("Personajes", "Characters"), como: b("Repasa las fichas y los Arcos de personaje.", "Go over the cards and the Character arcs."), puntos: [
    b("Cada protagonista quiere algo concreto", "Each protagonist wants something concrete"), b("Sus decisiones mueven la historia", "Their decisions drive the story"), b("El arco se ve en hechos, no en explicaciones", "The arc shows in actions, not explanations"),
    b("Cada voz se distingue en el diálogo", "Each voice is distinct in dialogue"), b("No hay contradicciones de edad, aspecto o pasado", "No contradictions in age, looks or past")] },
  { id: "escenas", nombre: b("Escenas y ritmo", "Scenes and pace"), como: b("Capítulo a capítulo, con el informe delante.", "Chapter by chapter, with the report at hand."), puntos: [
    b("Cada escena tiene objetivo, conflicto y cambio", "Each scene has a goal, a conflict and a change"), b("Se entra tarde y se sale pronto", "Start late, leave early"), b("El punto de vista no salta dentro de la escena", "Point of view does not jump within a scene"),
    b("Alternan tensión y respiro", "Tension and breathing room alternate"), b("Cada final de capítulo invita a seguir", "Each chapter ending pulls you on")] },
  { id: "linea", nombre: b("Línea a línea", "Line by line"), como: b("Correcciones de las pasadas «Ritmo» y «Estilo». Léelo en voz alta tú mismo.", "Corrections of the passes “Rhythm” and “Style”. Read it aloud yourself."), puntos: [
    b("Revisados los verbos filtro y las emociones contadas", "Filter verbs and told emotions reviewed"), b("Revisadas las muletillas y repeticiones", "Filler words and repetitions reviewed"), b("Eliminados adverbios y frases hechas que no aportan", "Needless adverbs and clichés removed"), b("Leído en voz alta", "Read aloud")] },
  { id: "correccion", nombre: b("Corrección ortotipográfica", "Copy-edit"), como: b("Correcciones de la pasada «Corrección», con el corrector ortográfico activado.", "Corrections of the pass “Proofreading”, with spell check on."), puntos: [
    b("Aplicadas las correcciones seguras", "Safe fixes applied"), b("Revisada la gramática", "Grammar reviewed"), b("Diálogos puntuados correctamente", "Dialogue punctuated correctly"), b("Sin palabras subrayadas en rojo", "No words underlined in red")] },
  { id: "pruebas", nombre: b("Pruebas de imprenta", "Proofs"), como: b("Pestaña Maquetar: lee el PDF página a página.", "Layout tab: read the PDF page by page."), puntos: [
    b("Portada, créditos e índice correctos", "Title page, copyright and contents are right"), b("Sin líneas raras ni páginas casi vacías", "No odd lines or nearly empty pages"), b("Márgenes aptos para el número de páginas", "Margins suit the page count"), b("Prueba impresa revisada", "Printed proof reviewed")] },
];
