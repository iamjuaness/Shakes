// Puro: sinónimos con la misma forma que la palabra original (tiempo y persona del verbo, género y número).
// Diccionario por lema: verbos en infinitivo (regulares: se conjugan solos), adjetivos en masculino singular, sustantivos en singular.
// shortcut: lematizador por sufijos solo para formas regulares y unas cuantas irregulares de la narración (3.ª persona);
// ampliar DATOS o IRREGULARES cuando falte una palabra.
import { EXTRA } from "./diccionario-extra.ts";
export const fold = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

type Cat = "v" | "a" | "n" | "d"; // verbo, adjetivo, sustantivo, adverbio/otros (invariable)
const D: [Cat, string, string][] = [
  // verbos
  ["v", "decir", "afirmar,comentar,responder,señalar,añadir,musitar,replicar"],
  ["v", "mirar", "observar,contemplar,examinar,otear,escudriñar,fijar la vista en"],
  ["v", "ver", "divisar,distinguir,advertir,percibir,avistar"],
  ["v", "caminar", "avanzar,andar,recorrer,deambular,marchar"],
  ["v", "empezar", "comenzar,iniciar,emprender"], ["v", "comenzar", "empezar,iniciar,emprender"],
  ["v", "terminar", "acabar,concluir,finalizar,culminar"], ["v", "acabar", "terminar,concluir,finalizar"],
  ["v", "sonreír", "esbozar una sonrisa,reír,sonrojarse"],
  ["v", "entrar", "acceder,penetrar,adentrarse,irrumpir"],
  ["v", "salir", "abandonar,partir,marcharse,largarse"],
  ["v", "pensar", "reflexionar,meditar,suponer,considerar,imaginar"],
  ["v", "creer", "suponer,figurarse,imaginar,opinar"],
  ["v", "preguntar", "inquirir,indagar,interrogar,consultar"],
  ["v", "gritar", "exclamar,vociferar,bramar,chillar,clamar"],
  ["v", "tomar", "agarrar,coger,asir,sujetar,empuñar"], ["v", "coger", "agarrar,tomar,asir,sujetar"],
  ["v", "abrir", "descorrer,destapar,entreabrir,desatrancar"], ["v", "cerrar", "entornar,atrancar,clausurar,sellar"],
  ["v", "sentir", "notar,percibir,experimentar,advertir"], ["v", "notar", "percibir,advertir,sentir,apreciar"],
  ["v", "llevar", "transportar,cargar,trasladar,acarrear"], ["v", "traer", "acercar,aportar,transportar"],
  ["v", "dejar", "soltar,depositar,abandonar,colocar"], ["v", "poner", "colocar,situar,depositar,disponer"],
  ["v", "hacer", "realizar,ejecutar,crear,elaborar,llevar a cabo"],
  ["v", "buscar", "rastrear,indagar,explorar,husmear"], ["v", "encontrar", "hallar,descubrir,localizar,dar con"],
  ["v", "correr", "apresurarse,precipitarse,galopar,trotar"], ["v", "saltar", "brincar,lanzarse,botar"],
  ["v", "levantar", "alzar,elevar,erguir,aupar"], ["v", "sentar", "acomodar,instalar,aposentar"],
  ["v", "esperar", "aguardar,permanecer,demorarse,contener el aliento"],
  ["v", "llamar", "convocar,reclamar,nombrar,invocar"], ["v", "contestar", "responder,replicar,objetar"], ["v", "responder", "contestar,replicar,objetar,retrucar"],
  ["v", "volver", "regresar,retornar,tornar"], ["v", "regresar", "volver,retornar"],
  ["v", "seguir", "continuar,proseguir,perseguir,acompañar"], ["v", "continuar", "seguir,proseguir,persistir"],
  ["v", "parecer", "semejar,asemejarse,aparentar"], ["v", "mostrar", "enseñar,exhibir,revelar,exponer"], ["v", "enseñar", "mostrar,exhibir,revelar"],
  ["v", "ayudar", "auxiliar,asistir,socorrer,echar una mano"], ["v", "querer", "desear,anhelar,ansiar,apetecer"], ["v", "desear", "querer,anhelar,ansiar"],
  ["v", "necesitar", "requerir,precisar,hacerle falta"], ["v", "intentar", "tratar de,procurar,pretender,probar"],
  ["v", "recordar", "evocar,rememorar,acordarse de"], ["v", "olvidar", "descuidar,omitir,dejar de lado"],
  ["v", "caer", "desplomarse,derrumbarse,precipitarse"], ["v", "mover", "desplazar,agitar,trasladar,menear"],
  ["v", "tirar", "arrojar,lanzar,echar,despedir"], ["v", "lanzar", "arrojar,tirar,disparar,proyectar"],
  ["v", "golpear", "pegar,azotar,aporrear,percutir"], ["v", "escuchar", "oír,atender,prestar atención a"], ["v", "oír", "escuchar,percibir,captar"],
  ["v", "hablar", "conversar,platicar,departir,charlar"], ["v", "contar", "relatar,narrar,referir,explicar"],
  ["v", "reír", "carcajearse,soltar una carcajada,sonreír"], ["v", "llorar", "sollozar,lagrimear,gimotear,derramar lágrimas"],
  ["v", "dormir", "descansar,reposar,adormilarse,dormitar"], ["v", "despertar", "espabilar,desvelar,incorporarse"],
  ["v", "subir", "ascender,trepar,escalar,remontar"], ["v", "bajar", "descender,apearse,desandar"],
  ["v", "tocar", "rozar,palpar,acariciar,sobar"], ["v", "agarrar", "sujetar,asir,aferrar,empuñar"], ["v", "sujetar", "agarrar,aferrar,retener,asir"],
  ["v", "girar", "volverse,voltear,dar media vuelta"], ["v", "apartar", "alejar,retirar,separar,desviar"],
  ["v", "acercar", "aproximar,arrimar,juntar"], ["v", "alejar", "apartar,distanciar,retirar"],
  ["v", "ocurrir", "suceder,acontecer,pasar,producirse"], ["v", "suceder", "ocurrir,acontecer,producirse"],
  ["v", "aparecer", "surgir,asomar,emerger,presentarse"], ["v", "desaparecer", "esfumarse,evaporarse,desvanecerse"],
  ["v", "descubrir", "hallar,desvelar,detectar,destapar"], ["v", "explicar", "aclarar,exponer,detallar,justificar"],
  ["v", "suspirar", "resoplar,exhalar,soltar el aire"], ["v", "temblar", "estremecerse,tiritar,vibrar,convulsionar"],
  ["v", "morir", "fallecer,perecer,expirar,sucumbir"], ["v", "matar", "asesinar,eliminar,abatir,ejecutar"],
  ["v", "vivir", "habitar,residir,existir,morar"], ["v", "pasar", "transcurrir,discurrir,ocurrir"],
  ["v", "conseguir", "lograr,alcanzar,obtener,consumar"], ["v", "lograr", "conseguir,alcanzar,obtener"],
  ["v", "detener", "parar,frenar,interrumpir,contener"], ["v", "parar", "detener,frenar,interrumpir,cesar"],
  ["v", "estudiar", "examinar,analizar,investigar"], ["v", "trabajar", "laborar,afanarse,esforzarse"],
  ["v", "jugar", "juguetear,entretenerse,divertirse"], ["v", "cantar", "entonar,tararear,canturrear"],
  ["v", "mantener", "conservar,sostener,preservar"], ["v", "perder", "extraviar,desperdiciar,malgastar"],
  ["v", "ganar", "vencer,triunfar,imponerse"], ["v", "gustar", "agradar,encantar,complacer"],
  // adjetivos
  ["a", "grande", "enorme,amplio,inmenso,vasto,descomunal"], ["a", "pequeño", "diminuto,menudo,reducido,minúsculo"],
  ["a", "bonito", "hermoso,bello,precioso,vistoso"], ["a", "hermoso", "bello,precioso,espléndido,primoroso"], ["a", "bello", "hermoso,precioso,espléndido"],
  ["a", "bueno", "agradable,excelente,noble,estupendo"], ["a", "malo", "terrible,pésimo,cruel,nefasto"],
  ["a", "rápido", "veloz,ágil,presuroso,ligero"], ["a", "lento", "pausado,tardo,parsimonioso,cansino"],
  ["a", "extraño", "raro,insólito,peculiar,singular,desconcertante"], ["a", "raro", "extraño,insólito,peculiar,curioso"],
  ["a", "feliz", "dichoso,contento,radiante,jubiloso"], ["a", "triste", "afligido,apenado,abatido,melancólico,compungido"],
  ["a", "viejo", "anciano,antiguo,gastado,vetusto,avejentado"], ["a", "nuevo", "reciente,flamante,inédito,novedoso"],
  ["a", "fuerte", "robusto,potente,firme,vigoroso,recio"], ["a", "oscuro", "sombrío,tenebroso,negro,lóbrego,umbrío"],
  ["a", "frío", "gélido,helado,glacial,fresco"], ["a", "caliente", "cálido,ardiente,tórrido,tibio"],
  ["a", "importante", "esencial,relevante,fundamental,decisivo"], ["a", "difícil", "complicado,arduo,peliagudo,espinoso"], ["a", "fácil", "sencillo,simple,llano,accesible"],
  ["a", "largo", "extenso,dilatado,interminable,prolongado"], ["a", "corto", "breve,escueto,fugaz,sucinto"],
  ["a", "alto", "elevado,esbelto,encumbrado,erguido"], ["a", "bajo", "reducido,achaparrado,rastrero"],
  ["a", "cansado", "agotado,exhausto,fatigado,extenuado,rendido"], ["a", "asustado", "aterrado,espantado,sobresaltado,atemorizado"],
  ["a", "enfadado", "furioso,irritado,airado,molesto,encolerizado"], ["a", "sorprendido", "atónito,pasmado,desconcertado,perplejo,estupefacto"],
  ["a", "silencioso", "callado,sigiloso,mudo,sosegado"], ["a", "lleno", "repleto,colmado,abarrotado,rebosante"], ["a", "vacío", "desierto,hueco,despoblado,yermo"],
  ["a", "pesado", "denso,abrumador,gravoso,macizo"], ["a", "ligero", "liviano,leve,tenue,ingrávido"],
  ["a", "brillante", "resplandeciente,luminoso,radiante,fulgurante"], ["a", "claro", "nítido,diáfano,luminoso,evidente"],
  ["a", "duro", "firme,rígido,recio,severo"], ["a", "suave", "tierno,delicado,mullido,sedoso"],
  ["a", "terrible", "espantoso,atroz,horrendo,pavoroso"], ["a", "increíble", "asombroso,extraordinario,inverosímil,pasmoso"],
  ["a", "loco", "demente,desquiciado,trastornado,perturbado"], ["a", "solo", "solitario,aislado,desamparado"],
  ["a", "mismo", "idéntico,igual,semejante"], ["a", "joven", "mozo,juvenil,lozano,imberbe"],
  ["a", "pobre", "humilde,menesteroso,necesitado,modesto"], ["a", "rico", "adinerado,acaudalado,opulento,pudiente"],
  ["a", "seguro", "firme,cierto,confiado,fiable"], ["a", "listo", "ingenioso,astuto,despierto,avispado"],
  ["a", "tonto", "necio,torpe,bobo,simple"], ["a", "gordo", "corpulento,obeso,rollizo,orondo"], ["a", "delgado", "esbelto,flaco,enjuto,fino"],
  ["a", "mojado", "empapado,húmedo,calado,chorreante"], ["a", "sucio", "mugriento,manchado,sórdido,roñoso"], ["a", "limpio", "inmaculado,impoluto,pulcro,aseado"],
  // sustantivos
  ["n", "cosa", "objeto,asunto,elemento,algo concreto"], ["n", "casa", "hogar,vivienda,morada,residencia"],
  ["n", "miedo", "pavor,temor,espanto,terror"], ["n", "puerta", "portón,umbral,entrada,portal"], ["n", "luz", "claridad,resplandor,destello,fulgor"],
  ["n", "noche", "oscuridad,anochecer,madrugada,penumbra"], ["n", "ojo", "mirada,pupila,vista"], ["n", "mano", "palma,puño,garra"],
  ["n", "cara", "rostro,semblante,faz,facciones"], ["n", "rostro", "cara,semblante,faz"], ["n", "gente", "personas,multitud,público,vecinos"],
  ["n", "camino", "senda,sendero,ruta,vereda,trayecto"], ["n", "calle", "vía,avenida,callejón,travesía"], ["n", "ciudad", "urbe,población,metrópoli"],
  ["n", "hombre", "tipo,individuo,varón,sujeto"], ["n", "mujer", "dama,fémina,señora,muchacha"], ["n", "niño", "crío,chiquillo,pequeño,chaval"],
  ["n", "silencio", "quietud,calma,mutismo,sosiego"], ["n", "ruido", "estruendo,estrépito,bullicio,fragor"], ["n", "sonido", "ruido,eco,rumor,murmullo"],
  ["n", "voz", "tono,timbre,acento,murmullo"], ["n", "sombra", "penumbra,silueta,oscuridad,contorno"],
  ["n", "idea", "ocurrencia,noción,pensamiento,concepto"], ["n", "problema", "dificultad,contratiempo,obstáculo,complicación"],
  ["n", "momento", "instante,rato,segundo,lapso"], ["n", "rato", "momento,instante,lapso,tiempo"], ["n", "lugar", "sitio,paraje,rincón,enclave"], ["n", "sitio", "lugar,paraje,rincón"],
  ["n", "mundo", "orbe,universo,tierra,realidad"], ["n", "vida", "existencia,andanza,día a día"], ["n", "muerte", "fallecimiento,fin,deceso,óbito"],
  ["n", "sueño", "ensueño,quimera,fantasía,anhelo"], ["n", "dolor", "pena,tormento,sufrimiento,aflicción"], ["n", "alegría", "gozo,júbilo,dicha,regocijo"],
  ["n", "pregunta", "interrogante,cuestión,duda"], ["n", "respuesta", "contestación,réplica,solución"], ["n", "trabajo", "labor,tarea,faena,empleo"],
  ["n", "amigo", "compañero,camarada,colega,allegado"], ["n", "enemigo", "adversario,rival,contrincante,oponente"],
  ["n", "viento", "brisa,ráfaga,corriente,aire"], ["n", "agua", "líquido,caudal,corriente"], ["n", "fuego", "llama,lumbre,hoguera,incendio"],
  ["n", "pared", "muro,tabique,muralla"], ["n", "ventana", "cristal,ventanal,tragaluz"], ["n", "habitación", "estancia,cuarto,aposento,sala"], ["n", "cuarto", "habitación,estancia,aposento"],
  ["n", "coche", "automóvil,vehículo,carro"], ["n", "barco", "nave,embarcación,navío,buque"], ["n", "montaña", "monte,cumbre,sierra,cordillera"],
  ["n", "bosque", "selva,espesura,arboleda,floresta"], ["n", "camisa", "blusa,prenda"], ["n", "mirada", "vistazo,ojeada,vista,atisbo"],
  ["n", "sonrisa", "mueca,gesto amable,rictus"], ["n", "paso", "zancada,pisada,andar"],
  // adverbios y otros
  ["d", "rápidamente", "deprisa,a toda prisa,con rapidez,velozmente"], ["d", "lentamente", "despacio,con lentitud,poco a poco,a paso lento"],
  ["d", "silenciosamente", "en silencio,sin hacer ruido,con sigilo"], ["d", "suavemente", "con suavidad,con delicadeza,despacio"],
  ["d", "fácilmente", "con facilidad,sin esfuerzo,sin dificultad"], ["d", "finalmente", "al fin,por fin,al final,por último"],
  ["d", "claramente", "con claridad,sin duda,de forma nítida"], ["d", "inmediatamente", "al instante,de inmediato,en el acto,sin demora"],
  ["d", "felizmente", "con alegría,con gozo,contento"], ["d", "tristemente", "con tristeza,con pesar,apenado"],
  ["d", "cuidadosamente", "con cuidado,con esmero,con tiento,con cautela"], ["d", "fuertemente", "con fuerza,con ímpetu,con vigor"],
  ["d", "lentamente", "despacio,con lentitud,poco a poco"], ["d", "repentinamente", "de pronto,de repente,súbitamente,de golpe"], ["d", "súbitamente", "de pronto,de repente,de golpe"],
  ["d", "probablemente", "quizá,tal vez,seguramente,acaso"], ["d", "evidentemente", "sin duda,es obvio que,claramente"], ["d", "ciertamente", "en efecto,sin duda,desde luego"],
  ["d", "totalmente", "por completo,del todo,enteramente"], ["d", "completamente", "por completo,del todo,enteramente"], ["d", "absolutamente", "por completo,del todo"],
  ["d", "ligeramente", "un tanto,levemente,apenas"], ["d", "nerviosamente", "con nerviosismo,con inquietud"], ["d", "rápido", "deprisa,a toda prisa,con rapidez"],
  ["d", "muy", "sumamente,harto,tan"], ["d", "mucho", "bastante,en abundancia,sobremanera"],
];
D.push(...EXTRA); // las entradas posteriores pisan a las anteriores
const DATOS = new Map<string, { cat: Cat; sin: string[] }>();
for (const [cat, lema, sin] of D) DATOS.set(cat + ":" + fold(lema), { cat, sin: sin.split(",") });

