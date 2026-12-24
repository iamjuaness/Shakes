// Ajustes de maquetación de un libro. Se guardan en el proyecto: project.ext.maqueta[id de la obra].
// «propia:Nombre»: fuente que cargó el usuario (se guarda en la app, no en el proyecto).
export type NombreFuente = "eb-garamond" | "crimson-text" | "libre-baskerville" | "courier" | `propia:${string}`;
export const FUENTES: [NombreFuente, string][] = [["eb-garamond", "EB Garamond"], ["crimson-text", "Crimson Text"], ["libre-baskerville", "Libre Baskerville"], ["courier", "Courier"]];

// ---------- Masters and sections (MAQ-03) ----------
export interface Margenes { sup: number; inf: number; int: number; ext: number }
// The text at the left, in the centre and at the right. {folio}, {obra}, {parte}, {capitulo} and {autor} are fields.
export type Banda = [string, string, string];
export interface Adornos { cabeza: Banda; pie: Banda }
export interface Maestra { id: string; nombre: string; izq: Adornos; der: Adornos; margenes?: Margenes; columnas?: 1 | 2 } // izq, der: the page of the left and the one of the right
// From the node `desde` to the next section. `folio`: how the page number is written. `reinicia`: the count starts at 1 again. `abre`: the side of its first page.
export interface Seccion { desde: string; maestra: string; folio?: "arabigo" | "romano" | "sin"; reinicia?: boolean; abre?: "impar" | "par" | "siguiente" }

export interface Ajustes {
  preajuste: string;
  ancho: number; alto: number; // página, en mm
  sup: number; inf: number; int: number; ext: number; // márgenes en mm (int = junto al lomo)
  fuente: NombreFuente;
  cuerpo: number; interlinea: number; // pt
  sangria: number; // emes
  justificar: boolean; guiones: boolean;
  capitulo: "impar" | "nueva" | "seguido";
  hundido: number; // líneas en blanco antes del título de capítulo
  numerar: boolean; titulos: boolean; capitular: boolean; versalitas: boolean;
  separador: string; // entre escenas
  cabecera: "autor-titulo" | "titulo-capitulo" | "manuscrito" | "ninguna";
  folio: "abajo" | "arriba" | "ninguno";
  notas: "pie" | "capitulo" | "final"; // final: at the end of the book (MAQ-01)
  folioPre: "sin" | "romano"; // the page numbers before the text
  maestras: Maestra[]; secciones: Seccion[];
  rotulos: Record<string, string>; // the labels that the user changed (MAQ-04)
  elzevirianas: boolean; // old-style figures, if the font has them (MAQ-06)
  reserva: NombreFuente | ""; // the font for a character that the font of the book does not have. "": the one of the app
  analitico: boolean; glosario: boolean; // MAQ-10
  escenas: boolean; // the scenes with a title are in the index of the EPUB (MAQ-09). A title of a scene can be a private note: thus the user decides
  glosa?: [string, string][]; // the terms with their definition. `conGlosario` puts them: the project does not keep them here
  uso: "pantalla" | "imprenta"; marcas: boolean; icc: string; // the PDF (MAQ-07, MAQ-08). icc: the name of a profile that the user loaded
  imagen: boolean; anteportada: boolean; portada: boolean; creditos: boolean; indice: boolean;
  par: boolean; // terminar en número par de páginas
  subtitulo: string; editorial: string; isbn: string;
  textoCreditos: string; dedicatoria: string; epigrafe: string; agradecimientos: string; sobreAutor: string;
  // cubierta completa (contraportada, lomo y portada)
  cubPapel: "blanco" | "crema"; cubSangrado: number; cubFondo: string; cubTexto: string; cubContra: string; cubImagen: string; cubTitulo: boolean; cubCodigo: boolean;
  cubLomo: number; // the spine that the printer gave, in mm. 0: the app calculates it
}

const BASE: Ajustes = {
  preajuste: "novela", ancho: 139.7, alto: 215.9, sup: 19, inf: 19, int: 19, ext: 15,
  fuente: "eb-garamond", cuerpo: 11.5, interlinea: 14.5, sangria: 1.4, justificar: true, guiones: true,
  capitulo: "impar", hundido: 6, numerar: true, titulos: true, capitular: true, versalitas: false, separador: "* * *",
  cabecera: "autor-titulo", folio: "abajo", notas: "pie", folioPre: "sin", maestras: [], secciones: [], rotulos: {},
  elzevirianas: false, reserva: "", analitico: true, glosario: false, escenas: false, uso: "pantalla", marcas: false, icc: "",
  imagen: false, anteportada: true, portada: true, creditos: true, indice: true, par: true,
  subtitulo: "", editorial: "", isbn: "", textoCreditos: "", dedicatoria: "", epigrafe: "", agradecimientos: "", sobreAutor: "",
  cubPapel: "crema", cubSangrado: 3.2, cubFondo: "#1f2a44", cubTexto: "#ffffff", cubContra: "", cubImagen: "", cubTitulo: true, cubCodigo: true, cubLomo: 0,
};

