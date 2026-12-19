// Ejercicios de escritura por tipo de obra (CRT-02) e inspiración según la escena abierta (CRT-03). Sin imports, para probarlo con node.
// Test: node src/ejercicios.test.ts
type Idioma = "es" | "en";
type Grupo = "narrativa" | "poesia" | "ensayo" | "diario" | "guion";
const GRUPO: Record<string, Grupo> = { novel: "narrativa", short: "narrativa", letters: "diario", poetry: "poesia", essay: "ensayo", article: "ensayo", diary: "diario", film: "guion", theatre: "guion", comic: "guion", audio: "guion" };

const EJERCICIOS: Record<Grupo, Record<Idioma, string[]>> = {
  narrativa: {
    es: ["Escribe la escena desde el objeto que más estorba en la habitación.", "Un personaje miente en una frase corta. Escribe lo que el otro nota y calla.", "Empieza en mitad de una conversación y no expliques de qué hablan.", "Cuenta el mismo momento con tres frases, cada una desde un punto de vista distinto."],
    en: ["Write the scene from the point of view of the most annoying object in the room.", "A character tells a short lie. Write what the other one notices and leaves unsaid.", "Start in the middle of a conversation and never explain what it is about.", "Tell the same moment in three sentences, each from a different point of view."],
  },
  poesia: {
    es: ["Describe un lugar sin nombrarlo ni usar adjetivos.", "Escribe ocho versos y quita uno sin que se pierda el sentido.", "Escribe un poema con una sola imagen que cambia en cada estrofa.", "Reescribe un verso tuyo con la mitad de las palabras."],
    en: ["Describe a place without naming it or using adjectives.", "Write eight lines, then remove one without losing the meaning.", "Write a poem with one image that changes in each stanza.", "Rewrite one of your lines with half the words."],
  },
  ensayo: {
    es: ["Defiende en un párrafo la idea que más te incomoda.", "Escribe la objeción más fuerte a tu tesis y respóndela.", "Explica tu tema a alguien de doce años, sin palabras técnicas.", "Abre con una pregunta y cierra con otra distinta."],
    en: ["Defend in one paragraph the idea that bothers you most.", "Write the strongest objection to your thesis and answer it.", "Explain your topic to a twelve-year-old with no technical words.", "Open with a question and close with a different one."],
  },
  diario: {
    es: ["Escribe lo que hiciste hoy en tres sentidos: lo que viste, oíste y tocaste.", "Cuenta algo que no dijiste en voz alta.", "Escribe a quien eras hace cinco años.", "Haz una lista de diez cosas pequeñas que sí salieron bien."],
    en: ["Write what you did today through three senses: what you saw, heard and touched.", "Tell something you did not say out loud.", "Write to who you were five years ago.", "List ten small things that did go well."],
  },
  guion: {
    es: ["Escribe un diálogo de una página en el que nadie diga lo que quiere.", "Cuenta la escena solo con lo que se ve y se oye.", "Haz que dos personajes discutan de otra cosa mientras hacen una tarea.", "Cierra la escena una línea antes de lo que habías pensado."],
    en: ["Write a one-page dialogue in which nobody says what they want.", "Tell the scene only with what can be seen and heard.", "Make two characters argue about something else while they do a chore.", "End the scene one line earlier than you planned."],
  },
};

// Con datos de la escena (objetivo, conflicto, resultado) los ejercicios pasan a ser sobre esa escena.
export interface Contexto { objetivo?: string; conflicto?: string; resultado?: string }
const DE_ESCENA: Record<Idioma, ((c: Contexto) => string | undefined)[]> = {
  es: [(c) => (c.conflicto ? `Escribe la escena con el conflicto «${c.conflicto}» en la primera frase.` : undefined), (c) => (c.objetivo ? `Pon un obstáculo nuevo entre el personaje y «${c.objetivo}».` : undefined), (c) => (c.resultado ? `Escribe la escena como si el resultado «${c.resultado}» fuera una sorpresa.` : undefined)],
  en: [(c) => (c.conflicto ? `Write the scene with the conflict “${c.conflicto}” in the first sentence.` : undefined), (c) => (c.objetivo ? `Put a new obstacle between the character and “${c.objetivo}”.` : undefined), (c) => (c.resultado ? `Write the scene as if the outcome “${c.resultado}” were a surprise.` : undefined)],
};

export const grupoDe = (formato: string | undefined): Grupo => GRUPO[formato ?? "novel"] ?? "narrativa";

// `azar` entre 0 y 1: se pasa de fuera para poder probarlo.
export function ejercicio(formato: string | undefined, lang: Idioma, azar: number, ctx: Contexto = {}): string {
  const propios = DE_ESCENA[lang].map((f) => f(ctx)).filter((x): x is string => !!x);
  const todos = [...EJERCICIOS[grupoDe(formato)][lang], ...propios];
  return todos[Math.min(todos.length - 1, Math.floor(azar * todos.length))];
}