// Formas irregulares frecuentes (3.ª persona) -> [lema, tiempo].
type Base = "inf" | "p3s" | "p3p" | "i3s" | "i3p" | "r3s" | "r3p" | "ger" | "part";
export type T = Base | "f3s" | "f3p" | "c3s" | "c3p"; // futuro y condicional: infinitivo + terminación
const IRREGULARES: Record<string, [string, T]> = {
  dijo: ["decir", "p3s"], dijeron: ["decir", "p3p"], dice: ["decir", "r3s"], dicen: ["decir", "r3p"], decía: ["decir", "i3s"], decían: ["decir", "i3p"], diciendo: ["decir", "ger"],
  vio: ["ver", "p3s"], vieron: ["ver", "p3p"], ve: ["ver", "r3s"], ven: ["ver", "r3p"], veía: ["ver", "i3s"], veían: ["ver", "i3p"],
  puso: ["poner", "p3s"], pusieron: ["poner", "p3p"], pone: ["poner", "r3s"], ponen: ["poner", "r3p"], ponía: ["poner", "i3s"],
  hizo: ["hacer", "p3s"], hicieron: ["hacer", "p3p"], hace: ["hacer", "r3s"], hacen: ["hacer", "r3p"], hacía: ["hacer", "i3s"], hacían: ["hacer", "i3p"],
  quiso: ["querer", "p3s"], quisieron: ["querer", "p3p"], quiere: ["querer", "r3s"], quieren: ["querer", "r3p"], quería: ["querer", "i3s"], querían: ["querer", "i3p"],
  pidió: ["pedir", "p3s"], sintió: ["sentir", "p3s"], sintieron: ["sentir", "p3p"], siente: ["sentir", "r3s"], sentía: ["sentir", "i3s"],
  siguió: ["seguir", "p3s"], siguieron: ["seguir", "p3p"], sigue: ["seguir", "r3s"], seguía: ["seguir", "i3s"],
  volvió: ["volver", "p3s"], volvieron: ["volver", "p3p"], vuelve: ["volver", "r3s"], volvía: ["volver", "i3s"],
  abrió: ["abrir", "p3s"], abrieron: ["abrir", "p3p"], abre: ["abrir", "r3s"], abría: ["abrir", "i3s"],
  murió: ["morir", "p3s"], murieron: ["morir", "p3p"], cayó: ["caer", "p3s"], cayeron: ["caer", "p3p"], oyó: ["oír", "p3s"], oyeron: ["oír", "p3p"],
  rió: ["reír", "p3s"], rieron: ["reír", "p3p"], sonrió: ["sonreír", "p3s"], sonrieron: ["sonreír", "p3p"], sonríe: ["sonreír", "r3s"], sonreía: ["sonreír", "i3s"],
  trajo: ["traer", "p3s"], trajeron: ["traer", "p3p"], trae: ["traer", "r3s"], condujo: ["conducir", "p3s"],
  salió: ["salir", "p3s"], salieron: ["salir", "p3p"], sale: ["salir", "r3s"], salen: ["salir", "r3p"], salía: ["salir", "i3s"],
  durmió: ["dormir", "p3s"], duerme: ["dormir", "r3s"], dormía: ["dormir", "i3s"],
  encontró: ["encontrar", "p3s"], contó: ["contar", "p3s"], cuenta: ["contar", "r3s"], mostró: ["mostrar", "p3s"], muestra: ["mostrar", "r3s"],
  pensó: ["pensar", "p3s"], piensa: ["pensar", "r3s"], empezó: ["empezar", "p3s"], empieza: ["empezar", "r3s"], comenzó: ["comenzar", "p3s"],
  cerró: ["cerrar", "p3s"], cierra: ["cerrar", "r3s"], despertó: ["despertar", "p3s"], despierta: ["despertar", "r3s"],
  sentó: ["sentar", "p3s"], levantó: ["levantar", "p3s"], movió: ["mover", "p3s"], mueve: ["mover", "r3s"], recordó: ["recordar", "p3s"], recuerda: ["recordar", "r3s"],
  tuvo: ["tener", "p3s"], pudo: ["poder", "p3s"], supo: ["saber", "p3s"], vino: ["venir", "p3s"], fue: ["ir", "p3s"], dio: ["dar", "p3s"],
};
const IRR_REG = Object.fromEntries(Object.entries(IRREGULARES).map(([k, v]) => [fold(k), v])) as Record<string, [string, T]>;