const MANUSCRITO: Partial<Ajustes> = {
  sup: 25.4, inf: 25.4, int: 25.4, ext: 25.4, fuente: "courier", cuerpo: 12, interlinea: 24, sangria: 3,
  justificar: false, guiones: false, capitulo: "nueva", hundido: 6, numerar: false, titulos: true, capitular: false, versalitas: false,
  separador: "#", cabecera: "manuscrito", folio: "ninguno", imagen: false, anteportada: false, portada: true, creditos: false, indice: false, par: false,
};

// Cada preajuste cambia el diseño; los textos del libro (dedicatoria, créditos…) se conservan.
export const PREAJUSTES: { id: string; es: string; en: string; v: Partial<Ajustes> }[] = [
  { id: "novela", es: "Novela 5,5 × 8,5\"", en: "Novel 5.5 × 8.5\"", v: {} },
  { id: "comercial", es: "Novela 6 × 9\"", en: "Novel 6 × 9\"", v: { ancho: 152.4, alto: 228.6, sup: 21, inf: 21, int: 22, ext: 17, cuerpo: 12, interlinea: 15.5 } },
  { id: "pequeno", es: "Novela 5 × 8\"", en: "Novel 5 × 8\"", v: { ancho: 127, alto: 203.2, sup: 17, inf: 17, int: 18, ext: 13, cuerpo: 11, interlinea: 14 } },
  { id: "bolsillo", es: "Bolsillo 11 × 18 cm", en: "Pocket 11 × 18 cm", v: { ancho: 110, alto: 180, sup: 14, inf: 15, int: 16, ext: 10, cuerpo: 10, interlinea: 12.5, hundido: 5 } },
  { id: "a5", es: "A5", en: "A5", v: { ancho: 148, alto: 210, sup: 20, inf: 20, int: 22, ext: 17 } },
  { id: "manuscrito-a4", es: "Manuscrito editorial (A4)", en: "Submission manuscript (A4)", v: { ...MANUSCRITO, ancho: 210, alto: 297 } },
  { id: "manuscrito-carta", es: "Manuscrito editorial (Carta)", en: "Submission manuscript (Letter)", v: { ...MANUSCRITO, ancho: 215.9, alto: 279.4 } },
];

const TEXTOS = ["subtitulo", "editorial", "isbn", "textoCreditos", "dedicatoria", "epigrafe", "agradecimientos", "sobreAutor", "cubPapel", "cubSangrado", "cubFondo", "cubTexto", "cubContra", "cubImagen", "cubTitulo", "cubCodigo", "cubLomo",
  "folioPre", "maestras", "secciones", "rotulos", "reserva", "analitico", "glosario", "escenas", "uso", "marcas", "icc"] as const;
export function preajuste(actual: Ajustes, id: string): Ajustes {
  const textos = Object.fromEntries(TEXTOS.map((k) => [k, actual[k]]));
  return { ...BASE, ...PREAJUSTES.find((p) => p.id === id)?.v, ...textos, preajuste: id };
}
// Lo guardado puede venir incompleto (versión anterior): se completa con los valores por defecto.
export const ajustesDe = (guardado?: Partial<Ajustes>): Ajustes => {
  const a = { ...BASE, ...guardado }, lista = <T>(x: T[]) => (Array.isArray(x) ? x : []);
  return { ...a, maestras: lista(a.maestras).filter((m) => m?.izq?.cabeza && m.der?.cabeza && m.izq.pie && m.der.pie), secciones: lista(a.secciones).filter((s) => typeof s?.desde === "string"), rotulos: a.rotulos && typeof a.rotulos === "object" ? a.rotulos : {} };
};

// The design of a preset as a master: a section without a master of its own uses it.
export function maestraDe(a: Ajustes): Maestra {
  const nada: Banda = ["", "", ""], manuscrito = a.cabecera === "manuscrito", arriba = a.folio === "arriba" && !manuscrito;
  const lado = (izq: boolean): Adornos => ({
    cabeza: manuscrito ? ["", "", "{apellido} / {OBRA} / {folio}"]
      : [arriba && izq ? "{folio}" : "", a.cabecera === "ninguna" ? "" : a.cabecera === "autor-titulo" ? (izq ? "{autor}" : "{obra}") : izq ? "{obra}" : "{capitulo}", arriba && !izq ? "{folio}" : ""],
    pie: a.folio === "abajo" && !manuscrito ? ["", "{folio}", ""] : nada,
  });
  return { id: "", nombre: "", izq: lado(true), der: lado(false) };
}
