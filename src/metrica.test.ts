// The acceptance of FMT-02: verses of the public domain with a measure that everybody knows. The poems are whole, or they start at their first verse:
// nobody took out the difficult verses. Test: node src/metrica.test.ts
import assert from "node:assert/strict";
import { HIATO, esquema, medir, resumenDe, versosDe } from "./metrica.ts";
import { htmlFinal, textoDe } from "./texto.ts";

const lineas = (s: string) => s.trim().split("\n").map((l) => l.trim());
const quevedo = lineas(`Cerrar podrá mis ojos la postrera
sombra que me llevare el blanco día,
y podrá desatar esta alma mía
hora a su afán ansioso lisonjera;

mas no, de esotra parte, en la ribera,
dejará la memoria, en donde ardía:
nadar sabe mi llama la agua fría,
y perder el respeto a ley severa.

Alma a quien todo un dios prisión ha sido,
venas que humor a tanto fuego han dado,
medulas que han gloriosamente ardido,

su cuerpo dejará, no su cuidado;
serán ceniza, mas tendrá sentido;
polvo serán, mas polvo enamorado.`);
const lope = lineas(`Un soneto me manda hacer Violante,
que en mi vida me he visto en tanto aprieto;
catorce versos dicen que es soneto;
burla burlando van los tres delante.

Yo pensé que no hallara consonante
y estoy a la mitad de otro cuarteto;
mas si me veo en el primer terceto,
no hay cosa en los cuartetos que me espante.

Por el primer terceto voy entrando,
y parece que entré con pie derecho,
pues fin con este verso le voy dando.

Ya estoy en el segundo, y aun sospecho
que voy los trece versos acabando;
contad si son catorce, y está hecho.`);
const garcilaso = lineas(`En tanto que de rosa y azucena
se muestra la color en vuestro gesto,
y que vuestro mirar ardiente, honesto,
enciende al corazón y lo refrena;

y en tanto que el cabello, que en la vena
del oro se escogió, con vuelo presto,
por el hermoso cuello blanco, enhiesto,
el viento mueve, esparce y desordena;

coged de vuestra alegre primavera
el dulce fruto, antes que el tiempo airado
cubra de nieve la hermosa cumbre.

Marchitará la rosa el viento helado,
todo lo mudará la edad ligera,
por no hacer mudanza en su costumbre.`);
const juana = lineas(`Hombres necios que acusáis
a la mujer sin razón,
sin ver que sois la ocasión
de lo mismo que culpáis:

si con ansia sin igual
solicitáis su desdén,
¿por qué queréis que obren bien
si las incitáis al mal?

Combatís su resistencia
y luego, con gravedad,
decís que fue liviandad
lo que hizo la diligencia.

Parecer quiere el denuedo
de vuestro parecer loco,
el niño que pone el coco
y luego le tiene miedo.`);
const espronceda = lineas(`Con diez cañones por banda,
viento en popa, a toda vela,
no corta el mar, sino vuela
un velero bergantín.
Bajel pirata que llaman,
por su bravura, El Temido,
en todo mar conocido
del uno al otro confín.

La luna en el mar riela,
en la lona gime el viento,
y alza en blando movimiento
olas de plata y azul;
y va el capitán pirata,
cantando alegre en la popa,
Asia a un lado, al otro Europa,
y allá a su frente Stambul.`);
const becquer = lineas(`Volverán las oscuras golondrinas
en tu balcón sus nidos a colgar,
y otra vez con el ala a sus cristales
jugando llamarán.

Pero aquellas que el vuelo refrenaban
tu hermosura y mi dicha al contemplar,
aquellas que aprendieron nuestros nombres,
esas... ¡no volverán!`);
const fierro = lineas(`Aquí me pongo a cantar
al compás de la vigüela,
que el hombre que lo desvela
una pena estrordinaria,
como la ave solitaria
con el cantar se consuela.`);
const manrique = lineas(`Recuerde el alma dormida,
avive el seso y despierte
contemplando
cómo se pasa la vida,
cómo se viene la muerte
tan callando;
cuán presto se va el placer,
cómo, después de acordado,
da dolor;
cómo, a nuestro parecer,
cualquiera tiempo pasado
fue mejor.`);
const de = (vs: string[], m: (i: number) => number): [string, number][] => vs.filter(Boolean).map((v, i) => [v, m(i)]);
const aciertos = (lang: string, l: [string, number][], minimo: number) => {
  const mal = l.filter(([v, n]) => medir(v, lang.slice(0, 2)).silabas !== n);
  console.log(`${lang}: ${l.length - mal.length} de ${l.length}${mal.map(([v, n]) => `\n  ${medir(v, lang.slice(0, 2)).silabas} (${n}) ${v}`).join("")}`);
  assert.ok(1 - mal.length / l.length >= minimo, `${lang}: menos del ${minimo * 100} %`);
};
const ES = [...de(quevedo, () => 11), ...de(lope, () => 11), ...de(garcilaso, () => 11), ...de(juana, () => 8), ...de(espronceda, () => 8), ...de(becquer, (i) => (i % 4 === 3 ? 7 : 11)), ...de(fierro, () => 8), ...de(manrique, (i) => (i % 3 === 2 ? 4 : 8))];
assert.equal(ES.length, 100);
aciertos("es", ES, 0.95);

