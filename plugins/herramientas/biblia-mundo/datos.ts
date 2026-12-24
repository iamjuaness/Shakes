// Preguntas de la Biblia del mundo, por área. Se piden al pintar (L elige el idioma de la interfaz).
import { L } from "../../../src/comun/idioma.ts";
import type { Grupo } from "../../../src/comun/preguntas";

export const AREAS = (): Grupo[] => [
  { id: "geografia", titulo: L("Geografía y clima", "Geography and climate"), ayuda: L("El terreno decide dónde vive la gente, qué come y por qué pelea.", "The land decides where people live, what they eat and what they fight over."), preguntas: [
    L("¿Cómo es el lugar principal de la historia (continente, ciudad, nave, barrio)?", "What is the main setting like (continent, city, ship, neighbourhood)?"),
    L("¿Qué clima tiene y cómo cambian las estaciones?", "What is the climate and how do the seasons change?"),
    L("¿Qué fronteras naturales (montañas, ríos, mares, desiertos) separan a los pueblos?", "Which natural borders (mountains, rivers, seas, deserts) separate peoples?"),
    L("¿Qué recurso escaso (agua, tierra fértil, metal, energía) hace valioso un lugar?", "Which scarce resource (water, fertile land, metal, energy) makes a place valuable?"),
    L("¿Cuánto se tarda en viajar entre los lugares importantes y por qué medio?", "How long does it take to travel between key places, and how?"),
    L("¿Qué lugar evita la gente y qué se cuenta de él?", "Which place do people avoid, and what is said about it?"),
  ] },
  { id: "historia", titulo: L("Historia", "History"), ayuda: L("Anota aquí lo esencial; los hechos con fecha van en la Cronología del mundo.", "Note the essentials here; dated events belong in the World timeline."), preguntas: [
    L("¿Cómo empezó todo según los propios habitantes? ¿Y cómo fue en realidad?", "How did it all begin according to the inhabitants? And what really happened?"),
    L("¿Qué guerra, catástrofe o revolución marcó a la generación actual?", "Which war, disaster or revolution marked the current generation?"),
    L("¿Quién escribió la historia oficial y qué calla?", "Who wrote the official history, and what does it leave out?"),
    L("¿Qué época se recuerda con nostalgia y cuál con vergüenza?", "Which era is remembered fondly, and which with shame?"),
    L("¿Qué ruinas, monumentos o cicatrices del pasado se ven todavía?", "Which ruins, monuments or scars of the past can still be seen?"),
    L("¿Qué herida histórica sigue abierta entre dos grupos?", "Which historical wound is still open between two groups?"),
  ] },
  { id: "religion", titulo: L("Religión, mitos y creencias", "Religion, myths and beliefs"), ayuda: L("Una religión muy parecida a una real se leerá como comentario sobre ella.", "A religion that looks too much like a real one will be read as commentary on it."), preguntas: [
    L("¿Hay una fe dominante o varias? ¿Uno, muchos o ningún dios?", "Is there one dominant faith or several? One god, many, or none?"),
    L("¿Qué mito de creación se cuenta a los niños?", "Which creation myth is told to children?"),
    L("¿Qué pasa con los muertos? ¿Cómo se despide a alguien?", "What happens to the dead? How are people mourned?"),
    L("¿Quién habla en nombre de lo sagrado y qué poder tiene?", "Who speaks for the sacred, and how much power do they hold?"),
    L("¿Qué está prohibido o es tabú, y qué pasa a quien lo rompe?", "What is forbidden or taboo, and what happens to those who break it?"),
    L("¿Qué superstición comparte casi todo el mundo, crea o no?", "Which superstition does almost everyone share, believers or not?"),
    L("¿Hay herejes, sectas o creyentes perseguidos?", "Are there heretics, cults or persecuted believers?"),
  ] },
  { id: "gobierno", titulo: L("Gobierno y poder", "Government and power"), preguntas: [
    L("¿Quién gobierna oficialmente y cómo llegó al poder?", "Who officially rules, and how did they get there?"),
    L("¿Quién manda de verdad por debajo (familias, gremios, ejército, corporaciones)?", "Who really pulls the strings underneath (families, guilds, army, corporations)?"),
    L("¿Cómo se hacen y se aplican las leyes? ¿Qué castigos hay?", "How are laws made and enforced? What are the punishments?"),
    L("¿Qué piensa la gente común de sus gobernantes?", "What do ordinary people think of their rulers?"),
    L("¿Quién aspira a quitarles el poder y con qué medios?", "Who wants to take power from them, and how?"),
    L("¿Qué relación hay con los reinos o estados vecinos (alianzas, tratados, rencores)?", "How do they relate to neighbouring realms or states (alliances, treaties, grudges)?"),
  ] },
  { id: "economia", titulo: L("Economía y comercio", "Economy and trade"), preguntas: [
    L("¿De qué vive la mayoría de la gente?", "How do most people make a living?"),
    L("¿Qué se usa como dinero y quién lo emite?", "What is used as money, and who issues it?"),
    L("¿Qué se importa y qué se exporta? ¿Qué rutas comerciales importan?", "What is imported and exported? Which trade routes matter?"),
    L("¿Cuánto cuesta lo cotidiano (pan, una noche de posada, un caballo, un billete)?", "What do everyday things cost (bread, a night at an inn, a horse, a ticket)?"),
    L("¿Quién es rico, quién es pobre y se puede pasar de uno a otro?", "Who is rich, who is poor, and can you move between them?"),
    L("¿Qué mercado negro existe y qué se vende en él?", "What black market exists, and what is sold there?"),
  ] },
  { id: "sociedad", titulo: L("Sociedad y costumbres", "Society and customs"), preguntas: [
    L("¿En qué clases, castas o grupos se divide la sociedad?", "Into which classes, castes or groups is society divided?"),
    L("¿Cómo es una familia típica y quién decide en ella?", "What is a typical family like, and who makes the decisions?"),
    L("¿Qué se come en un día normal y en una fiesta?", "What do people eat on a normal day, and at a feast?"),
    L("¿Cómo se viste la gente y qué dice la ropa de quien la lleva?", "How do people dress, and what do clothes say about the wearer?"),
    L("¿Cómo se saluda, se corteja, se insulta y se pide perdón?", "How do people greet, court, insult and apologise?"),
    L("¿Qué fiestas, ritos de paso o celebraciones marcan el año y la vida?", "Which festivals, rites of passage or celebrations mark the year and a life?"),
    L("¿Qué se considera de mala educación aquí y sería normal en otro sitio?", "What is rude here that would be normal elsewhere?"),
  ] },
  { id: "cultura", titulo: L("Lengua, arte y saber", "Language, art and knowledge"), ayuda: L("Para inventar una lengua completa usa la herramienta Creador de idiomas.", "To build a full language, use the Language creator tool."), preguntas: [
    L("¿Qué lenguas se hablan y cuál da prestigio?", "Which languages are spoken, and which one carries prestige?"),
    L("¿Quién sabe leer y escribir?", "Who can read and write?"),
    L("¿Qué arte, música o relatos son populares?", "Which art, music or stories are popular?"),
    L("¿Dónde se guarda el saber (bibliotecas, maestros, redes) y quién lo controla?", "Where is knowledge kept (libraries, masters, networks), and who controls it?"),
    L("¿Qué expresiones, refranes o palabrotas son propias de este mundo?", "Which sayings, proverbs or swear words belong to this world?"),
  ] },
  { id: "tecnologia", titulo: L("Tecnología y ciencia", "Technology and science"), preguntas: [
    L("¿Qué nivel técnico tiene el mundo y en qué se adelanta o se atrasa?", "What is the level of technology, and where is it ahead or behind?"),
    L("¿Cómo se comunican las personas a distancia?", "How do people communicate over distance?"),
    L("¿Cómo se curan las enfermedades y heridas?", "How are illnesses and wounds treated?"),
    L("¿Qué armas existen y quién puede tenerlas?", "Which weapons exist, and who may own them?"),
    L("¿Qué invento cambiaría todo si se difundiera?", "Which invention would change everything if it spread?"),
  ] },
  { id: "seres", titulo: L("Especies, flora y fauna", "Species, flora and fauna"), preguntas: [
    L("¿Qué especies inteligentes conviven y cómo se ven entre sí?", "Which intelligent species live together, and how do they see each other?"),
    L("¿Qué animales se crían, se cazan o se temen?", "Which animals are bred, hunted or feared?"),
    L("¿Qué plantas son útiles, sagradas o venenosas?", "Which plants are useful, sacred or poisonous?"),
    L("¿Qué criatura es una leyenda y quién asegura haberla visto?", "Which creature is a legend, and who claims to have seen it?"),
    L("¿Cómo afecta el entorno vivo a la forma de viajar o de luchar?", "How does wildlife shape the way people travel or fight?"),
  ] },
  { id: "sobrenatural", titulo: L("Magia y lo sobrenatural", "Magic and the supernatural"), ayuda: L("Para reglas detalladas, coste y límites, usa la herramienta Sistemas de magia.", "For detailed rules, costs and limits, use the Magic systems tool."), preguntas: [
    L("¿Existe la magia (o algo que lo parezca)? ¿Quién lo sabe?", "Does magic (or something like it) exist? Who knows about it?"),
    L("¿Qué cuesta usarla y qué no puede hacer nunca?", "What does it cost to use, and what can it never do?"),
    L("¿Cómo trata la sociedad a quienes la usan?", "How does society treat those who use it?"),
    L("¿Qué ocurrió la última vez que alguien rompió sus reglas?", "What happened the last time someone broke its rules?"),
  ] },
  { id: "conflictos", titulo: L("Conflictos y tensiones", "Conflicts and tensions"), ayuda: L("Un mundo vivo está a punto de cambiar: aquí nace la trama.", "A living world is about to change: this is where plot is born."), preguntas: [
    L("¿Qué grupos chocan ahora mismo y por qué?", "Which groups are clashing right now, and why?"),
    L("¿Qué injusticia aceptan todos como normal?", "Which injustice does everyone accept as normal?"),
    L("¿Qué secreto, si saliera a la luz, haría caer al poder?", "Which secret, if revealed, would bring down those in power?"),
    L("¿Qué está a punto de cambiar en el mundo cuando empieza la historia?", "What is about to change in the world when the story begins?"),
    L("¿Cómo afecta todo esto a tu protagonista en su día a día?", "How does all this affect your protagonist's daily life?"),
  ] },
];

export const nPreguntas = () => AREAS().reduce((n, a) => n + a.preguntas.length, 0);
