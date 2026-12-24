// The cases of each citation style. The works are invented; each row names the part of the manual that gives the rule.
// `_x_` is <em>x</em>. A row is [part of the manual, work, language, reference] or [part, work, language, page, citation].
import assert from "node:assert/strict";
import { ESTILOS, alfabetico, lugares, referencias, type IdEstilo } from "./estilos.ts";
import type { Autor, Fuente } from "./fuentes.ts";

const A = (s: string): Autor[] => s.split(";").map((x) => { const [apellido, nombre, rol] = x.split(","); return { apellido, ...(nombre ? { nombre } : {}), ...(rol ? { rol: rol as Autor["rol"] } : {}) }; });
const F: Record<string, Omit<Fuente, "id">> = {
  libro: { tipo: "libro", autores: A("Marín,Elena Sofía"), titulo: "Cartas del faro: una historia", editorial: "Muelle", lugar: "Cartagena", fecha: "2019", edicion: "2" },
  dos: { tipo: "libro", autores: A("Marín,Elena;Ochoa,Luis"), titulo: "Mareas", editorial: "Muelle", fecha: "2020" },
  cuatro: { tipo: "libro", autores: A("Marín,Elena;Ochoa,Luis;Paz,Ana;Ruiz,Pablo"), titulo: "Mareas", editorial: "Muelle", fecha: "2020" },
  muchos: { tipo: "libro", autores: Array.from({ length: 22 }, (_, i) => ({ apellido: `N${i + 1}`, nombre: "Ana" })), titulo: "Mareas", editorial: "Muelle", fecha: "2020" },
  editado: { tipo: "libro", autores: A("Marín,Elena,editor;Ochoa,Luis,editor"), titulo: "Mareas", editorial: "Muelle", fecha: "2020" },
  sinfecha: { tipo: "libro", autores: A("Marín,Elena"), titulo: "Mareas", editorial: "Muelle" },
  sinautor: { tipo: "libro", autores: [], titulo: "La guía de los puertos", editorial: "Muelle", fecha: "2001" },
  trad: { tipo: "libro", autores: A("Holm,Ingrid;Vega,Raúl,traductor"), titulo: "El hielo", editorial: "Norte", fecha: "2011" },
  capitulo: { tipo: "capitulo", autores: A("Marín,Elena;Ochoa,Luis,editor"), titulo: "La luz", contenedor: "Faros y puertos", paginas: "11-34", editorial: "Muelle", lugar: "Cartagena", fecha: "2018" },
  articulo: { tipo: "articulo", autores: A("Paz,Ana"), titulo: "¿Quién apaga el faro?", contenedor: "Revista del Mar", volumen: "12", numero: "3", paginas: "45-60", fecha: "2021-05", doi: "10.1234/rm.45" },
  web: { tipo: "web", autores: A("Instituto del Mar"), titulo: "Mapa de faros", contenedor: "Faros en línea", fecha: "2022-03-04", url: "https://faros.example/mapa", consultado: "2023-09-12" },
  websf: { tipo: "web", autores: A("Instituto del Mar"), titulo: "Mapa de faros", contenedor: "Faros en línea", url: "https://faros.example/mapa", consultado: "2023-09-12" },
  tesis: { tipo: "tesis", autores: A("Ruiz,Pablo"), titulo: "Óptica de los faros", editorial: "Universidad del Norte", lugar: "Bogotá", fecha: "2015", url: "https://tesis.example/9" },
  prensa: { tipo: "prensa", autores: A("Gil,Marta"), titulo: "Se apaga la luz", contenedor: "El Diario", paginas: "A5", fecha: "2020-09-04" },
  video: { tipo: "audiovisual", autores: A("Canal Mar"), titulo: "Así gira la lente", contenedor: "YouTube", fecha: "2020-09-04", url: "https://video.example/1" },
};
const fuente = (k: string): Fuente => ({ id: k, ...F[k] });
type Caso = [parte: string, obra: string, lang: string, ref: string] | [parte: string, obra: string, lang: string, pagina: string, cita: string];