// Terminaciones regulares: tiempo -> [ar, er, ir].
const TERM: Record<Base, [string, string, string]> = {
  inf: ["ar", "er", "ir"], p3s: ["ó", "ió", "ió"], p3p: ["aron", "ieron", "ieron"], i3s: ["aba", "ía", "ía"], i3p: ["aban", "ían", "ían"],
  r3s: ["a", "e", "e"], r3p: ["an", "en", "en"], ger: ["ando", "iendo", "iendo"], part: ["ado", "ido", "ido"],
};
const CLASES = ["ar", "er", "ir"] as const;

const VERBOS = new Map(D.filter((d) => d[0] === "v").map((d) => [fold(d[1]), d[1]] as [string, string]));

// Forma verbal -> [lema, tiempo] (regular, con el lema comprobado en el diccionario; o irregular conocida).
// Las terminaciones se comparan CON tilde (miró ≠ miro: «paso» es un sustantivo).
function analizarVerbo(w: string): [string, T] | null {
  const lw = w.toLowerCase();
  const irr = IRR_REG[fold(lw)];
  if (irr && VERBOS.has(fold(irr[0]))) return [VERBOS.get(fold(irr[0]))!, irr[1]];
  for (const t of Object.keys(TERM) as Base[]) {
    for (let c = 0; c < 3; c++) {
      const e = TERM[t][c];
      if (!lw.endsWith(e) || lw.length <= e.length + 1) continue;
      const lema = VERBOS.get(fold(lw.slice(0, -e.length)) + CLASES[c]);
      if (lema) return [lema, t];
    }
  }
  return null;
}

