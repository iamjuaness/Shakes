// Entrevista de personaje: preguntas a fondo para cada ficha de personaje (pasado, deseos, miedos, voz, relaciones,
// secretos). Las respuestas viven en project.ext.entrevista[idFicha] y se pueden pasar a las notas de la ficha.
import { useState } from "react";
import { L } from "../_comun/idioma";
import { Cuestionario, aMarkdown, avance } from "../_comun/preguntas";
import type { Grupo, Respuestas } from "../_comun/preguntas";
import type { ToolHost, ToolPlugin } from "../types";

export const BLOQUES = (): Grupo[] => [
  { id: "pasado", titulo: L("Pasado", "Past"), preguntas: [
    L("¿Cuál es su primer recuerdo?", "What is their earliest memory?"),
    L("¿Quién lo crió y qué le enseñó sin querer?", "Who raised them, and what did they teach without meaning to?"),
    L("¿Qué día cambió su vida para siempre?", "Which day changed their life forever?"),
    L("¿De qué se arrepiente?", "What do they regret?"),
    L("¿Qué herida (física o no) sigue sin cerrar?", "Which wound (physical or not) has never healed?"),
  ] },
  { id: "deseos", titulo: L("Deseos y miedos", "Wants and fears"), ayuda: L("Lo que quiere mueve la trama; lo que necesita mueve el arco.", "What they want drives the plot; what they need drives the arc."), preguntas: [
    L("¿Qué quiere conseguir en esta historia?", "What do they want to achieve in this story?"),
    L("¿Qué necesita de verdad, aunque no lo sepa?", "What do they truly need, even if they don't know it?"),
    L("¿Qué es lo que más miedo le da?", "What frightens them most?"),
    L("¿Qué mentira se cree sobre sí mismo o sobre el mundo?", "Which lie do they believe about themselves or the world?"),
    L("¿Qué estaría dispuesto a sacrificar y qué nunca?", "What would they sacrifice, and what never?"),
  ] },
  { id: "dia", titulo: L("Día a día", "Daily life"), preguntas: [
    L("¿Cómo es un martes cualquiera en su vida?", "What is an ordinary Tuesday like for them?"),
    L("¿Qué lleva siempre encima?", "What do they always carry?"),
    L("¿Qué hace cuando nadie le ve?", "What do they do when nobody is watching?"),
    L("¿Qué manía, gesto o costumbre tiene?", "What quirk, gesture or habit do they have?"),
    L("¿Qué le hace reír y qué le saca de quicio?", "What makes them laugh, and what drives them mad?"),
  ] },
  { id: "voz", titulo: L("Voz", "Voice"), ayuda: L("Si tapas el nombre, ¿se sabe quién habla?", "If you cover the name, can you tell who is speaking?"), preguntas: [
    L("¿Habla mucho o poco? ¿Frases largas o cortas?", "Do they talk a lot or little? Long or short sentences?"),
    L("¿Qué palabras o expresiones repite?", "Which words or expressions do they repeat?"),
    L("¿Cómo habla cuando está enfadado, y cuando miente?", "How do they speak when angry, and when lying?"),
    L("¿Qué nunca diría en voz alta?", "What would they never say out loud?"),
  ] },
  { id: "relaciones", titulo: L("Relaciones", "Relationships"), preguntas: [
    L("¿A quién quiere y cómo lo demuestra?", "Whom do they love, and how do they show it?"),
    L("¿En quién confía y por qué no debería?", "Whom do they trust, and why shouldn't they?"),
    L("¿Quién le conoce mejor que él mismo?", "Who knows them better than they know themselves?"),
    L("¿Con quién tiene una cuenta pendiente?", "With whom do they have unfinished business?"),
  ] },
  { id: "secretos", titulo: L("Secretos y contradicciones", "Secrets and contradictions"), preguntas: [
    L("¿Qué secreto guarda?", "What secret do they keep?"),
    L("¿En qué se contradice (dice una cosa y hace otra)?", "Where do they contradict themselves (say one thing, do another)?"),
    L("¿Qué haría que traicionara sus principios?", "What would make them betray their principles?"),
    L("¿Cómo quiere que le recuerden?", "How do they want to be remembered?"),
  ] },
];

function Panel({ host }: { host: ToolHost }) {
  const personajes = host.cards.filter((c) => c.type === "character");
  const [sel, setSel] = useState<string>(personajes[0]?.id ?? "");
  const ficha = personajes.find((c) => c.id === sel) ?? personajes[0];
  if (!ficha) return <div className="panel"><p className="empty">{L("Crea antes una ficha de personaje (pestaña Fichas) para entrevistarlo.", "Create a character card first (Cards tab) to interview them.")}</p></div>;
  const resp: Respuestas = host.project.ext?.entrevista?.[ficha.id] ?? {};
  const poner = (k: string, v: string) => host.setProject((p) => ({ ...p, ext: { ...p.ext, entrevista: { ...p.ext?.entrevista, [ficha.id]: { ...p.ext?.entrevista?.[ficha.id], [k]: v } } } }));
  const bloques = BLOQUES(), av = avance(bloques, resp);
  const aNotas = () => {
    const md = aMarkdown(bloques, resp, 3);
    if (!md) return host.notify(L("Aún no hay respuestas.", "No answers yet."));
    const marca = `## ${L("Entrevista", "Interview")}`;
    const previas = ficha.notes.includes(marca) ? ficha.notes.slice(0, ficha.notes.indexOf(marca)).trimEnd() : ficha.notes.trimEnd(); // la entrevista anterior se sustituye
    host.patchCard(ficha.id, { notes: `${previas ? previas + "\n\n" : ""}${marca}\n\n${md}` });
    host.notify(L(`Entrevista copiada en las notas de ${ficha.name}`, `Interview copied into ${ficha.name}'s notes`));
  };
  return (
    <div className="panel entrevista">
      <div className="row">
        <select aria-label={L("Personaje", "Character")} value={ficha.id} onChange={(e) => setSel(e.target.value)}>
          {personajes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <progress value={av.hechas} max={av.total} aria-label={L("Avance", "Progress")} />
        <span className="muted">{av.hechas}/{av.total}</span>
        <span style={{ flex: 1 }} />
        <button onClick={() => host.openCard(ficha.id)}>{L("Abrir ficha", "Open card")}</button>
        <button title={L("Añade (o actualiza) la entrevista al final de las notas de la ficha", "Adds (or updates) the interview at the end of the card's notes")} onClick={aNotas}>{L("Pasar a las notas", "Copy to notes")}</button>
      </div>
      <p className="muted">{L("Contesta como si fueras el personaje, en primera persona. No hace falta responderlo todo: lo que te sorprenda suele ser lo más útil.", "Answer as the character, in first person. You don't need to answer everything: what surprises you is usually the most useful.")}</p>
      <Cuestionario key={ficha.id} grupos={bloques} resp={resp} onResp={poner} />
    </div>
  );
}

export const entrevistaPersonaje: ToolPlugin = { id: "entrevista-personaje", name: "Entrevista de personaje", Panel };