// Verses that came after the rules: they show what a new poem gets. Góngora, Sor Juana, Quevedo, Lope and Góngora; Machado and an old romance.
aciertos("es, versos nuevos", [...de(lineas(`Mientras por competir con tu cabello
oro bruñido al sol relumbra en vano;
mientras con menosprecio en medio el llano
mira tu blanca frente el lilio bello;
mientras a cada labio, por cogello,
siguen más ojos que al clavel temprano;
y mientras triunfa con desdén lozano
del luciente cristal tu gentil cuello;
goza cuello, cabello, labio y frente,
antes que lo que fue en tu edad dorada
oro, lilio, clavel, cristal luciente,
no sólo en plata o viola troncada
se vuelva, mas tú y ello juntamente
en tierra, en humo, en polvo, en sombra, en nada.
Este que ves, engaño colorido,
que, del arte ostentando los primores,
con falsos silogismos de colores
es cauteloso engaño del sentido;
éste, en quien la lisonja ha pretendido
excusar de los años los horrores,
y venciendo del tiempo los rigores
triunfar de la vejez y del olvido,
es un vano artificio del cuidado,
es una flor al viento delicada,
es un resguardo inútil para el hado:
es una necia diligencia errada,
es un afán caduco y, bien mirado,
es cadáver, es polvo, es sombra, es nada.
Miré los muros de la patria mía,
si un tiempo fuertes, ya desmoronados,
de la carrera de la edad cansados,
por quien caduca ya su valentía.
Salíme al campo, vi que el sol bebía
los arroyos del hielo desatados,
y del monte quejosos los ganados,
que con sombras hurtó su luz al día.
Entré en mi casa; vi que, amancillada,
de anciana habitación era despojos;
mi báculo, más corvo y menos fuerte;
vencida de la edad sentí mi espada,
y no hallé cosa en que poner los ojos
que no fuese recuerdo de la muerte.
Suelta mi manso, mayoral extraño,
pues otro tienes de tu igual decoro;
deja la prenda que en el alma adoro,
perdida por tu bien y por mi daño.
Ponle su esquila de labrado estaño,
y no le engañen tus collares de oro;
toma en albricias este blanco toro,
que a las primeras hierbas cumple un año.
Si pides señas, tiene el vellocino
pardo encrespado, y los ojuelos tiene
como durmiendo en regalado sueño.
Si piensas que no soy su dueño, Alcino,
suelta, y verásle si a mi choza viene:
que aún tienen sal las manos de su dueño.
La dulce boca que a gustar convida
un humor entre perlas destilado,
y a no envidiar aquel licor sagrado
que a Júpiter ministra el garzón de Ida,
amantes, no toquéis, si queréis vida;
porque entre un labio y otro colorado
Amor está, de su veneno armado,
cual entre flor y flor sierpe escondida.
No os engañen las rosas, que a la Aurora
diréis que, aljofaradas y olorosas,
se le cayeron del purpúreo seno;
manzanas son de Tántalo, y no rosas,
que después huyen del que incitan ahora,
y sólo del Amor queda el veneno.`), () => 11), ...de(lineas(`Caminante, son tus huellas
el camino y nada más;
caminante, no hay camino,
se hace camino al andar.
Al andar se hace camino,
y al volver la vista atrás
se ve la senda que nunca
se ha de volver a pisar.
Caminante, no hay camino,
sino estelas en la mar.
Que por mayo era, por mayo,
cuando hace la calor,
cuando los trigos encañan
y están los campos en flor,
cuando canta la calandria
y responde el ruiseñor,
cuando los enamorados
van a servir al amor;`), () => 8)], 0.93);

