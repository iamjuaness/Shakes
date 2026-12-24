// The rules of German. The article and the noun agree if they share a case, a gender and a number.
import { ADJETIVO, CELDAS, NOMBRE, OTRA, P1P, P1S, P2P, P2S, P3P, P3S, PARTICIPIO, PERSONAS } from "./lexico.ts";
import { empiezaFrase, reglero, w, conCaso, type Contexto, type Hallazgo, type Parrafo, type ReglaLengua } from "./motor.ts";

const r = reglero("de");
type Encontrado = Omit<Hallazgo, "regla">;
// One letter for each cell: the case (N, A, D, G) and then the gender or the plural (m, f, n, p).
const c = (s: string) => s.split(" ").reduce((t, x) => t | (1 << ("NADG".indexOf(x[0]) * 4 + "mfnp".indexOf(x[1]))), 0);
const DER = c("Nm Df Gf Gp"), DIE = c("Nf Np Af Ap"), DAS = c("Nn An"), DEN = c("Am Dp"), DEM = c("Dm Dn"), DES = c("Gm Gn"), DIESES = DAS | DES;
const EIN = c("Nm Nn An"), EINE = c("Nf Af"), EINEN = c("Am"), EINER = c("Df Gf");
const DET = new Map<string, number>([
  ["der", DER], ["die", DIE], ["das", DAS], ["den", DEN], ["dem", DEM], ["des", DES], ["ein", EIN], ["eine", EINE], ["einen", EINEN], ["einem", DEM], ["einer", EINER], ["eines", DES],
  ...["dies", "jen", "welch"].flatMap((x): [string, number][] => [[x + "er", DER], [x + "e", DIE], [x + "es", DIESES], [x + "en", DEN | DES], [x + "em", DEM]]),
  ...["mein", "dein", "sein", "unser", "kein"].flatMap((x): [string, number][] => [[x, EIN], [x + "e", DIE], [x + "en", DEN], [x + "em", DEM], [x + "er", DER & ~c("Nm")], [x + "es", DES]]),
  ["ihre", DIE], ["ihren", DEN], ["ihrem", DEM], ["ihrer", DER & ~c("Nm")], ["ihres", DES], ["zum", DEM], ["im", DEM], ["am", DEM], ["vom", DEM], ["beim", DEM], ["zur", c("Df")], ["ins", c("An")], ["ans", c("An")],
]);
const FORMAS = [["der", "die", "das"], ["ein", "eine"], ["dieser", "diese", "dieses"], ["mein", "meine"], ["dein", "deine"], ["sein", "seine"], ["unser", "unsere"], ["kein", "keine"], ["jener", "jene", "jenes"], ["einen", "eine", "ein"]];
const mayus = (s: string) => s[0].toUpperCase() + s.slice(1);
// After a comma, «die» or «das» can be a relative pronoun: «das Buch, das Kinder lesen».
const relativo = (p: Parrafo, i: number) => /,\s*(?:\p{Ll}+\s+)?$/u.test(p.texto.slice(0, p.palabras[i].from));

function articulo(p: Parrafo, { lex }: Contexto): Encontrado[] {
  return p.palabras.flatMap((d, i) => {
    const x = DET.get(d.min), n = p.palabras[i + 1];
    if (!x || !d.pega || !n || !/^\p{Lu}\p{Ll}/u.test(n.t) || !(n.m & NOMBRE) || n.m & x & CELDAS || n.m & ~(NOMBRE | CELDAS) || n.t === "Email" || relativo(p, i)) return [];
    if (/e[nr]?$/.test(n.t) && [n.min, n.min.replace(/e[nr]?$/, "")].some((a) => lex(a) & ADJETIVO)) return []; // «der Vorsitzende» changes as an adjective
    if (/^\p{Lu}/u.test(p.palabras[i + 2]?.t ?? "") && d.min !== "eine" && d.min !== "ein") return []; // «das Peter Haus»: two names
    const otros = (FORMAS.find((f) => f.includes(d.min)) ?? []).filter((f) => f !== d.min && (DET.get(f) ?? 0) & x & 0 || (f !== d.min && (DET.get(f) ?? 0) & n.m & CELDAS & c("Nm Nf Nn Np")));
    return [{ from: d.from, to: n.to, sug: otros.slice(0, 2).map((o) => `${conCaso(d.t, o)} ${n.t}`) }];
  });
}