const CASOS: Record<IdEstilo, Caso[]> = {
  apa: [
    ["9.7-9.8, 10.2", "libro", "en", "Marín, E. S. (2019). _Cartas del faro: una historia_ (2nd ed.). Muelle."],
    ["9.7-9.8, 10.2", "libro", "es", "Marín, E. S. (2019). _Cartas del faro: una historia_ (2.ª ed.). Muelle."],
    ["9.8, two authors", "dos", "en", "Marín, E., & Ochoa, L. (2020). _Mareas_. Muelle."],
    ["9.8, two authors", "dos", "es", "Marín, E. y Ochoa, L. (2020). _Mareas_. Muelle."],
    ["9.8, up to 20 authors", "cuatro", "en", "Marín, E., Ochoa, L., Paz, A., & Ruiz, P. (2020). _Mareas_. Muelle."],
    ["9.8, 21 authors or more", "muchos", "en", `${Array.from({ length: 19 }, (_, i) => `N${i + 1}, A.`).join(", ")}, . . . N22, A. (2020). _Mareas_. Muelle.`],
    ["9.10, editors", "editado", "en", "Marín, E., & Ochoa, L. (Eds.). (2020). _Mareas_. Muelle."],
    ["9.17, no date", "sinfecha", "en", "Marín, E. (n.d.). _Mareas_. Muelle."],
    ["9.17, no date", "sinfecha", "es", "Marín, E. (s.f.). _Mareas_. Muelle."],
    ["9.12, no author", "sinautor", "en", "_La guía de los puertos_. (2001). Muelle."],
    ["10.2, translation", "trad", "en", "Holm, I. (2011). _El hielo_ (R. Vega, Trans.). Norte."],
    ["10.2, translation", "trad", "es", "Holm, I. (2011). _El hielo_ (R. Vega, Trad.). Norte."],
    ["10.3, chapter", "capitulo", "en", "Marín, E. (2018). La luz. In L. Ochoa (Ed.), _Faros y puertos_ (pp. 11–34). Muelle."],
    ["10.3, chapter", "capitulo", "es", "Marín, E. (2018). La luz. En L. Ochoa (Ed.), _Faros y puertos_ (pp. 11–34). Muelle."],
    ["10.1, article", "articulo", "en", "Paz, A. (2021). ¿Quién apaga el faro? _Revista del Mar_, _12_(3), 45–60. https://doi.org/10.1234/rm.45"],
    ["10.16, web", "web", "en", "Instituto del Mar. (2022, March 4). _Mapa de faros_. Faros en línea. https://faros.example/mapa"],
    ["9.16, web without a date", "websf", "es", "Instituto del Mar. (s.f.). _Mapa de faros_. Faros en línea. Recuperado el 12 de septiembre de 2023 de https://faros.example/mapa"],
    ["10.6, thesis", "tesis", "es", "Ruiz, P. (2015). _Óptica de los faros_ [Tesis, Universidad del Norte]. https://tesis.example/9"],
    ["10.1, newspaper", "prensa", "en", "Gil, M. (2020, September 4). Se apaga la luz. _El Diario_, A5."],
    ["10.12, video", "video", "en", "Canal Mar. (2020, September 4). _Así gira la lente_ [Video]. YouTube. https://video.example/1"],
    ["8.13, page", "libro", "en", "23", "Marín, 2019, p. 23"],
    ["8.17, two authors", "dos", "en", "23-25", "Marín & Ochoa, 2020, pp. 23–25"],
    ["8.17, two authors", "dos", "es", "", "Marín y Ochoa, 2020"],
    ["8.17, three authors or more", "cuatro", "en", "", "Marín et al., 2020"],
    ["8.14, no author", "sinautor", "es", "", "_La guía de los puertos_, 2001"],
    ["8.13, a part that is not a page", "sinfecha", "es", "cap. 3", "Marín, s.f., cap. 3"],
  ],
  mla: [
    ["5, Author; Publisher", "libro", "en", "Marín, Elena Sofía. _Cartas del faro: una historia_. 2nd ed., Muelle, 2019."],
    ["5, Version", "libro", "es", "Marín, Elena Sofía. _Cartas del faro: una historia_. 2.ª ed., Muelle, 2019."],
    ["5, Author: two", "dos", "en", "Marín, Elena, and Luis Ochoa. _Mareas_. Muelle, 2020."],
    ["5, Author: two", "dos", "es", "Marín, Elena, y Luis Ochoa. _Mareas_. Muelle, 2020."],
    ["5, Author: three or more", "cuatro", "en", "Marín, Elena, et al. _Mareas_. Muelle, 2020."],
    ["5, Author: three or more", "muchos", "es", "N1, Ana, et al. _Mareas_. Muelle, 2020."],
    ["5, Author: editors", "editado", "en", "Marín, Elena, and Luis Ochoa, editors. _Mareas_. Muelle, 2020."],
    ["5, Publication Date: none", "sinfecha", "en", "Marín, Elena. _Mareas_. Muelle."],
    ["5, Author: none", "sinautor", "en", "_La guía de los puertos_. Muelle, 2001."],
    ["5, Contributor: translator", "trad", "en", "Holm, Ingrid. _El hielo_. Translated by Raúl Vega, Norte, 2011."],
    ["5, Contributor: translator", "trad", "es", "Holm, Ingrid. _El hielo_. Traducido por Raúl Vega, Norte, 2011."],
    ["5, Title of Container", "capitulo", "en", "Marín, Elena. “La luz.” _Faros y puertos_, edited by Luis Ochoa, Muelle, 2018, pp. 11–34."],
    ["5, Title of Container", "capitulo", "es", "Marín, Elena. «La luz». _Faros y puertos_, editado por Luis Ochoa, Muelle, 2018, pp. 11–34."],
    ["5, Number; Location", "articulo", "en", "Paz, Ana. “¿Quién apaga el faro?” _Revista del Mar_, vol. 12, no. 3, May 2021, pp. 45–60, https://doi.org/10.1234/rm.45."],
    ["5, Location: URL; access date", "web", "en", "Instituto del Mar. “Mapa de faros.” _Faros en línea_, 4 Mar. 2022, https://faros.example/mapa. Accessed 12 Sept. 2023."],
    ["5, access date", "websf", "es", "Instituto del Mar. «Mapa de faros». _Faros en línea_, https://faros.example/mapa. Consultado el 12 sept. 2023."],
    ["5, thesis", "tesis", "en", "Ruiz, Pablo. _Óptica de los faros_. 2015. Universidad del Norte, thesis. https://tesis.example/9."],
    ["5, newspaper", "prensa", "en", "Gil, Marta. “Se apaga la luz.” _El Diario_, 4 Sept. 2020, p. A5."],
    ["5, video", "video", "en", "Canal Mar. “Así gira la lente.” _YouTube_, 4 Sept. 2020, https://video.example/1."],
    ["6, author and page", "libro", "en", "23", "Marín 23"],
    ["6, two authors", "dos", "en", "23-25", "Marín and Ochoa 23–25"],
    ["6, two authors", "dos", "es", "23", "Marín y Ochoa 23"],
    ["6, three authors or more", "cuatro", "en", "23", "Marín et al. 23"],
    ["6, no author", "sinautor", "en", "7", "_La guía de los puertos_ 7"],
    ["6, no page", "web", "en", "", "Instituto del Mar"],
  ],
  "chicago-fecha": [
    ["13.101-13.107, edition", "libro", "en", "Marín, Elena Sofía. 2019. _Cartas del faro: una historia_. 2nd ed. Muelle."],
    ["14.30, no place", "libro", "es", "Marín, Elena Sofía. 2019. _Cartas del faro: una historia_. 2.ª ed. Muelle."],
    ["13.107, two authors", "dos", "en", "Marín, Elena, and Luis Ochoa. 2020. _Mareas_. Muelle."],
    ["13.107, up to six", "cuatro", "en", "Marín, Elena, Luis Ochoa, Ana Paz, and Pablo Ruiz. 2020. _Mareas_. Muelle."],
    ["13.107, up to six", "cuatro", "es", "Marín, Elena, Luis Ochoa, Ana Paz y Pablo Ruiz. 2020. _Mareas_. Muelle."],
    ["13.107, more than six", "muchos", "en", "N1, Ana, Ana N2, Ana N3, et al. 2020. _Mareas_. Muelle."],
    ["14, editors", "editado", "en", "Marín, Elena, and Luis Ochoa, eds. 2020. _Mareas_. Muelle."],
    ["14, no date", "sinfecha", "en", "Marín, Elena. n.d. _Mareas_. Muelle."],
    ["14, no date", "sinfecha", "es", "Marín, Elena. s.f. _Mareas_. Muelle."],
    ["14, no author", "sinautor", "en", "_La guía de los puertos_. 2001. Muelle."],
    ["14, translator", "trad", "en", "Holm, Ingrid. 2011. _El hielo_. Translated by Raúl Vega. Norte."],
    ["14.8, chapter without its pages", "capitulo", "en", "Marín, Elena. 2018. “La luz.” In _Faros y puertos_, edited by Luis Ochoa. Muelle."],
    ["14.8, chapter without its pages", "capitulo", "es", "Marín, Elena. 2018. «La luz». En _Faros y puertos_, editado por Luis Ochoa. Muelle."],
    ["14, article", "articulo", "en", "Paz, Ana. 2021. “¿Quién apaga el faro?” _Revista del Mar_ 12 (3): 45–60. https://doi.org/10.1234/rm.45."],
    ["14, web", "web", "en", "Instituto del Mar. 2022. “Mapa de faros.” Faros en línea. March 4. https://faros.example/mapa."],
    ["14, web without a date", "websf", "en", "Instituto del Mar. n.d. “Mapa de faros.” Faros en línea. Accessed September 12, 2023. https://faros.example/mapa."],
    ["14, thesis", "tesis", "en", "Ruiz, Pablo. 2015. “Óptica de los faros.” Thesis, Universidad del Norte. https://tesis.example/9."],
    ["14, newspaper", "prensa", "es", "Gil, Marta. 2020. «Se apaga la luz». _El Diario_, 4 de septiembre."],
    ["14, video", "video", "en", "Canal Mar. 2020. “Así gira la lente.” YouTube. September 4. https://video.example/1."],
    ["13, page", "libro", "en", "23", "Marín 2019, 23"],
    ["13, two authors", "dos", "es", "23-25", "Marín y Ochoa 2020, 23–25"],
    ["13, three authors or more", "cuatro", "en", "", "Marín et al. 2020"],
    ["13, no date", "sinfecha", "en", "", "Marín, n.d."],
    ["13, no author", "sinautor", "en", "", "_La guía de los puertos_ 2001"],
  ],
  "chicago-notas": [
    ["14, bibliography", "libro", "en", "Marín, Elena Sofía. _Cartas del faro: una historia_. 2nd ed. Muelle, 2019."],
    ["13.23, up to six", "cuatro", "en", "Marín, Elena, Luis Ochoa, Ana Paz, and Pablo Ruiz. _Mareas_. Muelle, 2020."],
    ["13.23, more than six", "muchos", "en", "N1, Ana, Ana N2, Ana N3, et al. _Mareas_. Muelle, 2020."],
    ["14, bibliography: chapter", "capitulo", "en", "Marín, Elena. “La luz.” In _Faros y puertos_, edited by Luis Ochoa. Muelle, 2018."],
    ["14, bibliography: article", "articulo", "en", "Paz, Ana. “¿Quién apaga el faro?” _Revista del Mar_ 12, no. 3 (2021): 45–60. https://doi.org/10.1234/rm.45."],
    ["14, bibliography: web", "websf", "es", "Instituto del Mar. «Mapa de faros». Faros en línea. Consultado el 12 de septiembre de 2023. https://faros.example/mapa."],
    ["14, bibliography: thesis", "tesis", "en", "Ruiz, Pablo. “Óptica de los faros.” Thesis, Universidad del Norte, 2015. https://tesis.example/9."],
    ["14, bibliography: newspaper", "prensa", "en", "Gil, Marta. “Se apaga la luz.” _El Diario_, September 4, 2020."],
    ["14, note", "libro", "en", "23", "Elena Sofía Marín, _Cartas del faro: una historia_, 2nd ed. (Muelle, 2019), 23"],
    ["14, note", "libro", "es", "23", "Elena Sofía Marín, _Cartas del faro: una historia_, 2.ª ed. (Muelle, 2019), 23"],
    ["14, note: two authors", "dos", "en", "", "Elena Marín and Luis Ochoa, _Mareas_ (Muelle, 2020)"],
    ["13.23, note: three authors or more", "cuatro", "en", "", "Elena Marín et al., _Mareas_ (Muelle, 2020)"],
    ["14, note: editors", "editado", "es", "", "Elena Marín y Luis Ochoa, eds., _Mareas_ (Muelle, 2020)"],
    ["14, note: no date", "sinfecha", "en", "", "Elena Marín, _Mareas_ (Muelle, n.d.)"],
    ["14, note: no author", "sinautor", "en", "7", "_La guía de los puertos_ (Muelle, 2001), 7"],
    ["14, note: translator", "trad", "en", "", "Ingrid Holm, _El hielo_, trans. Raúl Vega (Norte, 2011)"],
    ["14, note: translator", "trad", "es", "", "Ingrid Holm, _El hielo_, trad. Raúl Vega (Norte, 2011)"],
    ["14, note: chapter", "capitulo", "en", "12", "Elena Marín, “La luz,” in _Faros y puertos_, ed. Luis Ochoa (Muelle, 2018), 12"],
    ["14, note: article", "articulo", "en", "46", "Ana Paz, “¿Quién apaga el faro?” _Revista del Mar_ 12, no. 3 (2021): 46, https://doi.org/10.1234/rm.45"],
    ["14, note: web", "web", "en", "", "Instituto del Mar, “Mapa de faros,” Faros en línea, March 4, 2022, https://faros.example/mapa"],
    ["14, note: thesis", "tesis", "es", "9", "Pablo Ruiz, «Óptica de los faros» (tesis, Universidad del Norte, 2015), 9, https://tesis.example/9"],
    ["14, note: newspaper", "prensa", "es", "", "Marta Gil, «Se apaga la luz», _El Diario_, 4 de septiembre de 2020"],
  ],
  ieee: [
    ["II, books", "libro", "en", "E. S. Marín, _Cartas del faro: una historia_, 2nd ed. Cartagena: Muelle, 2019."],
    ["II, books", "libro", "es", "E. S. Marín, _Cartas del faro: una historia_, 2.ª ed. Cartagena: Muelle, 2019."],
    ["I, two authors", "dos", "en", "E. Marín and L. Ochoa, _Mareas_. Muelle, 2020."],
    ["I, two authors", "dos", "es", "E. Marín y L. Ochoa, _Mareas_. Muelle, 2020."],
    ["I, up to six authors", "cuatro", "en", "E. Marín, L. Ochoa, A. Paz, and P. Ruiz, _Mareas_. Muelle, 2020."],
    ["I, more than six authors", "muchos", "en", "A. N1 et al., _Mareas_. Muelle, 2020."],
    ["II, editors", "editado", "en", "E. Marín and L. Ochoa, Eds., _Mareas_. Muelle, 2020."],
    ["II, no date", "sinfecha", "en", "E. Marín, _Mareas_. Muelle, n.d."],
    ["II, no author", "sinautor", "en", "_La guía de los puertos_. Muelle, 2001."],
    ["II, translation", "trad", "en", "I. Holm, _El hielo_, R. Vega, Trans. Norte, 2011."],
    ["II, chapter", "capitulo", "en", "E. Marín, “La luz,” in _Faros y puertos_, L. Ochoa, Ed. Cartagena: Muelle, 2018, pp. 11–34."],
    ["II, chapter", "capitulo", "es", "E. Marín, «La luz», en _Faros y puertos_, L. Ochoa, Ed. Cartagena: Muelle, 2018, pp. 11–34."],
    ["II, periodicals", "articulo", "en", "A. Paz, “¿Quién apaga el faro?” _Revista del Mar_, vol. 12, no. 3, pp. 45–60, May 2021, doi: 10.1234/rm.45."],
    ["II, periodicals", "articulo", "es", "A. Paz, «¿Quién apaga el faro?», _Revista del Mar_, vol. 12, núm. 3, pp. 45–60, mayo de 2021, doi: 10.1234/rm.45."],
    ["II, web sites", "web", "en", "Instituto del Mar. “Mapa de faros.” Faros en línea. Accessed: Sept. 12, 2023. [Online]. Available: https://faros.example/mapa"],
    ["II, theses", "tesis", "en", "P. Ruiz, “Óptica de los faros,” thesis, Universidad del Norte, Bogotá, 2015. [Online]. Available: https://tesis.example/9"],
    ["II, newspapers", "prensa", "en", "M. Gil, “Se apaga la luz,” _El Diario_, p. A5, Sept. 4, 2020."],
    ["II, videos", "video", "en", "Canal Mar. _Así gira la lente_. YouTube (Sept. 4, 2020). [Online]. Available: https://video.example/1"],
    ["I, citation in the text", "libro", "en", "", "[1]"],
    ["I, citation with a page", "libro", "es", "23", "[1, p. 23]"],
    ["I, citation with pages", "libro", "en", "23-25", "[1, pp. 23–25]"],
    ["I, citation of a chapter", "libro", "es", "cap. 3", "[1, cap. 3]"],
  ],
  iso690: [
    ["books", "libro", "es", "MARÍN, Elena Sofía, 2019. _Cartas del faro: una historia_. 2.ª ed. Cartagena: Muelle."],
    ["books", "libro", "en", "MARÍN, Elena Sofía, 2019. _Cartas del faro: una historia_. 2nd ed. Cartagena: Muelle."],
    ["two authors", "dos", "es", "MARÍN, Elena y OCHOA, Luis, 2020. _Mareas_. Muelle."],
    ["two authors", "dos", "en", "MARÍN, Elena and OCHOA, Luis, 2020. _Mareas_. Muelle."],
    ["four authors or more", "cuatro", "es", "MARÍN, Elena et al., 2020. _Mareas_. Muelle."],
    ["four authors or more", "muchos", "es", "N1, Ana et al., 2020. _Mareas_. Muelle."],
    ["editors", "editado", "es", "MARÍN, Elena y OCHOA, Luis (eds.), 2020. _Mareas_. Muelle."],
    ["no date", "sinfecha", "es", "MARÍN, Elena, [sin fecha]. _Mareas_. Muelle."],
    ["no author", "sinautor", "es", "_La guía de los puertos_, 2001. Muelle."],
    ["translation", "trad", "es", "HOLM, Ingrid, 2011. _El hielo_. Traducido por Raúl Vega. Norte."],
    ["part of a book", "capitulo", "es", "MARÍN, Elena, 2018. La luz. En: OCHOA, Luis (ed.), _Faros y puertos_. Cartagena: Muelle, pp. 11–34."],
    ["part of a book", "capitulo", "en", "MARÍN, Elena, 2018. La luz. In: OCHOA, Luis (ed.), _Faros y puertos_. Cartagena: Muelle, pp. 11–34."],
    ["article", "articulo", "es", "PAZ, Ana, 2021. ¿Quién apaga el faro? _Revista del Mar_ [en línea]. Vol. 12, núm. 3, pp. 45–60. Disponible en: https://doi.org/10.1234/rm.45"],
    ["web", "web", "es", "INSTITUTO DEL MAR, 2022. _Mapa de faros_ [en línea]. Faros en línea, 4 marzo [consulta: 12 septiembre 2023]. Disponible en: https://faros.example/mapa"],
    ["web without a date", "websf", "es", "INSTITUTO DEL MAR, [sin fecha]. _Mapa de faros_ [en línea]. Faros en línea [consulta: 12 septiembre 2023]. Disponible en: https://faros.example/mapa"],
    ["thesis", "tesis", "es", "RUIZ, Pablo, 2015. _Óptica de los faros_ [en línea]. Tesis. Bogotá: Universidad del Norte. Disponible en: https://tesis.example/9"],
    ["newspaper", "prensa", "es", "GIL, Marta, 2020. Se apaga la luz. _El Diario_. 4 septiembre, p. A5."],
    ["video", "video", "es", "CANAL MAR, 2020. _Así gira la lente_ [vídeo]. YouTube. Disponible en: https://video.example/1"],
    ["name and date, page", "libro", "es", "23", "Marín 2019, p. 23"],
    ["name and date, two authors", "dos", "es", "23-25", "Marín y Ochoa 2020, pp. 23–25"],
    ["name and date, four authors or more", "cuatro", "es", "", "Marín et al. 2020"],
    ["name and date, no date", "sinfecha", "es", "", "Marín [sin fecha]"],
    ["name and date, no author", "sinautor", "es", "", "_La guía de los puertos_ 2001"],
  ],
};
const claro = (s: string) => s.replace(/<\/?em>/g, "_").replace(/&amp;/g, "&");
for (const [id, casos] of Object.entries(CASOS) as [IdEstilo, Caso[]][]) {
  assert.ok(casos.length >= 20, `${id}: ${casos.length} casos`);
  for (const c of casos) {
    const [parte, obra, lang] = c, l = { lang, n: 1 }, e = ESTILOS[id];
    if (c.length === 4) assert.equal(claro(e.ref(fuente(obra), l)), c[3], `${id} ${parte} (${obra}, ${lang})`);
    else assert.equal(claro(e.cita(fuente(obra), c[3], l)), c[4], `${id} ${parte} (${obra}, ${lang})`);
  }
}

