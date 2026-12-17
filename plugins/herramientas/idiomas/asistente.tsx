// Asistente paso a paso para crear un idioma: sin tecnicismos, cada paso es una sola decisión y el siguiente se prepara solo.
import { Escrito } from "./escritura";
import { PRESETS, type Idioma, buscar, generar, palabraDe, sonidos, glifo, completarGramatica, azarDe, type Rasgo } from "./logica";

const ESTILOS: [string, string, string, string, string][] = [
  // clave del preset, nombre es, nombre en, descripción es, descripción en
  ["clásico", "Clásico", "Classic", "Equilibrado, como una lengua antigua.", "Balanced, like an ancient tongue."],
  ["suave", "Suave", "Soft", "Largo y melodioso, de elfos o de mar.", "Long and melodic, elvish or sea-like."],
  ["áspero", "Áspero", "Harsh", "Corto y duro, de montaña o de guerra.", "Short and hard, of mountains or war."],
  ["fluido", "Fluido", "Flowing", "Sílabas simples, fácil de pronunciar.", "Simple syllables, easy to say."],
];
const LARGO: [string, string, number, number][] = [["Cortas", "Short", 1, 2], ["Medias", "Medium", 2, 3], ["Largas", "Long", 3, 4]];
const ORDEN: [string, string, string][] = [["SVO", "Yo como pan", "I eat bread"], ["SOV", "Yo pan como", "I bread eat"], ["VSO", "Como yo pan", "Eat I bread"]];
const ESENCIALES: [string, string][] = [["agua", "water"], ["fuego", "fire"], ["tierra", "earth"], ["sol", "sun"], ["luna", "moon"], ["madre", "mother"], ["padre", "father"], ["amigo", "friend"], ["casa", "house"], ["sí", "yes"], ["no", "no"], ["hola", "hello"]];
export const PASOS = 6;

