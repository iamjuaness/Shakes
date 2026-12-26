// Makes the lexicon of each language (LEN-03): node scripts/lexico.mjs [es pt fr de en]
// The sources are in `corpus/lexicos`, which git ignores. `corpus/lexicos/fuentes.txt` has the commit of each one.
//   es  jaumeortola/spanish-dict-tools          LGPL 2.1       diccionari-arrel/{noms,adjectius,verbs}-fdic.txt and models-verbals
//   pt  languagetool-org/portuguese-pos-dict    LGPL 2.1       data/src-dict/{nouns,adjectives,verbs}-fdic.txt and models-verbals
//   fr  languagetool-org/french-pos-dict        CC BY-SA 4.0   data/src-dict/dict.txt
//   de  languagetool-org/german-pos-dict        CC BY-SA 4.0   german.dict
//   en  dictionary-en (npm)                     MIT and BSD    index.aff, index.dic
// The output goes to `public/lexico-<language>.bin`. Its licences are in `public/lexicos.txt`.
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { zlibSync } from "fflate";
import { ADJETIVO, FP, FS, INFINITIVO, MAGIA, MP, MS, NOMBRE, OTRA, P1P, P1S, P2P, P2S, P3P, P3S, PARTICIPIO, abrir } from "../src/lengua/lexico.ts";

const DIR = "corpus/lexicos";
const lineas = (f) => readFileSync(f, "utf8").split(/\r?\n/).filter((l) => l && !l.startsWith("#"));
const PERSONA = { "1S": P1S, "2S": P2S, "3S": P3S, "1P": P1P, "2P": P2P, "3P": P3P, "2V": P2S };
const sinTilde = (s) => s.replace(/[áéíóú]/g, (v) => "aeiou"["áéíóú".indexOf(v)]);

