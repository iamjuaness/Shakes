// Puro: generador infinito de lugares. Un lugar contiene otros lugares (una ciudad tiene barrios, un barrio tiene
// tabernas, una taberna tiene sótano…) y cada uno se puede explorar de nuevo, sin fin. Todo sale de los ajustes:
// mundo, cultura y tono. Test: node plugins/herramientas/herramientas.test.ts
import type { Card } from "../../../src/tree.ts";
import { conGenero, culturasPara, mundoDe, oficioEs, type Ctx } from "../taller-creativo/crear.ts";
import { OFICIOS, SECRETOS_LUGAR, type Mundo } from "../taller-creativo/datos.ts";
import { nombreCompleto } from "../../../src/comun/nombres.ts";

type Rnd = () => number;
const pick = <T,>(a: readonly T[], r: Rnd) => a[Math.floor(r() * a.length)];
const lado = (s: string, en: boolean) => s.split("|")[en ? 1 : 0] ?? s;
const may = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export const TONOS = ["acogedor", "siniestro", "prospero", "decadente", "misterioso"] as const;
export type Tono = (typeof TONOS)[number];
export const TONO_TXT: Record<Tono, [string, string]> = { acogedor: ["Acogedor", "Cosy"], siniestro: ["Siniestro", "Sinister"], prospero: ["Próspero", "Prosperous"], decadente: ["Decadente", "Decaying"], misterioso: ["Misterioso", "Mysterious"] };
export const CLIMAS = ["lluvia", "niebla", "sol", "nieve", "viento", "calor", "tormenta"] as const;
export type Clima = (typeof CLIMAS)[number];
export const CLIMA_TXT: Record<Clima, [string, string]> = { lluvia: ["Lluvioso", "Rainy"], niebla: ["Con niebla", "Foggy"], sol: ["Soleado", "Sunny"], nieve: ["Nevado", "Snowy"], viento: ["Ventoso", "Windy"], calor: ["Caluroso", "Scorching"], tormenta: ["De tormentas", "Stormy"] };