// Conjuga un verbo del diccionario (regular, o frase con complemento: «fijar la vista en», «esbozar una sonrisa»).
export function conjugar(frase: string, t: T): string | null {
  const [v, ...resto] = frase.split(" ");
  const refl = v.endsWith("se");
  const base = refl ? v.slice(0, -2) : v;
  const c = CLASES.findIndex((x) => base.endsWith(x) || base.endsWith(x.replace("i", "í")));
  if (c < 0) return null;
  const stem = base.slice(0, -2);
  const fut = { f3s: "á", f3p: "án", c3s: "ía", c3p: "ían" }[t as "f3s"];
  const forma = fut ? base + fut : stem + TERM[t as Base][c];
  return [refl ? "se" : "", forma, ...resto].filter(Boolean).join(" ");
}
// Verbos destino que NO se pueden conjugar con terminaciones regulares (cambio de raíz, irregulares, tilde).
const CAMBIA = /^(?:advertir|soltar|probar|acordar|sostener|obtener|contener|retener|mantener|detener|disponer|exponer|imponer|poner|situar|erguir|aupar|proseguir|perseguir|seguir|conseguir|requerir|referir|despedir|atender|ascender|descender|desandar|andar|dar|volver|volverse|oír|reír|sonreír|concluir|producir|producirse|extraviar|desviar|ansiar|esforzar|entretener|divertir|ver|decir|hacer|traer|salir|morir|caer|querer|dormir|sentir|mover|contar|encontrar|mostrar|pensar|empezar|comenzar|cerrar|despertar|sentar|recordar|poder|tener|ir|venir|saber|jugar|volar|pedir|elegir|repetir|preferir|sugerir|mentir|convertir|defender|encender|entender|perder|continuar|enviar)$/;
const regular = (frase: string) => { const v = frase.split(" ")[0]; return !CAMBIA.test(v) && !CAMBIA.test(v.length > 6 ? v.replace(/se$/, "") : v); };

