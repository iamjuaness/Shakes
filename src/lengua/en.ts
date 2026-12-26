// The rules of English.
import { celdas, lista, type Tabla } from "./concordancia.ts";
import { ADJETIVO, MP, NOMBRE, OTRA, P3P, P3S } from "./lexico.ts";
import { conCaso, empieza, reglero, w, type Hallazgo, type Parrafo, type ReglaLengua } from "./motor.ts";

const r = reglero("en");
type Encontrado = Omit<Hallazgo, "regla">;
const PASADO_IGUAL = /^(?:read|put|cut|let|set|hit|cost|hurt|shut|quit|split|spread|burst|cast|bet|rid|shed|wed|felt|fell|found|saw|lay|bore|wound|ground|bound|left|rent|smelt|spat|rose|shot|bit|lit|slit|hung|dove|wove|stove|stunk|sank|can|may|will|must|might|shall|ought|cross|off|down|right|out|back|well|even|just|better)$/;
const OTRA_FORMA: Record<string, string> = { is: "are", are: "is", was: "were", were: "was", has: "have", have: "has", does: "do", do: "does", "don't": "doesn't", "doesn't": "don't", goes: "go", go: "goes" };
const s3 = (v: string) => (/(?:s|x|z|ch|sh|o)$/.test(v) ? v + "es" : /[^aeiou]y$/.test(v) ? v.slice(0, -1) + "ies" : v + "s");
const base = (v: string) => (/ies$/.test(v) ? v.slice(0, -3) + "y" : /(?:s|x|z|ch|sh|o)es$/.test(v) ? v.slice(0, -2) : v.slice(0, -1));

