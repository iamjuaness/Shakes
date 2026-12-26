import assert from "node:assert/strict";
import { buscarDoi, deLatex, escribirArchivo, formatoDe, leerArchivo, leerBibtex, leerCsl, leerRis, FORMATOS } from "./intercambio.ts";
import type { Fuente } from "./fuentes.ts";

const sinId = ({ id: _, ...f }: Fuente) => f;
// ---------- BibTeX, with the strange things that real files have ----------
const bib = String.raw`Un texto suelto que no cuenta. @comment{ @book{no, title={No}} }
@string{muelle = "Ediciones del " # {Muelle}}
@Book{marin2019,
  author    = {Mar{\'\i}n, Elena and {Instituto del Mar and Costa} and Ludwig van Holm and others},
  title     = {{Cartas} del faro: una {H}istoria \& un a{\~n}o},
  publisher = muelle,
  address   = "Cartagena",
  year      = 2019, month = sep,
  isbn = {978-84-1234567-8},
  keywords = {faros, mar},
}
@article(paz21, author = "Paz, Ana", title = "La {\"u}ltima luz -- parte 1", journal={Revista del Mar}, volume=12, number={3}, pages={45--60}, doi={https://doi.org/10.1234/rm.45}, date={2021-05-02})
@incollection{c, author={King, Jr., Martin}, editor={Ochoa, Luis}, title={La luz}, booktitle={Faros}, pages={11-34}, year={2018}}
@misc{w, title={Mapa}, howpublished={\url{https://faros.example/a_b}}, year={2020}}
@phdthesis{t, author={Ruiz, Pablo}, title={\'Optica}, school={Universidad del Norte}, year=2015}`;
const b = leerBibtex(bib);
assert.equal(b.length, 5);
assert.deepEqual(sinId(b[0]), {
  tipo: "libro", titulo: "Cartas del faro: una Historia & un año", editorial: "Ediciones del Muelle", lugar: "Cartagena", fecha: "2019-09", isbn: "978-84-1234567-8", etiquetas: ["faros", "mar"],
  autores: [{ apellido: "Marín", nombre: "Elena" }, { apellido: "Instituto del Mar and Costa" }, { apellido: "van Holm", nombre: "Ludwig" }],
});
assert.deepEqual(sinId(b[1]), { tipo: "articulo", titulo: "La ültima luz – parte 1", contenedor: "Revista del Mar", volumen: "12", numero: "3", paginas: "45–60", doi: "10.1234/rm.45", fecha: "2021-05-02", autores: [{ apellido: "Paz", nombre: "Ana" }] });
assert.deepEqual([b[2].tipo, b[2].autores, b[2].contenedor], ["capitulo", [{ apellido: "King Jr.", nombre: "Martin" }, { apellido: "Ochoa", nombre: "Luis", rol: "editor" }], "Faros"]);
assert.deepEqual([b[3].tipo, b[3].url], ["web", "https://faros.example/a_b"]);
assert.deepEqual([b[4].tipo, b[4].titulo, b[4].editorial], ["tesis", "Óptica", "Universidad del Norte"]);
assert.throws(() => leerBibtex("@book{x, title={sin cerrar"), /falta/);
assert.equal(deLatex(String.raw`Gonz\'alez, \c{c}a va, \ss{} \textbf{x} \'{\i} 5\% \v{S}`), "González, ça va, ß x í 5% Š");

// ---------- RIS ----------
const ris = "\ufeffTY  - CHAP\r\nAU  - Marín, Elena\r\nAU  - Instituto del Mar\r\nA2  - Ochoa, Luis\r\nTI  - La luz\r\n que no cesa\r\nT2  - Faros\r\nPY  - 2018\r\nDA  - 2018/03/04/\r\nSP  - 11\r\nEP  - 34\r\nSN  - 9788412345678\r\nKW  - mar\r\nKW  - luz\r\nER  - \r\n\r\nTY  - JOUR\r\nT1  - Sin comas\r\nA1  - Paz,Ana\r\nJF  - Revista\r\nY1  - 2021///\r\nSN  - 1234-5678\r\nM3  - doi: 10.1234/rm.45\r\nER  -\r\n";
const r = leerRis(ris);
assert.deepEqual(sinId(r[0]), { tipo: "capitulo", titulo: "La luz que no cesa", contenedor: "Faros", fecha: "2018-03-04", paginas: "11–34", isbn: "9788412345678", etiquetas: ["mar", "luz"], autores: [{ apellido: "Marín", nombre: "Elena" }, { apellido: "Instituto del Mar" }, { apellido: "Ochoa", nombre: "Luis", rol: "editor" }] });
assert.deepEqual(sinId(r[1]), { tipo: "articulo", titulo: "Sin comas", contenedor: "Revista", fecha: "2021", doi: "10.1234/rm.45", autores: [{ apellido: "Paz", nombre: "Ana" }] }, "el ISSN no es un ISBN");