const plural = (w: string) => (/[aeiouáéíóú]$/i.test(w) ? w + "s" : /z$/i.test(w) ? w.slice(0, -1) + "ces" : w + "es");
const conCaso = (orig: string, s: string) => (orig[0] && orig[0] === orig[0].toUpperCase() && orig[0] !== orig[0].toLowerCase() ? s[0].toUpperCase() + s.slice(1) : s);

// Lema de adjetivos/sustantivos: quita plural y busca la forma masculina/singular en el diccionario.
function analizarNombre(w: string): { cat: Cat; sin: string[]; pl: boolean; fem: boolean } | null {
  const f = fold(w);
  const sing: [string, boolean][] = [[f, false], [f.replace(/s$/, ""), true], [f.replace(/es$/, ""), true], [f.replace(/ces$/, "z"), true]];
  for (const [s, pl] of sing) {
    for (const [k, fem] of [[s, false], [s.replace(/a$/, "o"), true]] as [string, boolean][]) {
      for (const cat of ["a", "n", "d"] as Cat[]) {
        const e = DATOS.get(cat + ":" + k);
        if (e) return { cat, sin: e.sin, pl, fem: fem && cat === "a" };
      }
    }
  }
  return null;
}

const concuerda = (s: string, pl: boolean, fem: boolean) => {
  if (s.includes(" ")) return s;
  let r = s;
  if (fem && /o$/i.test(r)) r = r.slice(0, -1) + "a";
  return pl ? plural(r) : r;
};

// Sinónimos que el usuario añade desde el menú (palabra exacta -> lista). Se guardan en este navegador.
const KEY = "shakes.sinonimos";
const leer = (): Record<string, string[]> => { try { return JSON.parse(localStorage.getItem(KEY) ?? "{}"); } catch { return {}; } };
let propios = leer();
export const propiosDe = (w: string): string[] => propios[fold(w)] ?? [];
export function aprender(w: string, lista: string[]) {
  const l = [...new Set(lista.map((x) => x.trim()).filter(Boolean))];
  propios = { ...propios };
  if (l.length) propios[fold(w)] = l; else delete propios[fold(w)];
  try { localStorage.setItem(KEY, JSON.stringify(propios)); } catch {}
}

// Sinónimos para `w` con su misma forma. Orden: los del usuario, los que pide la frase (colocaciones), la lista
// propia y, si está cargado, el tesauro grande ordenado por el sentido que encaja con el contexto. Con `ctx` (el texto
// de antes y de después) además se quitan los que romperían la frase: género y número del artículo, pronombre
// delante del verbo, preposición repetida. Vacío si la palabra no está en ningún diccionario.
export interface Contexto { antes?: string; despues?: string }
export function sinonimos(w: string, ctx: Contexto = {}): string[] {
  // Participio en femenino o plural (prestada, hallados): los del masculino con la misma terminación.
  const part = w.match(/^(.{3,}[ai]d)(a|os|as)$/i);
  if (part && !propiosDe(w).length) {
    const base = sinonimos(part[1] + "o", ctx);
    if (base.length) return base.filter((x) => !x.includes(" ") && /[ai]do$/i.test(x)).map((x) => x.slice(0, -1) + part[2]);
  }
  const mios = propiosDe(w).map((s) => conCaso(w, s));
  const verbo = !DATOS_NOMBRE(w) && (analizarVerbo(w) ?? analizarVerboTes(w));
  const coloc = colocaciones(w, ctx), propios = coloc.length ? coloc : sinonimosDic(w);
  const ajusta = (l: string[]) => l.map((s) => (verbo ? s : adjetivo(s, ctx, w))).filter((s) => encaja(s, verbo ? "v" : "n", ctx, w));
  const lista = ajusta(propios);
  const tes = coloc.length ? [] : ajusta(sinonimosTes(w, ctx, propios, lista.length >= 2)); // con colocación, solo lo que pide la frase
  return [...new Set([...mios, ...lista, ...tes])].filter((s) => fold(s) !== fold(w)).slice(0, mios.length + 10);
}

// ---- Tesauro grande (public/tesauro-es.txt: OpenThesaurus es, LGPL 2.1), cargado aparte con usarTesauro ----
// shortcut: los verbos del tesauro solo se conjugan en tiempos sin cambios de raíz (pretérito/gerundio en -ar/-er,
// imperfecto, futuro, condicional); en presente salen solo los de la lista propia. Ampliar con una tabla de irregulares.
let TES = new Map<string, { lema: string; sentidos: string[][] }>();
let VERBOS_TES = new Map<string, string>();
let FREQ = new Map<string, number>(); // en cuántas entradas sale cada palabra: aproxima lo común que es
export const tesauroCargado = () => TES.size > 0;
export function usarTesauro(txt: string) {
  TES = new Map(); VERBOS_TES = new Map(); FREQ = new Map();
  for (const l of txt.split("\n")) {
    const i = l.indexOf("|");
    if (i < 1 || l[0] === "#") continue;
    const lema = l.slice(0, i), sentidos = l.slice(i + 1).split(";").map((x) => x.split(","));
    TES.set(fold(lema), { lema, sentidos });
    for (const x of sentidos.flat()) FREQ.set(fold(x), (FREQ.get(fold(x)) ?? 0) + 1);
    // Verbo: infinitivo y la mayoría de sus sinónimos también (descarta «mar», «lugar»…).
    const inf = (x: string) => /(?:ar|er|ir|ír)(?:se)?$/.test(x.split(" ")[0]);
    if (inf(lema) && !lema.includes(" ") && sentidos[0].filter(inf).length * 2 >= sentidos[0].length) VERBOS_TES.set(fold(lema), lema);
  }
}
const exacta = (w: string) => { const e = TES.get(fold(w)); return e && e.lema === w.toLowerCase() && !VERBOS_TES.has(fold(w)) ? e : undefined; };
const DATOS_NOMBRE = (w: string) => { const f = fold(w); return ["a", "n", "d"].some((c) => DATOS.has(c + ":" + f)) || !!exacta(w); };
function analizarVerboTes(w: string): [string, T] | null {
  const lw = w.toLowerCase(), irr = IRR_REG[fold(lw)];
  if (irr && VERBOS_TES.has(fold(irr[0]))) return [VERBOS_TES.get(fold(irr[0]))!, irr[1]];
  for (const t of Object.keys(TERM) as Base[]) for (let c = 0; c < 3; c++) {
    const e = TERM[t][c];
    if (!lw.endsWith(e) || lw.length <= e.length + 1) continue;
    const lema = VERBOS_TES.get(fold(lw.slice(0, -e.length)) + CLASES[c]);
    if (lema) return [lema, t];
  }
  return null;
}
// ¿Se conjuga bien con terminaciones regulares en este tiempo? (sin saber si cambia de raíz).
const IRR = /^(?:ir|ver|ser|dar|estar|haber|prever)$|(?:tener|poner|hacer|facer|traer|ducir|andar|caber|saber|querer|poder|decir|venir|salir|valer)$/;
function segura(frase: string, t: T): boolean {
  let v = frase.split(" ")[0];
  if (v.length > 4) v = v.replace(/se$/, "");
  if (t === "inf") return true;
  if (!regular(frase) || IRR.test(v)) return false;
  const clase = v.slice(-2), vocal = /[aeiouáéíóú]$/.test(v.slice(0, -2));
  if (t === "i3s" || t === "i3p" || t[0] === "f" || t[0] === "c") return true;
  if (t === "p3s" || t === "p3p" || t === "ger") return (clase === "ar" || clase === "er") && !vocal;
  if (t === "part") return !vocal && !/(?:abrir|cubrir|scribir|romper|morir|volver|solver|freír|primir)$/.test(v);
  return false; // presente: piensa, vuelve, pide… no se puede adivinar
}
const conjugaTes = (frase: string, t: T) => (segura(frase, t) ? conjugar(frase, t) : null);