const SUJETOS = new Map<string, number>([["ich", P1S], ["du", P2S], ["er", P3S], ["sie", P3S | P3P], ["es", P3S | P3P], ["man", P3S], ["wir", P1P], ["ihr", P2P | P3S]]);
const NO_SUJETO = /^(?:Menge|Reihe|Anzahl|Paar|Hälfte|Mehrheit|Dutzend|Gruppe|Teil|Großteil|Mehrzahl|Tag|Tage|Nacht|Woche|Wochen|Monat|Monate|Jahr|Jahre|Morgen|Abend|Mal|Zeit|Stunde|Stunden|Augenblick|Moment|Rest|Serie|Leute|Haufen)$/;
const NO_OBJETO = /^(?:ich|du|er|sie|es|wir|ihr|man|niemand|jemand|jeder|jede|keiner|alle|einer|wer|der|die|das|ein|eine|mein|meine|sein|seine|kein|keine|dieser|diese|dieses|beide|viele|manche|einige|zwei|drei|andere)$/;
// Only at the start of a sentence: there the verb is always the second element.
function sujetoVerbo(p: Parrafo): Encontrado[] {
  return p.palabras.flatMap((s, i) => {
    if (!s.pega || !empiezaFrase(p, i)) return [];
    const persona = SUJETOS.get(s.min), v = p.palabras[i + 1];
    if (persona) return v && v.m & PERSONAS && !(v.m & persona) && !(v.m & (OTRA | ADJETIVO | NOMBRE)) && /^\p{Ll}/u.test(v.t) ? [{ from: s.from, to: v.to }] : [];
    const d = DET.get(s.min), n = v, w2 = p.palabras[i + 2], sig = p.palabras[i + 3];
    if (!d || !n?.pega || !(n.m & NOMBRE) || NO_SUJETO.test(n.t) || !w2 || !(w2.m & PERSONAS) || w2.m & (OTRA | ADJETIVO | NOMBRE) || /^\p{Lu}/u.test(w2.t)) return [];
    const nom = n.m & d & c("Nm Nf Nn Np");
    if (!nom || (sig && w2.pega && (NO_OBJETO.test(sig.min) || /^\p{Lu}/u.test(sig.t)))) return []; // «Die Kinder sieht er nicht»
    const plural = nom === c("Np");
    if (!plural && nom & c("Np")) return [];
    return (plural ? w2.m & P3P : w2.m & P3S) ? [] : w2.m & (P3S | P3P) ? [{ from: s.from, to: w2.to }] : [];
  });
}

// A comma before the conjunction of a clause.
const SIN_COMA = /^(?:und|oder|aber|sondern|denn|als|wie|auch|nur|erst|nicht|selbst|sogar|besonders|allem|immer|kurz|gleich|außer|anstatt|statt|ohne|so|bis|insbesondere|sowie|bzw|vor|nach|seit|je|kaum|auf|genau|gerade|schon|noch|ob|dass|wenn|weil|bevor|nachdem|doch|ja|da|egal|zwar|vielleicht|vor allem|eben|bloß|einzig|jedes|jedesmal|mal|falls|weniger|mehr|dann|wissen|oder)$/;
const NOMINATIVO = /^(?:ich|du|er|sie|es|wir|ihr|man)$/;
function subordinada(p: Parrafo): Encontrado[] {
  return p.palabras.flatMap((x, i) => {
    const a = p.palabras[i - 1], b = p.palabras[i + 1], segura = /^(?:dass|weil|obwohl|falls|bevor|sobald|solange)$/.test(x.t);
    if (!a?.pega || !b || !x.pega || SIN_COMA.test(a.min) || !(segura || (/^(?:ob|wenn|bis|während|nachdem|damit|warum|weshalb)$/.test(x.t) && NOMINATIVO.test(b.min)))) return [];
    if (/^(?:Wochen?|Tage?|Jahre?|Monate?|Stunden?|Minuten?|Sekunden?|Augenblicke?|Zeit)$/.test(a.t)) return []; // «zwei Tage bevor er kam»
    if (x.t === "damit" && !(a.m & (PERSONAS | PARTICIPIO))) return [];
    return [{ from: a.to, to: x.to, sug: [`, ${x.t}`] }];
  });
}