const camoes = lineas(`Amor é fogo que arde sem se ver;
É ferida que dói e não se sente;
É um contentamento descontente;
É dor que desatina sem doer;

É um não querer mais que bem querer;
É solitário andar por entre a gente;
É nunca contentar-se de contente;
É cuidar que se ganha em se perder;

É querer estar preso por vontade;
É servir a quem vence, o vencedor;
É ter com quem nos mata lealdade.

Mas como causar pode seu favor
Nos corações humanos amizade,
Se tão contrário a si é o mesmo Amor?`);
aciertos("pt", [...de(camoes, () => 10), ...de(lineas(`As armas e os barões assinalados,
Que da ocidental praia Lusitana,
Por mares nunca de antes navegados,
Passaram ainda além da Taprobana,
Em perigos e guerras esforçados,
Mais do que prometia a força humana,
E entre gente remota edificaram
Novo Reino, que tanto sublimaram;`), () => 10)], 0.85);

const baudelaire = lineas(`Souvent, pour s'amuser, les hommes d'équipage
Prennent des albatros, vastes oiseaux des mers,
Qui suivent, indolents compagnons de voyage,
Le navire glissant sur les gouffres amers.

À peine les ont-ils déposés sur les planches,
Que ces rois de l'azur, maladroits et honteux,
Laissent piteusement leurs grandes ailes blanches
Comme des avirons traîner à côté d'eux.

Ce voyageur ailé, comme il est gauche et veule !
Lui, naguère si beau, qu'il est comique et laid !
L'un agace son bec avec un brûle-gueule,
L'autre mime, en boitant, l'infirme qui volait !

Le Poète est semblable au prince des nuées
Qui hante la tempête et se rit de l'archer ;
Exilé sur le sol au milieu des huées,
Ses ailes de géant l'empêchent de marcher.`);
const hugo = lineas(`Demain, dès l'aube, à l'heure où blanchit la campagne,
Je partirai. Vois-tu, je sais que tu m'attends.
J'irai par la forêt, j'irai par la montagne.
Je ne puis demeurer loin de toi plus longtemps.

Je marcherai les yeux fixés sur mes pensées,
Sans rien voir au dehors, sans entendre aucun bruit,
Seul, inconnu, le dos courbé, les mains croisées,
Triste, et le jour pour moi sera comme la nuit.

Je ne regarderai ni l'or du soir qui tombe,
Ni les voiles au loin descendant vers Harfleur,
Et quand j'arriverai, je mettrai sur ta tombe
Un bouquet de houx vert et de bruyère en fleur.`);
aciertos("fr", de([...baudelaire, ...hugo], () => 12), 0.95);


const m = (v: string, lang = "es") => medir(v, lang), n = (v: string, lang?: string) => m(v, lang).silabas;
// The end of the verse changes the number. The words alone do not have synalephas.
assert.deepEqual([m("el pájaro"), m("la crueldad")].map((x) => [x.silabas, x.gramaticales, x.final]), [[3, 4, "esdrujula"], [5, 4, "aguda"]]);
assert.deepEqual([n("con un manso rüido"), n("con un manso ruido")], [7, 6], "la diéresis separa dos vocales");
assert.deepEqual(["huir", "huidos", "construir", "suave", "ruido", "cuidado", "fuimos", "seguido"].map((x) => m(x).gramaticales), [2, 3, 3, 3, 2, 3, 2, 3], "las palabras que el verso separa");
assert.deepEqual([n("mas tú y ello juntamente"), n("rosa y azucena")], [8, 6], "una y entre vocales no une las dos");
assert.deepEqual([n("la hierba"), n("voy a ti"), n("Raúl oyó a Eloísa"), n("que está hecho")], [3, 4, 7, 4]);
// The user breaks a synalepha: the sign has the place of the space, and the positions do not change.
assert.deepEqual([m("la rosa encendida"), m(`la rosa${HIATO}encendida`)].map((x) => [x.silabas, x.sinalefas, x.rotas]), [[6, [7], []], [7, [], [7]]]);
assert.deepEqual(m("rosa, encendida").sinalefas, [5], "con una coma, el lugar es el espacio");
assert.deepEqual([n(""), n("—"), n("春はあけぼの", "ja"), n("Nel mezzo del cammin", "it"), n("Der Mond ist aufgegangen", "de")], [0, 0, 0, 0, 7]);
assert.ok(m("Shall I compare thee", "en").silabas === 5 && !m("Shall I compare thee", "en").rima);