const VACIAS = new Set(fold("el la los las un una unos unas lo al del de a en con por para su sus mi mis tu tus este esta estos estas ese esa esos esas aquel aquella y o que se le les me te nos").split(" "));
const contenido = (s: string) => (s.match(/[\p{L}']+/gu) ?? []).map(fold).filter((x) => !VACIAS.has(x) && x.length > 2);
const raiz = (x: string) => (x.length > 4 ? x.replace(/e?s$/, "") : x);

// Sentidos del tesauro ordenados por cómo encajan: palabras de alrededor que salen en el sentido (o en las entradas de
// sus sinónimos) y coincidencias con la lista propia, que recoge el sentido habitual en narrativa.
function sinonimosTes(w: string, ctx: Contexto, propios: string[], exigente: boolean): string[] {
  if (!TES.size) return [];
  let lema = "", forma: ((s: string) => string | null) = (s) => s;
  const f = fold(w), e = exacta(w);
  if (e) lema = e.lema;
  else {
    const n = !TES.has(f) && [[f.replace(/es$/, ""), true], [f.replace(/s$/, ""), true], [f.replace(/ces$/, "z"), true], [f, false]]
      .flatMap(([k, pl]) => [[k, pl, false], [(k as string).replace(/a$/, "o"), pl, true]] as [string, boolean, boolean][])
      .find(([k]) => k !== f && TES.has(k) && !VERBOS_TES.has(k));
    if (n) { lema = TES.get(n[0])!.lema; forma = (s) => concuerda(s, n[1], n[2]); }
    else {
      const v = VERBOS_TES.has(f) ? [VERBOS_TES.get(f)!, "inf" as T] as const : analizarVerboTes(w) ?? analizarVerbo(w);
      if (!v || !TES.has(fold(v[0]))) return [];
      lema = v[0]; forma = (s) => conjugaTes(s, v[1]);
    }
  }
  const alrededor = new Set([...contenido(ctx.antes?.slice(-120) ?? ""), ...contenido(ctx.despues?.slice(0, 120) ?? "")].map(raiz));
  const mias = new Set(propios.map((x) => fold(x.split(" ")[0])));
  const puntos = (sentido: string[]) => sentido.reduce((n, x) => {
    const fx = fold(x);
    const suyos = TES.get(fx)?.sentidos.flat().map((y) => raiz(fold(y))) ?? [];
    return n + (alrededor.has(raiz(fx)) ? 3 : 0) + suyos.filter((y) => alrededor.has(y)).length + (mias.has(fx) ? 2 : 0);
  }, 0);
  const sentidos = TES.get(fold(lema))!.sentidos.map((sen, i) => ({ sen, p: puntos(sen) - i * 0.01 }))
    .filter((x) => !exigente || x.p >= 2).sort((a, b) => b.p - a.p);
  // Dentro de cada sentido, primero los recíprocos (su entrada lleva a la palabra) y los más comunes.
  const reciproco = (x: string) => (TES.get(fold(x))?.sentidos.some((s) => s.some((y) => fold(y) === fold(lema))) ? 1 : 0);
  const orden = (sen: string[]) => [...sen].sort((a, b) => reciproco(b) - reciproco(a) || (FREQ.get(fold(b)) ?? 0) - (FREQ.get(fold(a)) ?? 0));
  // Si el sinónimo tiene entrada propia y no lleva de vuelta a la palabra, suele ser de otro campo (puerta → ventana).
  return sentidos.flatMap((x) => orden(x.sen)).filter((x) => !TES.has(fold(x)) || reciproco(x)).map(forma).filter((x): x is string => !!x).map((x) => conCaso(w, x));
}

// ---- Sentido según la frase: el complemento que sigue al verbo elige el sinónimo (abrir los ojos ≠ abrir la carta) ----
const COLOC: Record<string, [RegExp, string][]> = {
  abrir: [[/^(?:ojos?|parpados?)$/, "entreabrir,despegar"], [/^(?:puertas?|ventanas?|portone?s?|verjas?|portezuelas?|cajone?s?)$/, "entreabrir,empujar,desatrancar,abrir de par en par"],
    [/^(?:cortinas?|visillos?)$/, "descorrer,apartar"], [/^(?:cartas?|sobres?|paquetes?|regalos?)$/, "rasgar,desplegar,desenvolver"],
    [/^(?:cajas?|botellas?|frascos?|latas?|tarros?)$/, "destapar,descorchar"], [/^(?:libros?|cuadernos?|periodicos?)$/, "hojear,desplegar"], [/^(?:boca|labios)$/, "separar,entreabrir"]],
  cerrar: [[/^(?:ojos?|parpados?)$/, "entornar,apretar"], [/^(?:puertas?|ventanas?|portone?s?|verjas?)$/, "entornar,atrancar,trancar,empujar"],
    [/^(?:boca|labios)$/, "apretar,sellar"], [/^(?:punos?|manos?|dedos)$/, "apretar,crispar"], [/^(?:libros?|cuadernos?)$/, "plegar"]],
  mirar: [[/^(?:reloj|hora|telefono|movil)$/, "consultar,revisar"], [/^(?:cielo|horizonte|mar|paisaje|estrellas|luna|ciudad|calle|valle|rio)$/, "contemplar,otear,escrutar"],
    [/^(?:papel|papeles|mapas?|cartas?|documentos?|pantalla|fotos?|fotografias?|notas?)$/, "examinar,estudiar,revisar,escrutar"]],
  tomar: [[/^(?:cafe|te|agua|vino|cerveza|sopa|tragos?|copas?|sorbos?|leche|zumo)$/, "beber,sorber,apurar"], [/^(?:manos?|brazos?|dedos)$/, "agarrar,sujetar,estrechar"],
    [/^(?:decision|decisiones|medidas)$/, "adoptar"], [/^(?:aire|aliento)$/, "aspirar"], [/^(?:asiento)$/, "ocupar"], [/^(?:taxi|autobus|tren|metro)$/, "coger"]],
  coger: [[/^(?:manos?|brazos?|dedos)$/, "agarrar,sujetar,estrechar"], [/^(?:taxi|autobus|tren|metro)$/, "tomar"], [/^(?:aire|aliento)$/, "aspirar"]],
  dar: [[/^(?:pasos?|zancadas?)$/, "avanzar"], [/^(?:golpes?|punetazos?|patadas?|bofetadas?|bofetones?|tortazos?)$/, "asestar,propinar,descargar"],
    [/^(?:gritos?|alaridos?|chillidos?)$/, "soltar,lanzar,proferir"], [/^(?:ordene?s?)$/, "impartir"], [/^(?:noticias?)$/, "comunicar"]],
  hacer: [[/^(?:ruido|ruidos)$/, "armar,producir"], [/^(?:preguntas?)$/, "formular,plantear"], [/^(?:dano|danos)$/, "causar,provocar"], [/^(?:gestos?|senas?|senal)$/, "esbozar"], [/^(?:fuego)$/, "encender"]],
  echar: [[/^(?:mirada|vistazo|ojeada)$/, "lanzar,dirigir"], [/^(?:culpa)$/, "cargar,atribuir"], [/^(?:agua|sal|lena|azucar)$/, "verter,añadir"]],
  llevar: [[/^(?:abrigos?|vestidos?|camisas?|sombreros?|trajes?|faldas?|pantalone?s?|zapatos|gafas|chaquetas?|uniformes?|botas|guantes|collar|pendientes)$/, "vestir,lucir,portar"]],
  sacar: [[/^(?:armas?|pistolas?|revolver|cuchillos?|navajas?|espadas?|punal)$/, "desenfundar,desenvainar,empuñar"], [/^(?:dinero|billetes?|cartera|llaves?|monedas?)$/, "extraer"]],
  pasar: [[/^(?:manos?|dedos|palmas?)$/, "deslizar"], [/^(?:tiempo|dias|horas|anos|meses|semanas|minutos|segundos)$/, "transcurrir"]],
  tocar: [[/^(?:piano|guitarra|violin|instrumentos?|cancion|canciones|musica|melodia)$/, "interpretar,tañer"], [/^(?:hombros?|brazos?|manos?|mejillas?|cara|pelo|cabello|frente|rostro)$/, "rozar,acariciar"]],
  romper: [[/^(?:silencio)$/, "quebrar,interrumpir"], [/^(?:promesas?|pactos?|acuerdos?|palabra)$/, "incumplir,quebrantar,violar"], [/^(?:vasos?|cristale?s?|platos?|tazas?|jarrone?s?|espejos?)$/, "quebrar,destrozar"]],
  levantar: [[/^(?:vista|mirada|ojos|cabeza)$/, "alzar,elevar"], [/^(?:voz)$/, "alzar,elevar"], [/^(?:manos?|brazos?)$/, "alzar"]],
  bajar: [[/^(?:vista|mirada|ojos|cabeza)$/, "agachar,inclinar"], [/^(?:voz)$/, "atenuar,moderar"], [/^(?:escaleras?|cuesta)$/, "descender"]],
  subir: [[/^(?:escaleras?|cuesta|colina|montana|ladera)$/, "ascender,trepar,escalar"], [/^(?:voz|volumen)$/, "elevar,alzar"]],
  sentir: [[/^(?:frio|calor|dolor|miedo|hambre|sed|nauseas|escalofrios?)$/, "notar,padecer,experimentar"]],
  perder: [[/^(?:tiempo)$/, "desperdiciar,malgastar"], [/^(?:llaves?|cartera|anillo|papeles)$/, "extraviar"]],
};
// Cambian de raíz o de grafía (aprieta, vistió, atenúa): solo en los tiempos que `segura` admite.
const COLOC_IRR = /^(?:apretar|desplegar|plegar|proferir|atribuir|verter|vestir|tañer|quebrar|atenuar)$/;
function colocaciones(w: string, ctx: Contexto): string[] {
  const v = analizarVerbo(w) ?? analizarVerboTes(w);
  const reglas = v && COLOC[fold(v[0])];
  if (!reglas || !ctx.despues || /^\s*[^\s\p{L}]/u.test(ctx.despues)) return [];
  const sigue = contenido(ctx.despues.slice(0, 60)).slice(0, 2);
  return reglas.filter(([re]) => sigue.some((x) => re.test(x))).flatMap(([, l]) => l.split(","))
    .map((s) => (v[1] === "inf" ? s : conjugaTes(s, v[1]) ?? (regular(s) && v[1] !== "part" && !COLOC_IRR.test(s.split(" ")[0]) ? conjugar(s, v[1]) : null)))
    .filter((x): x is string => !!x).map((x) => conCaso(w, x));
}

// ---- Concordancia y régimen ----
const DET: Record<string, [g: "m" | "f", pl: boolean]> = Object.fromEntries([
  ...("el un este ese aquel algun ningun otro nuestro vuestro dicho cierto".split(" ").map((x) => [x, ["m", false]])),
  ...("la una esta esa aquella alguna ninguna otra nuestra vuestra dicha cierta".split(" ").map((x) => [x, ["f", false]])),
  ...("los unos estos esos aquellos algunos otros nuestros vuestros ciertos".split(" ").map((x) => [x, ["m", true]])),
  ...("las unas estas esas aquellas algunas otras nuestras vuestras ciertas".split(" ").map((x) => [x, ["f", true]])),
]);
const CLITICOS = new Set("me te se lo la le los las les nos os".split(" "));
const PREP = new Set("a al de del en con por para hacia hasta sobre desde entre".split(" "));
// Género de un sustantivo por su terminación (con las excepciones más comunes); "" si no se puede saber.
const MASC_A = new Set(fold("día mapa problema tema sistema drama clima idioma planeta programa poema esquema dilema enigma fantasma síntoma panorama cometa sofá").split(" "));
const FEM = new Set(fold("faz tez mente fuente gente serpiente corriente simiente señal catedral sal mano foto moto radio flor labor imagen sangre carne noche tarde calle muerte gente mente fuente nube llave piel sal miel red pared voz luz cruz paz nariz vez cárcel ley sed fe").split(" "));
function genero(s: string): "m" | "f" | "" {
  const f = fold(s.split(" ")[0]).replace(/(?<=[^aeiou]e)s$|(?<=[aeiou])s$/, "");
  if (FEM.has(f)) return "f";
  if (MASC_A.has(f)) return "m";
  if (/(?:a|cion|sion|dad|tad|tud|umbre|ez|eza|sis|itis)$/.test(f)) return "f";
  if (/(?:o|or|aje|an|on|ambre|ma|nte|al|ire)$/.test(f)) return "m";
  return "";
}
function adjetivo(s: string, ctx: Contexto, w: string): string {
  if (s.includes(" ") || /[oa]s?$/i.test(w)) return s; // las formas en -o/-a ya concuerdan por sí mismas
  const m = (ctx.antes ?? "").match(/([\p{L}]+)\s+([\p{L}]+)\s*$/u);
  const d = m && DET[fold(m[1])];
  return d && d[0] === "f" && genero(m[2]) !== "m" ? s.replace(/o(s?)$/i, "a$1") : s;
}
function encaja(s: string, cat: "v" | "n", ctx: Contexto, w: string): boolean {
  const antes = (ctx.antes ?? "").match(/([\p{L}']+)\s*$/u)?.[1]?.toLowerCase(); // pegado a la palabra, sin puntuación entre medias
  const despues = (ctx.despues ?? "").match(/^\s*([\p{L}']+)/u)?.[1]?.toLowerCase();
  if (cat === "v") {
    if (antes && CLITICOS.has(antes) && s.includes(" ")) return false; // «lo miró» → no «lo fijó la vista en»
    const prep = s.match(/ (a|de|en|con|por|para|hacia)$/)?.[1];
    if (prep && (!despues || PREP.has(despues) || ((prep === "a" || prep === "de") && despues === "el"))) return false; // «fijó la vista en a», «a el»
    return true;
  }
  const d = antes && DET[fold(antes)];
  if (!d || s.includes(" ")) return true;
  const g = genero(s);
  if (g && g !== d[0] && !(d[0] === "m" && !d[1] && /^h?[aá]/i.test(w) && genero(w) === "f")) return false; // «el agua»
  return d[1] ? /s$/i.test(s) : !/s$/i.test(s) || /(?:is|us)$/i.test(s);
}
function sinonimosDic(w: string): string[] {
  const v = analizarVerbo(w);
  if (v) {
    const e = DATOS.get("v:" + fold(v[0]));
    const out = (e?.sin ?? []).map((s) => (v[1] === "inf" ? s : regular(s) ? conjugar(s, v[1]) : null)).filter((x): x is string => !!x);
    return out.map((s) => conCaso(w, s));
  }
  const n = analizarNombre(w);
  if (n) return n.sin.map((s) => conCaso(w, n.cat === "d" ? s : concuerda(s, n.pl, n.fem)));
  return [];
}

// Adverbio en -mente: sinónimos del diccionario o la perífrasis «de manera + adjetivo» (siempre correcta).
export function sinonimosAdverbio(w: string): string[] {
  const e = DATOS.get("d:" + fold(w));
  const base = w.replace(/mente$/i, "");
  const out = [...(e?.sin ?? []), `de manera ${base.toLowerCase()}`, `de forma ${base.toLowerCase()}`];
  return [...new Set(out)].slice(0, 5).map((s) => conCaso(w, s));
}

// «muy + adjetivo» -> adjetivo más fuerte (muy grande -> enorme).
const FUERTE: Record<string, string> = {
  grande: "enorme", pequeño: "diminuto", bonito: "precioso", bueno: "excelente", malo: "pésimo", rápido: "veloz", lento: "pausado", feliz: "eufórico",
  triste: "desolado", cansado: "exhausto", asustado: "aterrado", enfadado: "furioso", hermoso: "espléndido", frío: "gélido", caliente: "ardiente",
  oscuro: "negro", viejo: "anciano", importante: "esencial", difícil: "arduo", fácil: "sencillo", largo: "interminable", corto: "breve", sorprendido: "atónito",
  silencioso: "sigiloso", lleno: "repleto", sucio: "mugriento", mojado: "empapado", delgado: "esbelto", gordo: "obeso", pobre: "menesteroso", rico: "opulento",
  terrible: "espantoso", brillante: "resplandeciente", ligero: "liviano", pesado: "abrumador", fuerte: "vigoroso", extraño: "insólito", raro: "insólito",
};
export function fuerte(adj: string): string | null {
  const f = fold(adj);
  const pl = f.endsWith("s") && !FUERTE[f] && FUERTE[f.slice(0, -1)] !== undefined;
  const sing = pl ? f.slice(0, -1) : f;
  const fem = !FUERTE[sing] && /a$/.test(sing) && FUERTE[sing.replace(/a$/, "o")] !== undefined;
  const key = fem ? sing.replace(/a$/, "o") : sing;
  const k = Object.keys(FUERTE).find((x) => fold(x) === key);
  return k ? concuerda(FUERTE[k], pl, fem) : null;
}

export { conCaso };