// «Der hund»: a word that is not in the lexicon with a small letter, and is a noun with a capital letter.
function mayuscula(p: Parrafo, { lex }: Contexto): Encontrado[] {
  return p.palabras.flatMap((x, i) => {
    if (!/^\p{Ll}{3,}$/u.test(x.t) || /^(?:all|top|ade|minus|viertel|not|notfalls|paar|nachmittags?|abends?|leibeigen\p{L}*)$/u.test(x.t) || /[-’'@./]/.test(p.texto[x.from - 1] ?? "") || /^[-’'@/]|^\.\p{L}/u.test(p.texto.slice(x.to))) return [];
    const N = lex(mayus(x.t)), a = p.palabras[i - 1], d = a?.pega ? DET.get(a.min) : undefined;
    if (!(N & NOMBRE)) return [];
    // After an article, a word that is only a verb («die stimme») is a noun too, if it agrees and a verb comes next.
    const verbo = !!d && !!(d & N & CELDAS) && !(x.m & ~PERSONAS) && !relativo(p, i - 1)
      && (!/^(?:die|der|das|den|dem)$/.test(a!.min) || (!(x.m & P3P) && x.pega && !!(p.palabras[i + 1].m & PERSONAS) && !(p.palabras[i + 1].m & OTRA)));
    return !x.m || verbo ? [{ from: x.from, to: x.to, sug: [mayus(x.t)] }] : [];
  });
}