const e = (vs: string[] | string, lang = "es") => { const x = esquema(typeof vs === "string" ? vs.split("/").map((v) => v.trim()) : vs, lang); return [x.rima, x.tipo, x.forma]; };
assert.deepEqual([quevedo, lope, garcilaso].map((p) => e(p)), [["ABBA ABBA CDC DCD", "consonante", "soneto"], ["ABBA ABBA CDC DCD", "consonante", "soneto"], ["ABBA ABBA CDE DCE", "consonante", "soneto"]]);
assert.deepEqual([e(juana), e(fierro), e(becquer)], [["abba cddc effe ghhg", "consonante", "redondilla"], ["-aabba", "consonante", "sextilla"], ["-A-a -A-a", "asonante", undefined]]);
assert.deepEqual(e("Que por mayo era, por mayo,/cuando hace la calor,/cuando los trigos encañan/y están los campos en flor,/cuando canta la calandria/y responde el ruiseñor,/cuando los enamorados/van a servir al amor"), ["-a-a-a-a", "asonante", "romance"], "las asonancias de los versos impares no cuentan");
assert.deepEqual(e("Si de mi baja lira/tanto pudiese el son que en un momento/aplacase la ira/del animoso viento/y la furia del mar y el movimiento"), ["aBabB", "consonante", "lira"]);
assert.deepEqual(e("un viejo estanque/se zambulle una rana/ruido del agua"), ["", "libre", "haiku"]);
assert.deepEqual(e("Yo no sé si las casas/tienen un nombre propio,/pero cada ventana/me mira cuando paso/y el perro del vecino/ladra a las bicicletas./Mañana lloverá/sobre los tejados rojos"), ["", "libre", undefined]);
assert.deepEqual([e(camoes, "pt"), e(baudelaire, "fr"), e(hugo, "fr")], [["ABBA ABBA CDC DCD", "consonante", "soneto"], ["ABAB CDCD EFEF GHGH", "consonante", "serventesio"], ["ABAB CDCD EFEF", "consonante", "serventesio"]]);
assert.deepEqual([e(""), e(["", ""]), e("una sola línea"), e("Shall I compare thee/to a summer's day", "en")], [["", "libre", undefined], ["", "libre", undefined], ["", "libre", undefined], ["", "libre", undefined]]);
// A poem with more rhymes than letters starts again in each stanza.
const vocal = "aeiou", rimas = Array.from({ length: 30 }, (_, i) => `ol${vocal[i % 5]}${"bdfglmnprst"[i % 11]}${vocal[(i >> 2) % 5]}`), largo = rimas.flatMap((r) => [`canto al sol ${r}`, `llega la sombra`, `digo que ${r}`, `luego la nombra`, ""]);
assert.match(e(largo)[0]!, /^abab( abab)+$/);
assert.equal(esquema(largo, "es").rima.replace(/ /g, "").length, 120, "una letra por verso");
// From the HTML of a chapter: a paragraph with <br> is a stanza, and paragraphs of one verse are together until an empty one.
assert.deepEqual(versosDe("<h1>Título</h1><p>uno<br>dos</p><p>tres<br>cuatro</p>"), ["uno", "dos", "", "tres", "cuatro"]);
assert.deepEqual(versosDe("<p>uno</p><p>dos</p><p></p><p>tres</p><hr><p>cuatro</p>"), ["uno", "dos", "", "tres", "", "cuatro"]);
assert.deepEqual(versosDe('<p>la <em>rosa</em><span data-hiato="1"> </span>encendida &amp; <del data-r="k">no</del>roja</p>'), [`la rosa${HIATO}encendida & roja`]);
assert.deepEqual(versosDe(""), []);
const r = resumenDe(quevedo, "es");
assert.deepEqual([r.versos, r.medida, r.forma], [14, 11, "soneto"]);
assert.equal(resumenDe(["uno"], "es").medida, undefined);
// The marks of the metre do not go out of the app, and the copy of a chapter keeps them.
const roto = '<p>la rosa<span data-hiato="1"> </span>encendida</p>';
assert.deepEqual([htmlFinal(roto), htmlFinal(roto, true), textoDe(roto).trim()], ["<p>la rosa encendida</p>", roto, "la rosa encendida"]);
{ // A poem of 1000 verses while you write
  const mil = Array.from({ length: 1000 }, (_, i) => `${quevedo[i % 14] || quevedo[0]} ${i}`);
  esquema(mil, "es");
  const t0 = performance.now(); esquema([...mil.slice(1), "un verso nuevo"], "es"); const ms = performance.now() - t0;
  assert.ok(ms < 60, `${ms.toFixed(0)} ms`);
  console.log(`1000 versos: ${ms.toFixed(1)} ms`);
}
console.log("metrica ok");