// Tipo de lugar: nombre es|en, género gramatical, qué lugares contiene y si es un asentamiento (nombre propio) o un local (nombre con emblema).
interface Tipo { es: string; en: string; g: "f" | "m"; hijos: string[]; local?: boolean; escala: number }
const T = (es: string, en: string, g: "f" | "m", escala: number, hijos: string[], local = false): Tipo => ({ es, en, g, hijos, local, escala });
export const TIPOS: Record<string, Tipo> = {
  reino: T("reino", "kingdom", "m", 0, ["ciudad", "pueblo", "fortaleza", "bosque", "ruinas", "montaña"]),
  isla: T("isla", "island", "f", 0, ["pueblo", "faro", "cueva", "bosque", "puerto"]),
  valle: T("valle", "valley", "m", 0, ["pueblo", "granja", "bosque", "ruinas", "molino"]),
  ciudad: T("ciudad", "city", "f", 1, ["barrio", "mercado", "puerto", "fortaleza", "templo", "taberna", "biblioteca", "cementerio"]),
  pueblo: T("pueblo", "town", "m", 1, ["taberna", "plaza", "templo", "granja", "molino", "herreria", "casa"]),
  puerto: T("puerto", "harbour", "m", 2, ["muelle", "taberna", "almacen", "faro", "barco"]),
  barrio: T("barrio", "district", "m", 2, ["casa", "taberna", "taller", "plaza", "callejon", "mercado"]),
  mercado: T("mercado", "market", "m", 2, ["puesto", "taberna", "almacen", "plaza"]),
  fortaleza: T("fortaleza", "fortress", "f", 2, ["torre", "patio", "mazmorra", "salon", "armeria", "muralla"]),
  templo: T("templo", "temple", "m", 2, ["nave", "cripta", "claustro", "campanario"]),
  biblioteca: T("biblioteca", "library", "f", 2, ["sala", "archivo", "sotano", "torre"]),
  cementerio: T("cementerio", "cemetery", "m", 2, ["cripta", "capilla", "mausoleo"]),
  bosque: T("bosque", "forest", "m", 2, ["claro", "cueva", "cabana", "ruinas", "rio"]),
  montaña: T("montaña", "mountain range", "f", 2, ["cueva", "paso", "monasterio", "mina", "cabana"]),
  ruinas: T("ruinas", "ruins", "f", 2, ["sala", "cripta", "sotano", "torre"]),
  granja: T("granja", "farm", "f", 3, ["casa", "establo", "granero", "huerto"], true),
  molino: T("molino", "mill", "m", 3, ["sala", "sotano", "establo"], true),
  faro: T("faro", "lighthouse", "m", 3, ["sala", "sotano", "torre"], true),
  monasterio: T("monasterio", "monastery", "m", 3, ["claustro", "biblioteca", "cripta", "huerto", "sala"], true),
  taberna: T("taberna", "tavern", "f", 3, ["sala", "cocina", "sotano", "habitacion"], true),
  taller: T("taller", "workshop", "m", 3, ["sala", "almacen", "sotano"], true),
  herreria: T("herrería", "smithy", "f", 3, ["taller", "almacen"], true),
  casa: T("casa", "house", "f", 3, ["salon", "cocina", "desvan", "sotano", "habitacion", "jardin"], true),
  almacen: T("almacén", "warehouse", "m", 4, ["sotano", "oficina"], true),
  torre: T("torre", "tower", "f", 4, ["sala", "habitacion", "sotano"], true),
  mazmorra: T("mazmorra", "dungeon", "f", 4, ["celda", "sala", "pasadizo"], true),
  cripta: T("cripta", "crypt", "f", 4, ["sala", "pasadizo", "mausoleo"], true),
  cueva: T("cueva", "cave", "f", 4, ["sala", "pasadizo", "rio"], true),
  mina: T("mina", "mine", "f", 4, ["pasadizo", "sala", "rio"], true),
  // lugares pequeños: no se dividen más, salvo con un pasadizo oculto
  plaza: T("plaza", "square", "f", 4, ["puesto", "callejon"]), callejon: T("callejón", "alley", "m", 5, ["puerta"]),
  muelle: T("muelle", "pier", "m", 4, ["barco", "almacen"]), barco: T("barco", "ship", "m", 4, ["sala", "sotano"], true),
  puesto: T("puesto", "stall", "m", 5, ["sotano"]), sala: T("sala", "hall", "f", 5, ["puerta"]), salon: T("salón", "parlour", "m", 5, ["puerta"]),
  cocina: T("cocina", "kitchen", "f", 5, ["sotano"]), sotano: T("sótano", "cellar", "m", 5, ["pasadizo"]), desvan: T("desván", "attic", "m", 5, ["puerta"]),
  habitacion: T("habitación", "room", "f", 5, ["puerta"]), jardin: T("jardín", "garden", "m", 5, ["pasadizo"]), huerto: T("huerto", "orchard", "m", 5, ["cabana"]),
  patio: T("patio", "courtyard", "m", 5, ["puerta"]), armeria: T("armería", "armoury", "f", 5, ["sotano"]), muralla: T("muralla", "wall", "f", 5, ["torre"]),
  nave: T("nave", "nave", "f", 5, ["cripta"]), claustro: T("claustro", "cloister", "m", 5, ["jardin"]), campanario: T("campanario", "bell tower", "m", 5, ["sala"]),
  archivo: T("archivo", "archive", "m", 5, ["sotano"]), capilla: T("capilla", "chapel", "f", 5, ["cripta"]), mausoleo: T("mausoleo", "mausoleum", "m", 5, ["pasadizo"]),
  celda: T("celda", "cell", "f", 5, ["pasadizo"]), pasadizo: T("pasadizo", "passage", "m", 5, ["sala"]), puerta: T("puerta oculta", "hidden door", "f", 5, ["sala"]),
  claro: T("claro", "clearing", "m", 5, ["cueva"]), rio: T("río", "river", "m", 5, ["cueva"]), paso: T("paso", "mountain pass", "m", 5, ["cueva"]),
  cabana: T("cabaña", "cabin", "f", 4, ["sala", "sotano"], true), establo: T("establo", "stable", "m", 5, ["desvan"]), granero: T("granero", "barn", "m", 5, ["desvan"]), oficina: T("oficina", "office", "f", 5, ["sotano"]),
};
// Si cambia el mundo, algunos lugares sobran o faltan: el tipo inicial de cada mundo.
export const RAICES: Record<Mundo, string[]> = {
  antiguo: ["reino", "ciudad", "pueblo", "valle", "fortaleza", "monasterio"],
  s19: ["ciudad", "pueblo", "puerto", "valle", "isla", "monasterio"],
  actual: ["ciudad", "pueblo", "barrio", "isla", "valle"],
  fantasia: ["reino", "ciudad", "isla", "bosque", "montaña", "fortaleza", "ruinas"],
  futuro: ["ciudad", "puerto", "barrio", "mercado", "isla"],
};
export const raices = (c: Opc): string[] => RAICES[mundoDe(c.genero, c.epoca)];
export const tipoTxt = (id: string, en: boolean) => { const t = TIPOS[id]; return t ? (en ? t.en : t.es) : id; };