// «He go», «They goes», «We was». A helper verb before the subject, or a clause that takes the base form, stops the rule.
const AYUDA = /^(?:do|does|did|must|can|could|shall|should|will|would|may|might|let|make|makes|made|see|saw|hear|heard|watch|watched|help|helped|that|lest|if|though|and|or|nor|than|as|like|why|not|didn't|don't|doesn't|won't|can't|couldn't|wouldn't|shouldn't|both|all|between|with|of|for|to|by|from|in|on|at|about|before|after|around|behind|but|except|is|was|are|were|be|have|had|has)$/;
function pronombre(p: Parrafo): Encontrado[] {
  return p.palabras.flatMap((s, i) => {
    const tercera = /^(?:he|she|it)$/.test(s.min), resto = /^(?:i|you|we|they)$/.test(s.min) && (s.min !== "i" || s.t === "I");
    if (!s.pega || (!tercera && !resto) || (p.palabras[i - 1]?.pega && AYUDA.test(p.palabras[i - 1].min))) return [];
    if (/^(?:it|you)$/.test(s.min) && !empieza(p, i)) return []; // they are also an object: «he made it work»
    let j = i + 1;
    while (p.palabras[j]?.pega && /^(?:always|never|also|still|often|just|really|only|usually|sometimes)$/.test(p.palabras[j].min)) j++;
    const v = p.palabras[j];
    if (!v) return [];
    const da = (por: string) => [{ from: s.from, to: v.to, sug: [p.texto.slice(s.from, v.from) + por] }];
    if (s.min === "i") return /^(?:is|are|has|does|doesn't|were)$/.test(v.min) && !(v.min === "were" && /\bif i$/i.test(p.texto.slice(0, s.to))) ? da({ is: "am", are: "am", were: "was" }[v.min] ?? OTRA_FORMA[v.min]) : [];
    if (tercera) {
      if (/^(?:have|do|don't|are)$/.test(v.min)) return da(OTRA_FORMA[v.min]);
      return v.m & P3P && !(v.m & (P3S | ADJETIVO | OTRA)) && !PASADO_IGUAL.test(v.min) && !/^(?:were|be)$/.test(v.min) && !/ed$/.test(v.min) ? da(s3(v.min)) : [];
    }
    if (/^(?:is|was|has|does|doesn't)$/.test(v.min)) return da(OTRA_FORMA[v.min]);
    return v.m & P3S && !(v.m & P3P) && !(v.m & NOMBRE && (!v.pega || /^(?:you|we)$/.test(s.min))) ? da(base(v.min)) : [];
  });
}

const TABLA: Tabla = {
  det: celdas("the:15 these:12 those:12 this:3 that:3 my:15 your:15 his:15 her:15 our:15 their:15"),
  grupos: [], pronombres: lista("this that these those his her"), preposiciones: lista("of in on at by with for to from"), de: new Set(),
  excepto: () => false, sujetos: new Map(), entre: new Set(), copulas: new Set(), intensos: new Set(), noSujeto: new Set(), ser: new Set(), variantes: () => [],
};
const PLURAL = /^(?:is|was|has|does|doesn't)$/, SINGULAR = /^(?:are|were|have|do|don't)$/;
// «The boys was»: only the helper verbs, because «the dogs runs» can be a compound noun.
function nombre(p: Parrafo): Encontrado[] {
  return p.palabras.flatMap((d, i) => {
    const n = p.palabras[i + 1], v = p.palabras[i + 2];
    if (i && !/[.!?…“"]\s*$/.test(p.texto.slice(0, d.from)) || !TABLA.det.has(d.min) || !d.pega || !n?.pega || !v || /^\p{Lu}/u.test(n.t)) return [];
    const plural = !!(n.m & MP) && !(n.m & 1) && !/^(?:news|series|species|means|politics|mathematics|physics|ethics|headquarters|works|mumps|measles)$/.test(n.min);
    const singular = !!(n.m & 1) && !(n.m & MP) && !/^(?:people|police|staff|team|family|crew|crowd|couple|group|majority|rest|public|government|committee|fish|sheep|deer|cattle|rich|poor|dead|young|old|number|data|media|audience|band|press|army|enemy|youth|lot|few|company|class|pair|gang|herd|flock|council|board|jury|navy|ones|others|following|best|worst|offspring|aircraft|living|wounded|blind|sick)$/.test(n.min) && !/(?:ese|ch|sh|ese|s)$/.test(n.min);
    return (plural && PLURAL.test(v.min)) || (singular && SINGULAR.test(v.min)) ? [{ from: d.from, to: v.to, sug: [`${d.t} ${n.t} ${OTRA_FORMA[v.min]}`] }] : [];
  });
}

const VOCAL = "(?!(?:uni(?!n)|use|usu|usa|usi|uti|ute|ura|eu|ew|one(?![\\p{L}])|once|one-|ouija|ubiq))[aeiou]\\p{L}*";
const HACHE = "(?:hour|hours|honest|honestly|honou?r\\p{L}*|heir\\p{L}*)";

export const REGLAS: ReglaLengua[] = [
  r("en-falta-espacio-punto", "tipografia", "media", /(?<=(?<![^\s“"‘'(])[\p{L}'’]*\p{Ll}{2})[.…](?=\p{Lu}\p{Ll}+(?![@.\p{L}]))/gu, "Falta un espacio después del signo.", "Missing space after the sign.", "It ended.Nobody spoke.", "It ended. Nobody spoke.", { fix: (m) => `${m[0]} ` }),
  r("en-puntos-pegados", "tipografia", "baja", /\.{3}(?=\p{L})/gu, "Falta un espacio después de los puntos suspensivos.", "Missing space after the ellipsis.", "I waited...and waited.", "I waited… and waited.", { fix: () => "… " }),
  r("en-comilla-punto", "tipografia", "baja", /(?<=\p{L})(["”])([,.])(?=\s|$)/gu, "En inglés de Estados Unidos, el punto y la coma van dentro de las comillas.", "In American English, the full stop and the comma go inside the quotes.", "“Come here”, he said.", "“Come here,” he said.", { fix: (m) => m[2] + m[1] }),

  r("en-an", "determinante", "alta", new RegExp(`(?<![\\p{L}'’.-])a(?=\\s+(?:${VOCAL}|${HACHE})(?!\\p{L}))`, "giu"), "Antes de un sonido vocal se usa «an».", "Use “an” before a vowel sound.", "He ate a apple.", "He ate an apple.", { fix: "an", vale: (m) => m[0] === "a" || !m.index || /[.!?“"]\s*$/.test(m.input!.slice(0, m.index)) }),
  r("en-a", "determinante", "alta", new RegExp(`(?<![\\p{L}'’.-])an(?=\\s+(?!${VOCAL}|${HACHE})(?!h(?:istor|otel|eroic|abitual))\\p{L}{2,})`, "giu"), "Antes de un sonido consonante se usa «a».", "Use “a” before a consonant sound.", "She bought an car.", "She bought a car.", { fix: "a", vale: (m) => !/^ \p{L}?\p{Lu}/u.test(m.input!.slice(m.index! + 2)) }),
  r("sujeto-verbo", "sujeto", "alta", (p) => [...pronombre(p), ...nombre(p)], "El verbo no concuerda con el sujeto.", "The verb does not agree with the subject.", "He go home.", "He goes home."),

  r("en-of", "homofono", "alta", w("(could|should|would|must|might) of", "(?!\\s+course)"), "Se escribe «have», no «of».", "Write “have”, not “of”.", "You should of called.", "You should have called.", { fix: (m) => `${m[1]} have` }),
  r("en-its", "homofono", "alta", w("its", "(?=\\s+(?:a|an|the|not|been|going|just|so|too|raining|snowing|time to|my|your)(?![\\p{L}]))"), "«It is» se escribe «it's».", "“It is” is written “it's”.", "Its raining again.", "It's raining again.", { fix: "it's" }),
  r("en-its-posesivo", "homofono", "alta", /(?<=(?:wagged|lost|shook|raised|opened|closed|lifted|licked|turned|spread|with|of|in|on|under|from) )it['’]s(?= \p{L}+)(?! (?:a|an|the|not|been|going|raining|all|time)(?!\p{L}))/giu, "El posesivo es «its», sin apóstrofo.", "The possessive is “its”, with no apostrophe.", "The dog wagged it's tail.", "The dog wagged its tail.", { fix: "its" }),
  r("en-your", "homofono", "alta", w("your", "(?=\\s+(?:welcome|going|a|an|the|not|gonna|right about|so|too|very|being)(?![\\p{L}]))"), "«You are» se escribe «you're».", "“You are” is written “you're”.", "Your welcome.", "You're welcome.", { fix: "you're" }),
  r("en-than", "homofono", "alta", w("(?:(?:more|less|rather|other|better|worse|\\p{L}{2,}er)(?: \\p{L}+)?) then", "(?=\\s+(?:\\p{L}))"), "Las comparaciones llevan «than».", "Comparisons take “than”.", "He is taller then me.", "He is taller than me.", { fix: (m) => m[0].replace(/then$/i, "than"), vale: (m) => /^(?:more|less|rather|better|worse|taller|bigger|smaller|older|younger|larger|longer|shorter|higher|lower|stronger|faster|harder|warmer|colder|greater|richer|closer|deeper|further|darker|other)(?!\p{L})/iu.test(m[0]) && !/ (?:and|but|he|she|it|they|i|we) then$/i.test(m[0]) }),
  r("en-there", "homofono", "alta", w("(?:their|they['’]re)(?= (?:is|are|was|were|has been|will be)(?!\\p{L}))"), "Para decir que algo existe: «there».", "To say that something exists: “there”.", "Their is a man outside.", "There is a man outside.", { fix: "there" }),
  r("en-their", "homofono", "alta", (p) => p.palabras.flatMap((x, i) => {
    const [n, v] = [p.palabras[i + 1], p.palabras[i + 2]];
    if (!/^(?:there|they're)$/.test(x.min) || !x.pega || !n || /^\p{Lu}/u.test(n.t)) return [];
    const nombre = /^(?:house|houses|fault|car|cars|mother|father|parents|children|son|daughter|way|home|hands|eyes|faces|heads|names|name|own|lives|life|money|clothes|friends|friend|door|room|dog|voices|job|turn|heads|minds|bags|seats|shoes)$/.test(n.min);
    return nombre && (!v || x.min === "they're" || !/^(?:is|are)$/.test(p.palabras[i - 1]?.min ?? "") || /^fault$/.test(n.min)) ? [{ from: x.from, to: x.to, sug: [conCaso(x.t, "their")] }] : [];
  }), "El posesivo es «their».", "The possessive is “their”.", "There house burned down.", "Their house burned down."),
  r("en-whose", "homofono", "alta", w("whose(?=\\s*(?:\\?|there|that\\?|coming|going|the|here|ready|been)(?!\\p{L}))|who['’]s(?=\\s+(?:coat|car|house|book|fault|idea|turn|side|hand|name|child|dog|job|money|phone|room)(?!\\p{L}))"), "«Who is» es «who's». El posesivo es «whose».", "“Who is” is “who's”. The possessive is “whose”.", "Whose there?", "Who's there?", { fix: (m) => conCaso(m[0], /^whose/i.test(m[0]) ? "who's" : "whose") }),
  r("en-too", "homofono", "alta", w("(?:is|was|were|are|am|it's|be|been|far|get|got) to(?= (?:late|early|tired|big|small|much|many|old|young|hot|cold|far|long|short|dark|heavy|weak|soon|bad|good|loud|quiet|fast|slow|expensive)(?!\\p{L}))"), "«Demasiado» es «too».", "“Too” means more than enough.", "It is to late.", "It is too late.", { fix: (m) => m[0].replace(/to$/i, "too") }),
  r("en-contraccion", "homofono", "alta", w("(?:do|did|does|is|was|are|were|has|have|had|would|could|should|must|ca|wo)['’]nt|(?:dont|didnt|doesnt|isnt|wasnt|arent|werent|hasnt|havent|hadnt|wouldnt|couldnt|shouldnt|wont|cant|im|ive|youre|theyre)"), "La contracción lleva el apóstrofo en otro sitio.", "The apostrophe of the contraction is missing or in the wrong place.", "I dont know.", "I don't know.", { vale: (m) => !/^(?:IM|CANT)$/.test(m[0]), fix: (m) => { const s = m[0].replace(/['’]/, ""); return /^i(?:m|ve)$/i.test(s) ? `I'${s.slice(1).toLowerCase()}` : /re$/i.test(s) && !/nt$/.test(s) ? s.replace(/re$/i, "'re") : s.replace(/nt$/i, "n't").replace(/^won't$/i, (x) => x); } }),
  r("en-except", "homofono", "alta", w("(?:everyone|everybody|everything|all|nobody|nothing|anyone) accept"), "«Excepto» es «except».", "“Except” leaves something out.", "Everyone accept Tom.", "Everyone except Tom.", { fix: (m) => m[0].replace(/accept$/i, "except") }),
  r("en-used-to", "homofono", "alta", w("(?:I|he|she|we|they|you|it) use to|(?:was|were|is|are|am) suppose to"), "El participio acaba en «d»: «used to», «supposed to».", "It ends in “d”: “used to”, “supposed to”.", "I use to live here.", "I used to live here.", { fix: (m) => m[0].replace(/(use|suppose) to$/i, "$1d to"), vale: (m) => !/(?:did|didn't|does|do|didn’t) $/i.test(m.input!.slice(0, m.index)) && !/^(?:i|we|they|you) use to$/.test(m[0]) }),
  r("en-affect", "homofono", "alta", w("(?:an?|the|any|no|little|great|strong|special) affect(?! disorder)|(?:to|will|would|can|could|may|might|not) effect(?= (?:her|him|them|me|us|you|the|my|his|your|our|their)(?!\\p{L}))"), "«Effect» es el nombre y «affect» es el verbo.", "“Effect” is the noun and “affect” is the verb.", "It had a strong affect.", "It had a strong effect.", { fix: (m) => (/affect$/i.test(m[0]) ? m[0].replace(/affect$/i, "effect") : m[0].replace(/effect$/i, "affect")) }),
  r("en-lose", "homofono", "alta", w("(?:will|would|to|can|could|not|don't|didn't|never|may|might|you'll|we'll|I'll|they'll) loose(?= (?:\\p{L}))"), "«Perder» es «lose».", "“Lose” is the verb. “Loose” means not tight.", "You will loose it.", "You will lose it.", { fix: (m) => m[0].replace(/loose$/i, "lose") }),
  r("en-past", "homofono", "alta", w("(?:walk|drove|ran|went|drive|run|go|look|flew|rode|stare|slip|march|creep|crept)(?:ed|d)? passed"), "La preposición es «past».", "The preposition is “past”.", "He walked passed the church.", "He walked past the church.", { fix: (m) => m[0].replace(/passed$/i, "past") }),
  r("en-alot", "homofono", "alta", w("alot"), "Son dos palabras: «a lot».", "Two words: “a lot”.", "I miss her alot.", "I miss her a lot.", { fix: "a lot", segura: true }),
  r("en-expresiones", "homofono", "media", w("irregardless|could care less|for all intensive purposes|on accident|one in the same|nip it in the butt|case and point|deep seeded|peaked (?:my|his|her|your|their) interest"), "La expresión está mal escrita.", "This is not the correct form of the expression.", "I could care less.", "I couldn't care less.", { fix: (m) => ({ irregardless: "regardless", "could care less": "couldn't care less", "for all intensive purposes": "for all intents and purposes", "on accident": "by accident", "one in the same": "one and the same", "nip it in the butt": "nip it in the bud", "case and point": "case in point", "deep seeded": "deep-seated" })[m[0].toLowerCase()] ?? m[0].replace(/^p\p{L}+/iu, "piqued") }),

  r("en-pleonasmo", "muletilla", "media", w("(return\\p{L}*) back|(repeat\\p{L}*)(?: it)? again|(?:free) (gift)|(?:end) (result)|(nodd?\\p{L}*) (?:his|her|my|their) head|(shrugg?\\p{L}*) (?:his|her|my|their) shoulders|unexpected (surprise)|(whisper\\p{L}*) (?:quietly|softly)|(join\\p{L}*) together|more (better|worse|taller|older)|(?:most|very|more) (unique)|(thought) to (?:himself|herself|myself|themselves)|(?:each and) (every)|(rose|rise|rises|lift|lifted) up|(shout\\p{L}*|yell\\p{L}*) loudly|past (history)|(?:advance) (warning)"), "La expresión dice dos veces lo mismo.", "The expression says the same thing two times.", "He returned back.", "He returned.", { fix: (m) => m.slice(1).find(Boolean)! }),
  r("en-cliche", "muletilla", "baja", w("at the end of the day|cold as ice|white as a sheet|in the nick of time|heart skipped a beat|chill (?:ran )?down (?:her|his|my) spine|avoid like the plague|a deafening silence|time stood still|needle in a haystack"), "Frase hecha: busca una imagen propia.", "Cliché: find your own image.", "Time stood still.", "The clock was the only sound."),
  r("en-flojas", "muletilla", "baja", w("very|really|just|quite|rather|somehow|somewhat|basically|actually|totally|literally|honestly|kind of|sort of"), "Palabra de relleno: prueba la frase sin ella.", "Filler word: try the sentence without it.", "It was really cold.", "It was cold."),
  r("en-adverbio", "estilo", "baja", /(?<![\p{L}])(?!only|early|family|reply|supply|apply|holy|ugly|lovely|lonely|friendly|belly|jelly|ally|fly|July|Italy)\p{L}{3,}ly(?![\p{L}])/giu, "Adverbio en -ly: ¿sirve un verbo más fuerte?", "-ly adverb: would a stronger verb do?", "He walked slowly.", "He strolled."),
  r("en-pasiva", "estilo", "baja", w("(?:am|is|are|was|were|be|been|being) (?:\\p{L}+ed|known|seen|done|made|given|taken|found|written|told|held|left|put|built|born)"), "Voz pasiva: ¿quién hace la acción?", "Passive voice: who does the action?", "The door was opened.", "Tom opened the door."),
  r("en-filtro", "narrativa", "baja", w("(?:saw|heard|felt|noticed|realized|realised|watched|wondered|decided) (?:that|the|a|an|how)"), "Verbo filtro: muestra lo que percibe el personaje.", "Filter verb: show what the character perceives.", "She saw that it rained.", "It rained."),
  r("en-emocion", "narrativa", "baja", w("(?:was|were|felt|seemed|looked) (?:very )?(?:angry|sad|happy|nervous|scared|afraid|excited|worried|upset|furious|anxious|relieved)"), "Emoción contada: enséñala con una acción o una frase.", "Told emotion: show it with an action or a line.", "He was nervous.", "His hands shook."),
  r("en-empezo", "narrativa", "baja", w("(?:started|began|starts|begins) to \\p{L}+"), "«Began to» suele sobrar.", "“Began to” is usually unnecessary.", "She began to run.", "She ran."),
  r("en-acotacion", "narrativa", "baja", w("(?:he|she|they|I) (?:exclaimed|opined|retorted|chortled|ejaculated|queried|proclaimed|interjected)"), "Verbo de habla llamativo: «said» o una acción pasan inadvertidos.", "Showy dialogue tag: “said” or an action disappears better.", "“No,” he opined.", "“No,” he said."),
  r("en-acotacion-adverbio", "narrativa", "baja", w("(?:said|asked|replied) \\p{L}+ly"), "Adverbio en la acotación: que el tono se note en las palabras.", "Adverb on a dialogue tag: let the words carry the tone.", "“Out,” he said angrily.", "“Out.”"),
];