export function Asistente({ i, poner, es, nombres, paso, setPaso, ir }: {
  i: Idioma; poner: (p: Partial<Idioma>) => void; es: boolean; nombres: Record<Rasgo, string>; paso: number; setPaso: (n: number) => void; ir: (s: "traductor" | "diccionario") => void;
}) {
  const L = (a: string, b: string) => (es ? a : b);
  const muestra = (p: Pick<Idioma, "consonantes" | "vocales" | "silabas" | "prohibidas" | "minimo" | "maximo">, n = 5) => Array.from({ length: n }, (_, k) => generar({ ...i, ...p }, azarDe(`${i.id}|m|${k}|${p.consonantes}`), new Set())).join(" · ");
  const estiloActual = ESTILOS.find(([k]) => (["consonantes", "vocales", "silabas"] as const).every((c) => i[c] === PRESETS[k][c]))?.[0];
  // Los pasos 3 y 4 se rellenan solos: gramática y letras que falten.
  const completar = (x: Idioma): Partial<Idioma> => ({ afijos: completarGramatica(x, nombres, () => crypto.randomUUID()), glifos: Object.fromEntries(sonidos(x).map((s) => [s, x.glifos?.[s] || glifo(x, s)])) });
  const esencial = ESENCIALES.map(([a, b]) => es ? a : b);
  const fijar = (lema: string, palabra: string) => poner({ lexico: [...i.lexico.filter((p) => p.significado !== lema), { id: crypto.randomUUID(), palabra, significado: lema, clase: "sustantivo" }] });
  const siguiente = () => poner({ ...(paso === 2 ? completar(i) : {}), paso: paso + 1 }); // una sola escritura: dos seguidas se pisarían
  const titulos = [L("Cómo suena", "How it sounds"), L("Cómo de largas", "How long"), L("Cómo se ordena", "How it is ordered"), L("Sus letras", "Its letters"), L("Palabras esenciales", "Essential words"), L("Probar y terminar", "Test and finish")];

  return (
    <div className="asistente">
      <ol className="pasos" aria-label={L("Pasos", "Steps")}>
        {titulos.map((t, k) => <li key={t}><button className={k === paso ? "on" : ""} aria-current={k === paso ? "step" : undefined} onClick={() => setPaso(k)}>{k + 1}. {t}</button></li>)}
      </ol>

      {paso === 0 && <>
        <h3>{L("Paso 1. ¿Cómo suena tu idioma?", "Step 1. How does your language sound?")}</h3>
        <p className="muted">{L("Elige un estilo. Puedes cambiarlo cuando quieras; después podrás afinar cada sonido en la pestaña «Sonidos».", "Pick a style. You can change it any time; later you can fine-tune each sound in the “Sounds” tab.")}</p>
        <div className="columnas">
          {ESTILOS.map(([k, ne, nn, de, dn]) => (
            <button key={k} className={`tarjeta-hito ${estiloActual === k ? "on" : ""}`} aria-pressed={estiloActual === k} onClick={() => poner(PRESETS[k])}>
              <b>{es ? ne : nn}</b><br />{es ? de : dn}<br /><small className="muted">{muestra(PRESETS[k])}</small>
            </button>
          ))}
        </div>
      </>}

      {paso === 1 && <>
        <h3>{L("Paso 2. ¿Las palabras son cortas o largas?", "Step 2. Are words short or long?")}</h3>
        <div className="row">
          {LARGO.map(([ne, nn, a, b]) => <button key={ne} className={i.minimo === a && i.maximo === b ? "on" : ""} onClick={() => poner({ minimo: a, maximo: b })}>{es ? ne : nn}</button>)}
        </div>
        <p className="muted">{L("Así quedarían algunas palabras:", "Some words would look like this:")}</p>
        <div className="chips">{Array.from({ length: 8 }, (_, k) => <span key={k} className="chip">{generar(i, azarDe(`${i.id}|p2|${k}|${i.minimo}${i.maximo}`), new Set())}</span>)}</div>
      </>}

      {paso === 2 && <>
        <h3>{L("Paso 3. ¿En qué orden se dicen las cosas?", "Step 3. In what order are things said?")}</h3>
        <div className="row">
          {ORDEN.map(([o, a, b]) => <button key={o} className={i.orden === o ? "on" : ""} onClick={() => poner({ orden: o })}>{o}: {es ? a : b}</button>)}
        </div>
        <label className="campo">{L("El adjetivo va…", "The adjective goes…")}
          <select value={i.adjetivo} onChange={(e) => poner({ adjetivo: e.target.value as Idioma["adjetivo"] })}><option value="antes">{L("antes del nombre (gran rey)", "before the noun (great king)")}</option><option value="después">{L("después del nombre (rey grande)", "after the noun (king great)")}</option></select>
        </label>
        <p className="muted">{L("Al pulsar «Siguiente» se crean solos el plural, los tiempos y las personas del verbo.", "On “Next” the plural, tenses and verb persons are created for you.")}</p>
      </>}

      {paso === 3 && <>
        <h3>{L("Paso 4. Sus letras", "Step 4. Its letters")}</h3>
        <p className="muted">{L("Cada sonido tiene ya su propio signo. Así se escribiría una palabra:", "Each sound now has its own sign. This is how a word would be written:")}</p>
        {(() => { const w = palabraDe(i, es ? "agua" : "water"); return w ? <Escrito i={i} texto={w} /> : null; })()}
      </>}

      {paso === 4 && <>
        <h3>{L("Paso 5. Palabras esenciales", "Step 5. Essential words")}</h3>
        <p className="muted">{L("Doce palabras para empezar. Pulsa ↻ para cambiar una, o edítala. Lo que conserves queda fijado.", "Twelve words to start. Press ↻ to change one, or edit it. Whatever you keep is pinned.")}</p>
        <div className="lista"><table><tbody>
          {esencial.map((lema) => {
            const fijada = buscar(i, lema);
            const w = fijada?.palabra ?? palabraDe(i, lema);
            return (
              <tr key={lema}>
                <td>{lema}</td>
                <td><input aria-label={lema} value={w} onChange={(e) => fijar(lema, e.target.value)} /></td>
                <td><button aria-label={L("Otra palabra", "Another word")} onClick={() => fijar(lema, generar(i))}>↻</button></td>
              </tr>
            );
          })}
        </tbody></table></div>
        <div className="row"><button onClick={() => poner({ lexico: [...i.lexico, ...esencial.filter((l) => !buscar(i, l)).map((l) => ({ id: crypto.randomUUID(), palabra: palabraDe(i, l), significado: l, clase: "sustantivo" as const }))] })}>{L("Fijar todas", "Pin all")}</button></div>
      </>}

      {paso === 5 && <>
        <h3>{L("Paso 6. ¡Listo! Pruébalo", "Step 6. Done! Try it")}</h3>
        <ul>
          <li>{L("Sonidos", "Sounds")}: {estiloActual ? ESTILOS.find(([k]) => k === estiloActual)![es ? 1 : 2] : L("a medida", "custom")}</li>
          <li>{L("Orden", "Order")}: {i.orden}, {L("adjetivo", "adjective")} {i.adjetivo}</li>
          <li>{L("Afijos", "Affixes")}: {i.afijos.length} · {L("Letras", "Letters")}: {Object.keys(i.glifos ?? {}).length} · {L("Palabras fijadas", "Pinned words")}: {i.lexico.length}</li>
        </ul>
        <div className="row"><button className="on" onClick={() => ir("traductor")}>{L("Traducir una frase", "Translate a sentence")}</button><button onClick={() => ir("diccionario")}>{L("Ver el diccionario completo", "See the full dictionary")}</button></div>
        <p className="muted">{L("Después puedes afinar todo en las demás pestañas: Sonidos, Gramática, Letras, Dialectos y Cultura.", "Afterwards you can fine-tune everything in the other tabs: Sounds, Grammar, Letters, Dialects and Culture.")}</p>
      </>}

      <div className="row">
        <button disabled={paso === 0} onClick={() => setPaso(paso - 1)}>{L("← Atrás", "← Back")}</button>
        {paso < PASOS - 1 && <button className="on" onClick={siguiente}>{L("Siguiente →", "Next →")}</button>}
      </div>
    </div>
  );
}