const COMPARATIVO = "größer|kleiner|älter|jünger|besser|schlechter|schneller|langsamer|stärker|schwächer|schöner|höher|tiefer|länger|kürzer|wärmer|kälter|teurer|billiger|lieber|reicher|ärmer|lauter|leiser|heller|dunkler|schwerer|leichter|weiter|näher|früher|später";
export const REGLAS: ReglaLengua[] = [
  r("concordancia", "determinante", "alta", articulo, "El artículo no concuerda con el nombre en género, número o caso.", "The article does not agree with the noun in gender, number or case.", "Die Mann wartete.", "Der Mann wartete."),
  r("sujeto-verbo", "sujeto", "alta", sujetoVerbo, "El verbo no concuerda con el sujeto.", "The verb does not agree with the subject.", "Du kennt ihn.", "Du kennst ihn."),
  r("de-coma", "subordinada", "alta", subordinada, "Delante de una oración subordinada va coma.", "A comma goes before a subordinate clause.", "Ich glaube dass er kommt.", "Ich glaube, dass er kommt."),
  r("de-mayuscula", "mayuscula", "alta", mayuscula, "Los nombres se escriben con mayúscula.", "Nouns have a capital letter.", "Der hund bellte.", "Der Hund bellte."),

  r("de-dass", "homofono", "alta", (p) => p.palabras.flatMap((x, i) => {
    const a = p.palabras[i - 1], b = p.palabras[i + 1];
    if (x.t === "das" && a && b && x.pega && /^,\s+$/.test(p.texto.slice(a.to, x.from)) && NOMINATIVO.test(b.min) && /^\p{Ll}/u.test(a.t) && a.m & (PERSONAS | OTRA | ADJETIVO) && !/^(?:etwas|nichts|alles|das|dasjenige|jenes|dieses|eines|vieles|manches|einiges|ist|war|sind|hat|hatte|an|auf|aus|ein|ab|vor|zu|mit|los|hinein|heraus)$/.test(a.min)) return [{ from: x.from, to: x.to, sug: ["dass"] }];
    if (/^dass$/i.test(x.t) && empiezaFrase(p, i) && b?.pega && b.m & NOMBRE && b.m & c("Nn") && !(b.m & c("Np")) && !/,/.test(p.texto.slice(x.to)) && p.palabras[i + 2]?.m & PERSONAS) return [{ from: x.from, to: x.to, sug: [conCaso(x.t, "das")] }];
    return [];
  }), "«Dass» une dos oraciones. «Das» es artículo o pronombre.", "«Dass» joins two clauses. «Das» is an article or a pronoun.", "Ich glaube, das er kommt.", "Ich glaube, dass er kommt."),
  r("de-seit", "homofono", "alta", w("seid(?= (?:gestern|heute|vorgestern|Jahren|Tagen|Wochen|Monaten|Stunden|dem|der|den|einem|einer|langem|kurzem|Anfang|Ende|Beginn|damals|jeher|wann|\\p{N}+)(?!\\p{L}))"), "El tiempo es «seit». «Seid» es del verbo «sein».", "The time is «seit». «Seid» is from the verb «sein».", "Seid gestern regnet es.", "Seit gestern regnet es.", { fix: "seit" }),
  r("de-seid", "homofono", "alta", /(?<=(?<!\p{L})[Ii]hr )seit(?!\p{L})|(?<=^|[.!?…]\s|[„»“"]\s?)Seit(?= ihr [^,.!?]*\?)/gu, "Del verbo «sein»: «seid».", "From the verb «sein»: «seid».", "Ihr seit spät dran.", "Ihr seid spät dran.", { fix: "seid" }),
  r("de-als", "homofono", "alta", w(`(?:${COMPARATIVO}|mehr|weniger|anders) (?:wie|den)(?= )`), "El comparativo lleva «als».", "The comparative takes «als».", "Er ist größer wie ich.", "Er ist größer als ich.", { fix: (m) => m[0].replace(/\p{L}+$/u, "als"), vale: (m) => !/(?:nicht|nie|kein\p{L}*|so|genau\p{L}*) $/iu.test(m.input!.slice(0, m.index)) && !/^(?:mehr|weniger|anders|weiter|früher|später|lieber|näher) den$/i.test(m[0]) && !(/ den$/i.test(m[0]) && /^ \p{Lu}/u.test(m.input!.slice(m.index! + m[0].length))) }),
  r("de-superlativo", "homofono", "alta", w("einzigst(?:e[nrsm]?)|(?:in )?keinster Weise|optimalst(?:e[nrsm]?)"), "Esta palabra no tiene superlativo.", "This word has no superlative.", "Der einzigste Zeuge.", "Der einzige Zeuge.", { fix: (m) => m[0].replace(/einzigst/i, (x) => conCaso(x, "einzig")).replace("keinster", "keiner").replace(/optimalst/i, (x) => conCaso(x, "optimal")) }),
  r("de-junto", "homofono", "alta", w("entgültig(?:e[nrsm]?)?|vorallem|garnicht|garnichts|garkein(?:e[nrsm]?)?|aufeinmal|zumindestens|desweiteren|imbezug|zuende|aufjedenfall|ausversehen|vorort|das selbe|der selbe|die selbe|den selben|dem selben|die selben|standart|vorraus|warscheinlich|agressiv|ebend"), "La palabra está mal escrita.", "The word is not correct.", "Er hat garnicht geschlafen.", "Er hat gar nicht geschlafen.", { fix: (m) => conCaso(m[0], m[0].toLowerCase().replace(/^entg/, "endg").replace(/^vorallem$/, "vor allem").replace(/^gar(?=n|k)/, "gar ").replace(/^aufeinmal$/, "auf einmal").replace(/^zumindestens$/, "zumindest").replace(/^desweiteren$/, "des Weiteren").replace(/^imbezug$/, "in Bezug").replace(/^zuende$/, "zu Ende").replace(/^aufjedenfall$/, "auf jeden Fall").replace(/^ausversehen$/, "aus Versehen").replace(/^vorort$/, "vor Ort").replace(/^(d\p{L}+) (selben?)$/u, "$1$2").replace(/^standart$/, "Standard").replace(/^vorraus$/, "voraus").replace(/^warsch/, "wahrsch").replace(/^agress/, "aggress").replace(/^ebend$/, "eben")) }),
  r("de-nachdem", "homofono", "alta", w("nach dem(?= (?:ich|du|er|sie|es|wir|ihr|man)(?!\\p{L}))"), "La conjunción es una palabra: «nachdem».", "The conjunction is one word: «nachdem».", "Nach dem er ging, sang sie.", "Nachdem er ging, sang sie.", { fix: "nachdem" }),
  r("de-wider", "homofono", "alta", w("wieder(?= (?:aller|alles|jedes|jede|besseres|besseren|Erwarten|Willen)(?!\\p{L}))"), "«En contra de» es «wider».", "“Against” is «wider».", "Wieder aller Erwartung.", "Wider aller Erwartung.", { fix: "wider" }),
  r("de-tot", "homofono", "alta", /(?<=(?<!\p{L})(?:ist|war|bin|sind|waren|seien|sei|schon|bereits|längst) )Tod(?=\s*(?:[.,;!?…]|$))/gu, "El adjetivo es «tot». «Tod» es la muerte.", "The adjective is «tot». «Tod» is the death.", "Er ist Tod.", "Er ist tot.", { fix: () => "tot" }),
  r("de-kein-sinn", "gramatica", "alta", w("(?:macht|machte|ergibt|ergab|hat|hatte) (?:doch |gar |hier )?kein Sinn"), "«Sinn» es masculino: «keinen Sinn».", "«Sinn» is masculine: «keinen Sinn».", "Das macht kein Sinn.", "Das macht keinen Sinn.", { fix: (m) => m[0].replace("kein Sinn", "keinen Sinn") }),
  r("de-wegen", "homofono", "baja", w("(?:wegen|trotz|während) dem"), "En texto formal, esta preposición pide genitivo.", "In formal text, this preposition takes the genitive.", "Wegen dem Regen.", "Wegen des Regens.", { fix: (m) => m[0].replace(/dem$/i, "des") }),

  r("pleonasmo", "muletilla", "media", w("nach oben (hinauf)|nach unten (hinunter|hinab)|(wiederhol\\p{L}+)(?: \\p{L}+){0,2} (?:noch einmal|nochmals|nochmal)|unerwartete (Überraschung)|(nick\\p{L}+) mit dem Kopf|(flüster\\p{L}+) leise|End(?:resultat|ergebnis)|schon (bereits)|bereits (schon)|(wieder)holt (?:noch einmal|erneut)|weißer Schimmel|alter Greis"), "La expresión dice dos veces lo mismo.", "The expression says the same thing two times.", "Er nickte mit dem Kopf.", "Er nickte.", { fix: (m) => m.slice(1).find(Boolean) ?? (/^End/i.test(m[0]) ? mayus(m[0].slice(3)) : m[0].split(" ")[1]) }),
  r("muletilla", "muletilla", "baja", w("eigentlich|irgendwie|sozusagen|halt|im Endeffekt|quasi|ziemlich|wirklich|einfach|im Grunde|gewissermaßen|total|letztendlich|mehr oder weniger|praktisch"), "Muletilla: casi siempre sobra.", "Filler: the sentence is usually better without it.", "Das ist halt so.", "Das ist so."),
  r("en-pasiva", "estilo", "baja", w("(?:wird|werden|wurde|wurden) (?:\\p{L}+ ){0,3}?ge\\p{L}+(?:t|en)"), "Voz pasiva: ¿quién hace la acción?", "Passive voice: who does the action?", "Die Tür wurde geöffnet.", "Anna öffnete die Tür."),
];