// Con el mundo cambia el aspecto: el «puerto» futurista es un espaciopuerto, la «taberna», un bar…
const MUNDO_TXT: Partial<Record<Mundo, Record<string, [string, string]>>> = {
  futuro: { puerto: ["espaciopuerto", "spaceport"], taberna: ["bar de la estación", "station bar"], reino: ["sector", "sector"], valle: ["cráter habitado", "inhabited crater"], bosque: ["jardín hidropónico", "hydroponic forest"], fortaleza: ["búnker", "bunker"], templo: ["santuario de datos", "data shrine"], molino: ["planta de energía", "power plant"], faro: ["baliza", "beacon"], granja: ["granja hidropónica", "hydroponic farm"], barco: ["nave", "starship"] },
  actual: { reino: ["región", "region"], taberna: ["bar", "bar"], fortaleza: ["castillo", "castle"], templo: ["iglesia", "church"], molino: ["fábrica", "factory"], barco: ["ferri", "ferry"] },
};
export const nombreTipo = (id: string, m: Mundo, en: boolean) => { const o = MUNDO_TXT[m]?.[id]; return o ? o[en ? 1 : 0] : tipoTxt(id, en); };

const ADJ: Record<Tono, string[]> = {
  acogedor: ["acogedor{a}|welcoming", "cálid{o}|warm", "tranquil{o}|peaceful", "luminos{o}|bright", "hospitalari{o}|hospitable"],
  siniestro: ["siniestr{o}|sinister", "opresiv{o}|oppressive", "lúgubre|gloomy", "inquietante|unsettling", "helad{o}|chilling"],
  prospero: ["prósper{o}|thriving", "bullicios{o}|bustling", "opulent{o}|opulent", "bien cuidad{o}|well kept", "animad{o}|lively"],
  decadente: ["decadente|decaying", "abandonad{o}|neglected", "desgastad{o}|worn down", "ruinos{o}|crumbling", "sucio|grimy"],
  misterioso: ["misterios{o}|mysterious", "silencios{o}|silent", "extrañ{o}|strange", "enigmátic{o}|enigmatic", "que no figura en los mapas|that appears on no map"],
};
const SENTIDOS: Record<Tono, string[]> = {
  acogedor: ["huele a pan recién hecho|it smells of fresh bread", "siempre hay alguien que saluda por el nombre|someone always greets you by name", "la luz del atardecer lo dora todo|the evening light turns everything gold", "se oye música lejana y risas|distant music and laughter drift in"],
  siniestro: ["nadie mira a los ojos|nobody meets your eyes", "huele a humedad y a algo dulce que prefieres no identificar|it smells of damp and something sweet you'd rather not name", "los perros no entran|the dogs refuse to enter", "las sombras caen en la dirección equivocada|shadows fall the wrong way"],
  prospero: ["se oye el tintineo constante de monedas|coins clink constantly", "los edificios están recién pintados|the buildings are freshly painted", "el aire huele a especias y a cuero nuevo|the air smells of spice and new leather", "hay carros y faroles por todas partes|carts and lanterns are everywhere"],
  decadente: ["el suelo cruje y hay goteras|the floors creak and the roof leaks", "queda polvo sobre lo que fue valioso|dust covers what was once valuable", "casi todas las ventanas están tapiadas|most windows are boarded up", "hay carteles viejos que nadie quitó|old notices nobody took down still hang"],
  misterioso: ["el tiempo parece correr distinto|time seems to run differently", "se oyen susurros sin dueño|unowned whispers drift by", "las puertas dan a sitios que no recuerdas|doors lead somewhere you don't remember", "hay símbolos grabados que nadie sabe leer|there are carved symbols no one can read"],
};
const CLIMA_FRASE: Record<Clima, string> = {
  lluvia: "casi siempre llueve|it almost always rains", niebla: "la niebla lo cubre al amanecer|fog covers it at dawn", sol: "el sol cae sin piedad|the sun beats down", nieve: "la nieve no se va casi nunca|snow rarely leaves",
  viento: "el viento no da tregua|the wind never rests", calor: "el calor es sofocante|the heat is stifling", tormenta: "las tormentas llegan sin avisar|storms arrive without warning",
};
const PASADO = ["fundad{o} por exiliados|founded by exiles", "reconstruid{o} tras un incendio|rebuilt after a fire", "levantad{o} sobre un lugar sagrado más antiguo|built over an older holy site", "construid{o} por una sola familia|built by a single family", "ganad{o} en una apuesta|won in a bet", "abandonad{o} una vez y vuelto a ocupar|abandoned once and resettled", "testigo de una batalla que nadie recuerda bien|witness to a battle nobody remembers well", "dividid{o} en dos por una vieja disputa|split in two by an old feud"];
const GANCHOS = ["{N} pide ayuda para encontrar a alguien que desapareció aquí|{N} asks for help finding someone who vanished here", "alguien paga bien por sacar algo de aquí sin que lo vean|someone pays well to get something out of here unseen", "{N} debe dinero a quien no conviene|{N} owes money to the wrong people", "ha llegado un forastero que pregunta por {A}|a stranger has arrived asking about {A}", "una vieja deuda vence esta noche|an old debt falls due tonight", "{N} guarda algo que otros están dispuestos a matar por tener|{N} keeps something others would kill for", "todos callan sobre lo que ocurrió en la última luna llena|everyone keeps quiet about what happened at the last full moon", "una cosecha, una cañería o un pozo se han estropeado de forma que no tiene explicación|a harvest, a pipe or a well has failed in a way nobody can explain"];
const RUMORES = ["dicen que bajo el suelo hay otro nivel que nadie ha visto|they say there is another level underground nobody has seen", "dicen que {N} no es quien dice ser|they say {N} is not who they claim to be", "dicen que aquí se esconde un tesoro, pero también una maldición|they say a treasure hides here, and a curse", "dicen que quien se queda a dormir no sueña igual|they say whoever sleeps here dreams differently afterwards", "dicen que antes aquí vivía alguien muy poderoso|they say someone very powerful once lived here", "dicen que el dueño nunca se ha dejado ver|they say the owner has never been seen", "dicen que las puertas se abren solas por la noche|they say the doors open by themselves at night"];
const EMBLEMAS = ["del cuervo cojo|Lame Crow", "de la luna rota|Broken Moon", "del gato ciego|Blind Cat", "del ancla oxidada|Rusty Anchor", "de los tres hermanos|Three Brothers", "de la última lámpara|Last Lamp", "del zorro dormido|Sleeping Fox", "de la sal|Salt", "del peregrino|Pilgrim", "de las campanas mudas|Silent Bells", "del ciervo blanco|White Stag", "del viejo roble|Old Oak", "de la rosa negra|Black Rose", "del herrero borracho|Drunken Smith", "del faro apagado|Dark Lighthouse", "del mapa sin norte|Northless Map"];