// The short note of Chicago (13.37): the source is already in a note.
const corta = (k: string, p: string, lang = "en") => claro(ESTILOS["chicago-notas"].corta!(fuente(k), p, { lang }));
assert.deepEqual([corta("libro", "23"), corta("capitulo", "12"), corta("articulo", "46"), corta("sinautor", "7"), corta("capitulo", "12", "es"), corta("video", "")],
  ["Marín, _Cartas del faro_, 23", "Marín, “La luz,” 12", "Paz, “¿Quién apaga el faro?” 46", "_La guía de los puertos_, 7", "Marín, «La luz», 12", "Canal Mar, “Así gira la lente”"]);

// The list: its order, 2020a and 2020b, the numbers, and the author that repeats in MLA.
const w = (id: string, quien: string, titulo: string, fecha: string): Fuente => ({ id, tipo: "libro", autores: quien ? A(quien) : [], titulo, editorial: "Muelle", fecha });
const obras = [w("z", "Zapata,Ana", "Norte", "2020"), w("b", "Ávila,Eva", "Sur", "2020"), w("a", "Ávila,Eva", "Alba", "2020"), w("t", "", "El mapa", "1999"), w("c", "Ávila,Eva", "Viejo", "1990")];
assert.deepEqual(alfabetico(obras, "es").map((f) => f.id), ["c", "a", "b", "t", "z"], "por autor, por año y por título; sin contar el artículo del título ni la tilde");
assert.deepEqual(referencias(obras, "apa", "es").map(claro), ["Ávila, E. (1990). _Viejo_. Muelle.", "Ávila, E. (2020a). _Alba_. Muelle.", "Ávila, E. (2020b). _Sur_. Muelle.", "_El mapa_. (1999). Muelle.", "Zapata, A. (2020). _Norte_. Muelle."]);
assert.equal(ESTILOS.apa.cita(obras[1], "", lugares(obras, "apa", "es").get("b")!), "Ávila, 2020b");
assert.deepEqual(referencias(obras, "mla", "es").map(claro).slice(0, 3), ["Ávila, Eva. _Viejo_. Muelle, 1990.", "---. _Alba_. Muelle, 2020.", "---. _Sur_. Muelle, 2020."]);
assert.equal(claro(ESTILOS.mla.cita(obras[1], "9", lugares(obras, "mla", "es").get("b")!)), "Ávila, _Sur_ 9");
assert.deepEqual(referencias(obras, "chicago-fecha", "es").map(claro).slice(1, 3), ["Ávila, Eva. 2020a. _Alba_. Muelle.", "Ávila, Eva. 2020b. _Sur_. Muelle."], "Chicago 13.113: el nombre se repite");
assert.deepEqual(referencias(obras, "ieee", "es").map(claro).slice(0, 2), ["[1] A. Zapata, _Norte_. Muelle, 2020.", "[2] E. Ávila, _Sur_. Muelle, 2020."], "en el orden del texto");
// What the user writes is text: it never makes HTML.
assert.ok(!Object.values(ESTILOS).some((e) => /<b>|<img/.test(e.ref({ ...fuente("web"), titulo: "<b>x</b>", contenedor: "<img src=x>", url: "https://a.example/<b>" }, { lang: "es", n: 1 }))));
// An empty source does not stop a style.
for (const e of Object.values(ESTILOS)) for (const lang of ["es", "en"]) { const v: Fuente = { id: "v", tipo: "libro", autores: [], titulo: "" }; assert.equal(typeof e.ref(v, { lang }), "string"); assert.equal(typeof e.cita(v, "", { lang }), "string"); }
console.log("estilos de cita: todas las comprobaciones pasan");