// ---------- CSL-JSON, and the form that Crossref gives ----------
const crossref = { message: { type: "journal-article", title: ["Una <i>luz</i> &amp; un mar"], subtitle: ["Parte 1"], author: [{ given: "Ana", family: "Paz", sequence: "first" }, { name: "Grupo del Mar" }], "container-title": ["Revista del Mar"], issued: { "date-parts": [[2021, 5]] }, volume: "12", issue: "3", page: "45-60", DOI: "10.1234/rm.45", URL: "https://doi.org/10.1234/rm.45", publisher: "Muelle", language: "es" } };
const esperada = { tipo: "articulo", titulo: "Una luz & un mar: Parte 1", autores: [{ apellido: "Paz", nombre: "Ana" }, { apellido: "Grupo del Mar" }], contenedor: "Revista del Mar", editorial: "Muelle", fecha: "2021-05", volumen: "12", numero: "3", paginas: "45–60", doi: "10.1234/rm.45", idioma: "es" };
assert.deepEqual(sinId(leerCsl(JSON.stringify(crossref))[0]), esperada);
assert.deepEqual(leerCsl('[{"type":"book","title":"X","issued":{"date-parts":[[null]]},"author":"mal"},7,null]').map(sinId), [{ tipo: "libro", titulo: "X", autores: [] }], "un archivo raro no detiene la lectura");

// Only the DOI goes to the internet: nothing in the address, the headers or the body says who asks.
const pedidos: any[] = [];
const falso = (respuesta: unknown, status = 200) => (async (u: string, o: any) => { pedidos.push([u, Object.keys(o).sort()]); return { ok: status < 400, status, json: async () => respuesta }; }) as unknown as typeof fetch;
assert.deepEqual(sinId((await buscarDoi("10.1234/rm.45", falso(crossref)))!), esperada);
assert.deepEqual(pedidos, [["https://api.crossref.org/works/10.1234%2Frm.45", ["credentials", "referrerPolicy", "signal"]]]);
assert.equal(await buscarDoi("10.1/x", falso({}, 404)), null);
await assert.rejects(buscarDoi("10.1/x", falso({}, 500)), /500/);

// ---------- What goes out comes back ----------
const todas: Fuente[] = [
  { id: "1", tipo: "libro", titulo: "100 % luz & sombra: a_b #1", autores: [{ apellido: "Marín Díaz", nombre: "Elena" }, { apellido: "Vega", nombre: "Raúl", rol: "traductor" }], editorial: "Muelle", lugar: "Cartagena", edicion: "2", fecha: "2019-09", volumen: "3", isbn: "978-84-1234567-8", idioma: "es", etiquetas: ["mar", "luz"] },
  { id: "2", tipo: "capitulo", titulo: "La luz", autores: [{ apellido: "Instituto del Mar" }, { apellido: "Ochoa", nombre: "Luis", rol: "editor" }], contenedor: "Faros", paginas: "11–34", fecha: "2018-03-04" },
  { id: "3", tipo: "articulo", titulo: "¿Quién?", autores: [{ apellido: "Paz", nombre: "Ana" }], contenedor: "Revista", volumen: "12", numero: "3", paginas: "45–60", fecha: "2021", doi: "10.1234/rm.45" },
  { id: "4", tipo: "web", titulo: "Mapa", autores: [{ apellido: "Instituto del Mar" }], contenedor: "Faros en línea", url: "https://faros.example/a_b?x=1&y=2", consultado: "2023-09-12" },
  { id: "5", tipo: "tesis", titulo: "Óptica", autores: [{ apellido: "Ruiz", nombre: "Pablo" }], editorial: "Universidad del Norte", fecha: "2015" },
  { id: "6", tipo: "prensa", titulo: "Se apaga", autores: [{ apellido: "Gil", nombre: "Marta" }], contenedor: "El Diario", fecha: "2020-09-04" },
  { id: "7", tipo: "audiovisual", titulo: "Así gira", autores: [{ apellido: "Canal Mar" }], contenedor: "YouTube", fecha: "2020-09-04" },
];
for (const f of FORMATOS) {
  const s = escribirArchivo(todas, f);
  assert.equal(formatoDe(s), f);
  assert.deepEqual(leerArchivo(s).map(sinId), todas.map(sinId), f);
}
const dosIguales = escribirArchivo([todas[2], { ...todas[2], id: "b" }], "bib").match(/@article\{(\w+)/g);
assert.deepEqual(dosIguales, ["@article{paz2021", "@article{paz2021b"], "cada clave de BibTeX es única");
assert.deepEqual([formatoDe("hola"), formatoDe('  {"a":1}'), formatoDe("TY  - BOOK")], [null, "json", "ris"]);
assert.throws(() => leerArchivo("hola"), /No es/);
console.log("intercambio de fuentes: todas las comprobaciones pasan");