const conG = (s: string, g: "f" | "m", en: boolean) => (en ? s : conGenero(s, g));
const frase = (a: readonly string[], r: Rnd, en: boolean, g: "f" | "m") => conG(lado(pick(a, r), en), g, en);

export interface Opc extends Ctx { tono?: Tono; clima?: Clima } // sin tono ni clima: al azar
export interface Gente { nombre: string; oficio: string }
export interface Sitio { id: string; tipo: string; card: Card; hijos: string[]; gente: Gente[]; ganchos: string[]; rumor: string; tono: Tono; clima: Clima; profundidad: number }

// Un lugar de tipo `tipo`. `padre`: del que viene (hereda tono, clima y cultura). Cada llamada da otro distinto.
export function lugarProfundo(o: Opc, tipo: string, padre?: Sitio, rnd?: Rnd): Sitio {
  const r = rnd ?? o.rnd ?? Math.random, en = o.en, t = TIPOS[tipo] ?? TIPOS.casa, mundo = mundoDe(o.genero, o.epoca);
  const tono = padre?.tono ?? o.tono ?? pick(TONOS, r), clima = padre?.clima ?? o.clima ?? pick(CLIMAS, r);
  const cu = pick(culturasPara(o), r);
  const nombreTipoTxt = nombreTipo(tipo, mundo, en);
  // nombre: asentamientos y regiones con nombre propio; locales con emblema («La taberna del cuervo cojo»)
  const prop = cu.ap.length && cu.modo !== "inventado" && r() < 0.6 ? pick(cu.ap, r).replace(/^(de |of )/i, "") : nombreCompleto(cu, "x", r, en).nombre;
  const emb = lado(pick(EMBLEMAS, r), en);
  const name = en
    ? (t.local ? `The ${emb} ${may(nombreTipoTxt)}` : `${may(prop)} ${may(nombreTipoTxt)}`)
    : (t.local ? `${may(nombreTipoTxt)} ${emb}` : `${may(nombreTipoTxt)} de ${prop}`);
  const g = t.g;
  const gente: Gente[] = Array.from({ length: t.escala <= 2 ? 3 : 2 }, () => {
    const p = nombreCompleto(pick(culturasPara(o), r), "x", r, en);
    const of = lado(pick(OFICIOS[mundo], r), en);
    return { nombre: p.completo, oficio: en ? of : oficioEs(of, p.genero) };
  });
  const N = gente[0].nombre, A = o.cards.find((c) => c.type === "character")?.name ?? (en ? "the protagonist" : "la protagonista");
  const sub = (s: string) => s.replace(/\{N\}/g, N).replace(/\{A\}/g, A);
  const ganchos = [...new Set([sub(may(frase(GANCHOS, r, en, g))), ...(r() < 0.5 ? [sub(may(frase(GANCHOS, r, en, g)))] : [])])]; // chance can give the same one twice
  const rumor = sub(may(frase(RUMORES, r, en, g)));
  const secreto = sub(may(lado(pick(SECRETOS_LUGAR, r), en)));
  const el = en ? "The" : g === "f" ? "La" : "El";
  const notas = [
    en ? `${el} ${nombreTipoTxt} is ${frase(ADJ[tono], r, en, g)}, ${frase(PASADO, r, en, g)}. ${may(lado(CLIMA_FRASE[clima], en))}.` : `${el} ${nombreTipoTxt} es ${frase(ADJ[tono], r, en, g)}, ${frase(PASADO, r, en, g)}. ${may(lado(CLIMA_FRASE[clima], en))}.`,
    `${en ? "Here" : "Aquí"} ${lado(pick(SENTIDOS[tono], r), en)}.`,
    `${en ? "People" : "Gente"}: ${gente.map((x) => `${x.nombre} (${x.oficio})`).join("; ")}.`,
    `${en ? "Hook" : "Gancho"}: ${ganchos.join(" / ")}.`,
    `${en ? "Rumour" : "Rumor"}: ${rumor}.`,
    `${en ? "Secret" : "Secreto"}: ${secreto}.`,
  ].join("\n");
  const hijos = [...new Set(t.hijos.filter((h) => TIPOS[h]))].sort(() => r() - 0.5).slice(0, Math.max(2, 2 + Math.floor(r() * 3)));
  return { id: crypto.randomUUID(), tipo, card: { id: crypto.randomUUID(), type: "place", name, notes: notas }, hijos, gente, ganchos, rumor, tono, clima, profundidad: (padre?.profundidad ?? -1) + 1 };
}

// Los lugares que contiene `s`, listos para explorar (cada uno es otro `Sitio`).
export const contenido = (o: Opc, s: Sitio, rnd?: Rnd): Sitio[] => s.hijos.map((h) => lugarProfundo(o, h, s, rnd));

// Fichas de un lugar y todo lo explorado dentro de él, con sus relaciones («dentro de» / «contiene»).
export function aFichas(s: Sitio, explorado: Map<string, Sitio[]>, en: boolean, padre?: Card): Card[] {
  const card: Card = { ...s.card, links: padre ? [{ to: padre.id, label: en ? "inside" : "dentro de" }] : [] };
  const hijos = (explorado.get(s.id) ?? []).flatMap((h) => aFichas(h, explorado, en, card));
  const dentro = hijos.filter((c) => c.links?.some((l) => l.to === card.id));
  card.links = [...(card.links ?? []), ...dentro.map((c) => ({ to: c.id, label: en ? "contains" : "contiene" }))];
  return [card, ...hijos];
}