const formas = () => {
  const m = new Map();
  return { m, pon: (w, bits, mayus = false) => { const k = (mayus ? w : w.toLowerCase()).normalize("NFC"); if (k && /^[\p{L}'-]+$/u.test(k)) m.set(k, (m.get(k) ?? 0) | bits); } };
};

// ---------- Spanish and Portuguese: lemmas with a category, and verbs with a model ----------
const pluralEs = (w) => {
  if (/[aeoáéó]$/.test(w) || /[iu]$/.test(w)) return [w + "s"];
  if (/[íú]$/.test(w)) return [w + "s", w + "es"];
  if (/z$/.test(w)) return [w.slice(0, -1) + "ces"];
  if (/[áéíóú][ns]$/.test(w)) return [w.slice(0, -2) + sinTilde(w.slice(-2)) + "es"];
  if (/[sx]$/.test(w) && (w.match(/[aeiouáéíóú]+/g) ?? []).length > 1) return [w]; // «crisis», «tórax»
  return [w + "es"];
};
const pluralPt = (w) => {
  if (/ão$/.test(w)) return [w.slice(0, -2) + "ões"];
  if (/m$/.test(w)) return [w.slice(0, -1) + "ns"];
  const atono = /[áéíóúâêô]/.test(w.slice(0, -2));
  if (/[ae]l$/.test(w)) return [w.slice(0, -2) + (atono ? { a: "ais", e: "eis" } : { a: "ais", e: "éis" })[w.at(-2)]];
  if (/ol$/.test(w)) return [w.slice(0, -2) + (atono ? "ois" : "óis")];
  if (/ul$/.test(w)) return [w.slice(0, -1) + "is"];
  if (/il$/.test(w)) return [w.slice(0, -2) + (atono ? "eis" : "is")];
  if (/[êé]s$/.test(w)) return [w.slice(0, -2) + "eses"];
  if (/[rzn]$/.test(w)) return [w + "es", ...(w.endsWith("n") ? [w + "s"] : [])];
  if (/[sx]$/.test(w)) return (w.match(/[aeiouáéíóúâêô]+/g) ?? []).length > 1 ? [w] : [w + "es"];
  return [w + "s"];
};
function latinas(lang, archivos, plural) {
  const { m, pon } = formas();
  const datos = (l) => {
    const [cab, cola] = [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1)];
    const cat = (cola.match(/^(?:categories:\s*)?([A-Z]+)/) ?? [])[1] ?? "";
    const pl = cab.match(/\[pl\. ([^\]]+)\]/)?.[1].split(/ ou? | o /), sup = cab.match(/\[sup\. ([^\]]+)\]/)?.[1], fem = cab.match(/\[fem\. ([^\]]+)\]/)?.[1];
    const [masc, f] = cab.replace(/\s*\[.*/, "").trim().split(/\s+/);
    return { masc, fem: fem ?? f, pl, sup, cat };
  };
  const nominal = (l, tipo) => {
    const { masc, fem, pl, sup, cat } = datos(l);
    const g = cat.replace(/^A/, "").replace(/O/g, ""), m0 = !/F/.test(g) || /M/.test(g), f0 = !/M/.test(g) || /F/.test(g);
    const I = /I/.test(g), S = /S/.test(g), P = /P/.test(g);
    const unGenero = (w, ms, mp, explicito) => {
      if (I) return pon(w, ms | mp | tipo);
      if (P) return pon(w, mp | tipo);
      pon(w, ms | tipo);
      if (!S) for (const x of explicito ?? plural(w)) pon(x, mp | tipo);
    };
    if (fem) { if (m0) unGenero(masc, MS, MP, pl); if (f0) unGenero(fem, FS, FP); }
    else unGenero(masc, (m0 ? MS : 0) | (f0 ? FS : 0), (m0 ? MP : 0) | (f0 ? FP : 0), pl);
    if (sup && tipo === ADJETIVO) { const r = sup.split(/ ou? | o /)[0].replace(/o$/, ""); pon(r + "o", MS | tipo); pon(r + "a", FS | tipo); pon(r + "os", MP | tipo); pon(r + "as", FP | tipo); }
  };
  for (const l of lineas(`${DIR}/${lang}/${archivos[0]}.txt`)) nominal(l, NOMBRE);
  for (const l of lineas(`${DIR}/${lang}/${archivos[1]}.txt`)) nominal(l, ADJETIVO);
  // A model gives, for each form: what to remove, what to add, and the tag.
  const modelos = new Map(readdirSync(`${DIR}/${lang}/modelos`).map((f) => [f.normalize("NFC").replace(/\.model$/, ""), lineas(`${DIR}/${lang}/modelos/${f}`).map((l) => l.trim().split(/\s+/)).filter((x) => /^V/.test(x[3] ?? ""))]));
  let sin = 0;
  for (const l of lineas(`${DIR}/${lang}/verbs.txt`)) {
    const inf = l.slice(0, l.indexOf("=")).trim(), mod = modelos.get(l.match(/model:([^;]+)/)?.[1].trim());
    if (!mod) { sin++; continue; }
    pon(inf, INFINITIVO);
    for (const [quita, da, , tag] of mod) {
      if (!inf.endsWith(quita === "0" ? "" : quita)) continue;
      const w = (quita === "0" ? inf : inf.slice(0, -quita.length)) + (da === "0" ? "" : da), t = tag.slice(2);
      if (t[0] === "P") pon(w, PARTICIPIO | ADJETIVO | (/PF/.test(t) ? FP : /SF/.test(t) ? FS : /PM/.test(t) ? MP : MS));
      else if (t[0] === "G") pon(w, OTRA);
      else if (t[0] === "N") pon(w, INFINITIVO);
      else pon(w, PERSONA[t[2] + t[3]] ?? 0);
    }
  }
  if (sin) console.log(`${lang}: ${sin} verbs have no model`);
  for (const w of FUNCION[lang].split(" ")) pon(w, OTRA);
  return m;
}
// Function words and common adverbs. They have the bit OTRA, so the rules that need one clear reading do not speak about them.
const FUNCION = {
  es: "a ante bajo cabe con contra de desde durante en entre hacia hasta mediante para por según sin so sobre tras versus vía al del y e ni o u pero mas sino que porque pues si como cuando donde aunque mientras apenas luego conque quien quienes cual cuales cuyo cuya cuyos cuyas cuanto cuanta cuantos cuantas qué quién quiénes cuál cuáles cómo cuándo dónde cuánto adónde no sí ya aún aun muy más menos tan tanto tanta tantos tantas mucho mucha muchos muchas poco poca pocos pocas bastante bastantes demasiado demasiada demasiados demasiadas todo toda todos todas algo nada nadie alguien cada otro otra otros otras mismo misma mismos mismas tal tales uno una unos unas ambos ambas varios varias cualquier cualquiera medio media medios sendos solo sólo casi bien mal mejor peor así aquí ahí allí acá allá cerca lejos dentro fuera arriba abajo delante detrás encima debajo enfrente antes después entonces ahora hoy ayer mañana anoche siempre nunca jamás también tampoco todavía quizá quizás acaso tarde temprano pronto alto bajo claro justo recién rápido lento fuerte duro hondo limpio seguro igual incluso excepto salvo junto primero yo tú él ella ello usted nosotros nosotras vosotros vosotras ellos ellas ustedes me te se lo la le los las les nos os mí ti sí el un este esta estos estas ese esa esos esas aquel aquella aquellos aquellas esto eso aquello mi mis tu tus su sus nuestro nuestra vuestro vuestra hay dos tres cuatro cinco seis siete ocho nueve diez cien mil durante rumbo",
  pt: "a ante após até com contra de desde em entre para perante por sem sob sobre trás ao à aos às do da dos das no na nos nas num numa pelo pela pelos pelas e nem ou mas que porque pois se como quando onde embora enquanto quem qual quais cujo cuja quanto quanta não sim já ainda muito muita muitos muitas mais menos tão tanto tanta pouco pouca poucos poucas bastante bastantes demais todo toda todos todas tudo nada ninguém alguém algo cada outro outra outros outras mesmo mesma mesmos mesmas tal tais um uma uns umas ambos ambas vários várias qualquer meio meia só somente apenas quase bem mal melhor pior assim aqui aí ali cá lá perto longe dentro fora acima abaixo diante atrás embaixo antes depois então agora hoje ontem amanhã sempre nunca jamais também tampouco talvez tarde cedo logo alto baixo claro justo rápido devagar forte igual inclusive exceto salvo junto primeiro eu tu ele ela você nós vós eles elas vocês me te o lhe lhes os as vos mim ti si este esta estes estas esse essa esses essas aquele aquela aqueles aquelas isto isso aquilo meu minha teu tua seu sua nosso nossa há dois duas três quatro cinco seis sete oito nove dez cem mil",
};

// ---------- French: each line has a form, a lemma and a tag ----------
function frances() {
  const { m, pon } = formas();
  const celdas = (g, n) => ((g !== "f" ? 1 : 0) | (g !== "m" ? 2 : 0)) * ((n.includes("s") ? 1 : 0) | (n.includes("p") ? 4 : 0));
  for (const l of lineas(`${DIR}/fr/dict.txt`)) {
    const [w, , tag] = l.split("\t"), t = (tag ?? "").split(" ");
    if (t[0] === "N") pon(w, NOMBRE | celdas(t[1], t[2] ?? "s"));
    else if (t[0] === "J") pon(w, ADJETIVO | celdas(t[1], t[2] ?? "s"));
    else if (t[0] === "Z" || t[0] === "S" || t[0] === "T") continue; // proper nouns and signs
    else if (t[0] !== "V") pon(w, OTRA);
    else if (t.includes("ppa")) pon(w, PARTICIPIO | ADJETIVO | celdas(t.at(-2), t.at(-1)));
    else if (t.includes("inf")) pon(w, INFINITIVO);
    else if (t.includes("ppr")) pon(w, OTRA);
    else pon(w, PERSONA[(t.at(-2) + t.at(-1)).toUpperCase()] ?? 0);
  }
  return m;
}

// ---------- German: a Morfologik automaton (CFSA2) with entries «form_code_TAG» ----------
function aleman() {
  const b = readFileSync(`${DIR}/de/german.dict`), k = b[7], mapa = b.subarray(8, 8 + k), a = b.subarray(8 + k);
  const vint = (o) => { let x = a[o], v = x & 127; for (let s = 7; x & 128; s += 7) { x = a[++o]; v |= (x & 127) << s; } return v; };
  const salta = (o) => { const f = a[o++]; if (!(f & 31)) o++; if (!(f & 128)) while (a[o++] & 128); return o; };
  const destino = (o) => { if (!(a[o] & 128)) return vint(o + (a[o] & 31 ? 1 : 2)); while (!(a[o] & 64)) o = salta(o); return salta(o); };
  const { m, pon } = formas(), pal = Buffer.alloc(400);
  const CASO = { NOM: 0, AKK: 1, DAT: 2, GEN: 3 }, GEN = { MAS: 0, FEM: 1, NEU: 2 };
  const lee = (s) => {
    const i = s.indexOf("_"), w = s.slice(0, i), t = s.slice(s.lastIndexOf("_") + 1).split(":");
    if (t[0] === "SUB") {
      if (t.at(-1) === "ADJ") return; // «der Schöne»: the capital letter of an adjective depends on the sentence
      const c = CASO[t[1]], g = GEN[t[3]];
      if (c === undefined) return;
      if (t[2] === "PLU") pon(w, NOMBRE | (8 << (c * 4)), true); else if (g !== undefined) pon(w, NOMBRE | (1 << (c * 4 + g)), true); else pon(w, NOMBRE | (7 << (c * 4)), true);
    } else if (t[0] === "EIG") return;
    else if (t[0] === "VER") {
      if (/^[123]$/.test(t[1]) || /^[123]$/.test(t[2])) { const j = /^[123]$/.test(t[1]) ? 1 : 2; pon(w, PERSONA[t[j] + (t[j + 1] === "PLU" ? "P" : "S")], true); }
      else if (t[1] === "IMP") pon(w, t[2] === "PLU" ? P2P : P2S, true);
      else pon(w, t.includes("INF") || t.includes("EIZ") ? INFINITIVO : t.includes("PA2") ? PARTICIPIO : OTRA, true);
    } else if (t[0] === "ADJ") pon(w, ADJETIVO, true);
    else if (t[0] === "PA1" || t[0] === "PA2") pon(w, ADJETIVO | PARTICIPIO, true);
    else if (t[0] === "ZUS") separables.push(w);
    else pon(w, OTRA, true);
  };
  const separables = []; // «stand» of «standhalten» is also a verb: only the others need the reading of a particle
  const baja = (o, d) => {
    for (;;) {
      pal[d] = a[o] & 31 ? mapa[a[o] & 31] : a[o + 1];
      if (a[o] & 32) lee(pal.subarray(0, d + 1).toString("utf8"));
      const t = destino(o);
      if (t) baja(t, d + 1);
      if (a[o] & 64) return;
      o = salta(o);
    }
  };
  baja(destino(0), 0);
  for (const w of separables) if (!((m.get(w) ?? 0) & (P1S | P2S | P3S | P1P | P2P | P3P))) pon(w, OTRA, true);
  return m;
}

// ---------- English: the marks of Hunspell say if a word takes -s, -ed, -ing or 's ----------
const IRREGULARES = "be have do go say see take come give find think tell become leave feel bring begin keep hold write stand hear mean meet run pay sit speak lie lead grow lose fall send build understand draw break spend rise drive buy wear choose eat fly forget sing sleep win teach catch swim ring wake steal throw ride hide shake bite blow freeze swear tear weave bear bind bleed breed burn cling creep deal dig dream dwell fight flee fling forbid forgive grind hang know lay lean leap lend light make seek sell sew shine shoot show shrink sink slide sling sow spin spit spring stick sting stink strike strive sweep swell swing tread weep wind wring get".split(" ");
const INVARIABLES = new Set("put cut read let set hit cost hurt shut quit split spread burst cast bet rid shed wed".split(" ")); // the past is the base form
function ingles() {
  const { m, pon } = formas();
  const s3 = (w) => (/(?:s|x|z|ch|sh|o)$/.test(w) ? w + "es" : /[^aeiou]y$/.test(w) ? w.slice(0, -1) + "ies" : w + "s");
  const base = P1S | P2S | P1P | P2P | P3P;
  const verbo = (w) => { pon(w, (INVARIABLES.has(w) ? base | P3S : base) | INFINITIVO); pon(s3(w), P3S); };
  for (const l of readFileSync("node_modules/dictionary-en/index.dic", "utf8").split(/\r?\n/).slice(1)) {
    const [w, f = ""] = l.split("/");
    if (!/^[a-z]+$/.test(w)) continue; // no proper nouns
    if (f.includes("G") && f.includes("D")) verbo(w);
    if (f.includes("M") || (f.includes("S") && !f.includes("G"))) { pon(w, NOMBRE | MS | FS); if (f.includes("S")) pon(s3(w), NOMBRE | MP | FP); }
    if (f.includes("Y") || f.includes("T")) pon(w, ADJETIVO);
    if (!f || (!/[MSGDY]/.test(f))) pon(w, OTRA);
  }
  IRREGULARES.forEach(verbo);
  for (const w of "men women children people feet teeth geese mice".split(" ")) m.set(w, NOMBRE | MP | FP); // their mark of «’s» made them singular too
  pon("has", P3S); pon("does", P3S); pon("goes", P3S); pon("is", P3S); pon("was", P1S | P3S);
  return m;
}

// ---------- The graph: a minimal automaton of the words in order (Daciuk) ----------
function grafo(m) {
  const cuenta = new Map();
  for (const w of m.keys()) for (const c of w) cuenta.set(c, (cuenta.get(c) ?? 0) + 1);
  const alfabeto = [...cuenta].sort((a, b) => b[1] - a[1]).slice(0, 126).map(([c]) => c).filter((c) => c.length === 1);
  const letra = new Map(alfabeto.map((c, i) => [c, i + 1]));
  const mascaras = [...new Set(m.values())].filter(Boolean), nMasc = new Map(mascaras.map((x, i) => [x, i]));
  const palabras = [...m.keys()].filter((w) => m.get(w) && [...w].every((c) => letra.has(c))).sort((a, b) => (a < b ? -1 : 1));
  const registro = new Map(), nodos = []; // each closed node: its arcs [label, target]
  const cierra = (n) => { const k = n.map((a) => a.join(":")).join(","); let i = registro.get(k); if (i === undefined) { i = nodos.push(n) - 1; registro.set(k, i); } return i; };
  const pila = [[]]; let previa = "";
  const recoge = (hasta) => { while (pila.length > hasta + 1) { const n = pila.pop(); pila[pila.length - 1].push([letra.get(previa[pila.length - 1]), cierra(n)]); } };
  for (const w of palabras) {
    let c = 0;
    while (c < w.length && w[c] === previa[c]) c++;
    recoge(c);
    while (pila.length <= w.length) pila.push([]);
    pila[w.length].push([0, nMasc.get(m.get(w))]);
    previa = w;
  }
  recoge(0);
  const raiz = cierra(pila[0]);
  const donde = []; let arcos = 0;
  for (const n of nodos) { donde.push(arcos); arcos += n.length; }
  const out = new Uint32Array(5 + alfabeto.length + mascaras.length + arcos);
  out.set([MAGIA, alfabeto.length, mascaras.length, arcos, donde[raiz]]);
  out.set(alfabeto.map((c) => c.charCodeAt(0)), 5);
  out.set(mascaras, 5 + alfabeto.length);
  let i = 5 + alfabeto.length + mascaras.length;
  for (const n of nodos) n.forEach(([l, d], j) => { out[i++] = ((l ? donde[d] : d) << 8) | (j === n.length - 1 ? 128 : 0) | l; });
  return { palabras, arcos, bytes: zlibSync(new Uint8Array(out.buffer), { level: 9 }) };
}

const HACER = {
  es: () => latinas("es", ["noms", "adjectius"], pluralEs), pt: () => latinas("pt", ["nouns", "adjectives"], pluralPt), fr: frances, de: aleman, en: ingles,
};
const pedidos = process.argv.slice(2);
for (const lang of pedidos.length ? pedidos : Object.keys(HACER)) {
  const t = Date.now(), m = HACER[lang](), { palabras, arcos, bytes } = grafo(m), lex = abrir(bytes);
  const mal = palabras.filter((w) => lex(w) !== m.get(w)); // the graph must return what went in
  if (mal.length) throw new Error(`${lang}: ${mal.length} forms do not come back, for example «${mal[0]}»`);
  writeFileSync(`public/lexico-${lang}.bin`, bytes);
  console.log(`${lang}: ${palabras.length} forms, ${arcos} arcs, ${Math.round(bytes.length / 1024)} kB, ${((Date.now() - t) / 1000).toFixed(1)} s`);
}
