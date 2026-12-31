# Changelog / Novedades





Formato basado en [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/). Cada release de GitHub usa la sección de su versión.





## [3.0.1] - 2026-12-31
Esta versión corrige fallas que podían perder texto o bloquear la app. Actualiza si usas la 3.0.0. El formato de archivo no cambia.

### Corregido
- **Guardar**
  - Con el reloj del equipo mal ajustado, un texto antiguo podía sustituir al nuevo al recargar.
  - Con el almacén del equipo lleno, «Guardar como…» creaba un archivo vacío. Ahora el archivo sale completo, con sus versiones.
  - Si Shakes no podía leer el archivo antes de guardar, escribía encima del trabajo de otro equipo. Ahora avisa y lo intenta de nuevo.
  - Cerrar la app justo después de guardar podía crear un conflicto falso.
- **Abrir y recuperar**
  - Abrir una copia antigua de un proyecto borraba sus versiones posteriores. Ahora Shakes las une.
  - Al resolver un conflicto se perdían las ideas, la papelera y otros datos. Ahora el proyecto que descartas va completo a «Copias apartadas».
  - Un historial dañado ya no impide abrir el proyecto. Shakes lo aparta y te avisa.
  - Con un archivo cortado, «Guardar el mío» ya funciona. Shakes aparta antes lo que había en el disco.
  - El rescate recupera también un capítulo con el texto completo y los datos cortados.
  - Shakes repara los comentarios dañados al abrir el proyecto.
  - Una ficha que restauras de la papelera recupera también sus relaciones con nombre propio.
- **Actualizar**: Shakes guarda tus proyectos antes de instalar una versión nueva. Si no puede guardarlos, no instala.
- **Importar Word**: un archivo con cambios de formato registrados bloqueaba la app.
- **Entrevista de personaje**: «Pasar a las notas» borraba lo que habías escrito debajo.
- **Obsidian**: la exportación escribía encima de una nota con el mismo nombre. Ahora numera la ficha y conserva tu nota. También muestra los errores.

### Seguridad
- El HTML para lectores beta y el de Chat Stories ya no ejecutan código que venga dentro de un proyecto.

### Documentación
- La guía de instalación en Mac explica «Abrir igualmente», que hace falta desde macOS 15.

## [3.0.0] - 2026-12-24
**Precaución.** Esta versión escribe un formato de archivo nuevo. Shakes 2.0 y 2.1 no abren esos archivos. Shakes guarda una copia del original antes de convertirlo.

La 2.1.0 no llegó a publicarse. Si vienes de la 2.0.0, esta versión incluye también los cambios de la 2.1.0.

**Lo principal:**
- **Interfaz nueva**, igual en toda la app, con más sitio para la hoja.
- **Menos riesgo de perder texto**: un sitio para cada proyecto, papelera, recuperación de archivos dañados y copia completa.
- **Escribir en un libro largo es mucho más rápido.**
- **Escenas dentro del capítulo**, con escaleta, cronología y comparación del plan con el texto.
- **Registro de cambios y comentarios**, que van y vuelven en Word.
- **Revisión editorial** con gramática en cinco idiomas, en tu equipo.
- **Fuentes, citas y bibliografía** en APA, MLA, Chicago, IEEE e ISO 690.
- **PDF para imprenta**, índice analítico, glosario y páginas maestras.

### Añadido
- **Menú «Resaltar»** en la barra del texto. Enciende y apaga cada marca: ortografía, fichas, repeticiones, muletillas, estilo y comentarios. Shakes recuerda tu elección en cada espacio. En «Borrador» y «Concentración», al principio solo se marca la ortografía.
- **Tramas en Historia**: línea de tiempo por capítulos, tipo, descripción, personajes y fases. Shakes avisa de una trama sin resolver, abandonada o con muchos capítulos sin avanzar.
- **Descanso en la sesión de escritura**: 5 minutos cada 25. Actívalo en el menú Vista.
- **Aviso de ojos y pelo** en Historia › Continuidad. Compara cada escena con la ficha, en español e inglés.
- **Registro de cambios.** El botón del lápiz activa el registro. Lo nuevo sale subrayado y lo borrado sigue a la vista, tachado. En «Cambios» aceptas o rechazas un cambio, un capítulo, los de un autor o todo el libro.
- **Revisión sin salir del texto.** F7 va al cambio siguiente y Mayús+F7 al anterior, también entre capítulos. Un clic en un cambio muestra su autor, su fecha y los botones «Aceptar» y «Rechazar».
- **Tres vistas del texto revisado**: «Con marcas», «Final» y «Original». Las dos últimas son solo para leer.
- **Historial de decisiones** en «Cambios». Guarda los últimos 5000 cambios que aceptaste o rechazaste. Puedes buscar, filtrar y exportar a CSV.
- **Escenas dentro del capítulo.** Cada separador empieza una escena. El árbol muestra las escenas del capítulo abierto. Cada una tiene título, resumen, fecha, meta y sus propios datos.
- **Dividir el capítulo en el cursor** con Ctrl+Mayús+Intro. La escena partida conserva su punto de vista, su lugar, sus personajes y su fecha.
- **Menú de cada pieza del árbol**, con el botón «⋯» o el botón derecho: insertar antes o después, duplicar, unir con el siguiente, renombrar, mover y eliminar.
- **Elegir varias piezas** en el árbol con Ctrl+clic, Mayús+clic o Mayús+flechas. Puedes moverlas y eliminarlas juntas.
- **Mover una escena a otro capítulo**: arrástrala en el árbol. Una línea muestra dónde cae. La escena conserva sus datos y sus comentarios.
- **Escaleta** sustituye a «Corcho». Muestra todas las escenas en tarjetas o en una tabla que se edita. Agrupa por parte, capítulo, punto de vista, estado o trama, y filtra por texto, punto de vista, estado o etiqueta.
- **Plan y texto**, en Escaleta. Compara los datos de cada escena con lo que dice su texto: personajes, meta, momentos de una trama y punto de vista.
- **Estructura**, en Planificar: premisa, tema, final, beats con tres plantillas y preguntas para encontrar ideas. Un beat pasa a escena con un clic.
- **Aviso de personaje ausente** en Historia › Continuidad: aparece en tres escenas o más y falta en el último tercio del libro. «Salida intencionada» lo quita.
- **Viajes**, en Cronología: las horas entre dos lugares. Shakes avisa si un personaje llega antes de lo posible.
- **Fuentes**, en Planificar: libros, artículos, páginas web y otros cinco tipos. Busca, ordena y filtra la lista. Shakes señala dos fuentes con el mismo DOI o ISBN.
- **Citas en el texto** con Ctrl+Alt+F. Shakes escribe la cita y la bibliografía en APA 7, MLA 9, Chicago 18, IEEE o ISO 690. Si cambias la fuente o el estilo, cambian todas.
- **Importar y exportar fuentes** en BibTeX, RIS y CSL-JSON. «Buscar DOI» completa una fuente con los datos de Crossref. Solo envía el DOI, y solo cuando lo pides.
- **Notas de investigación**: cita textual, paráfrasis o idea, con su fuente, su página y sus capítulos. Un botón las inserta en el texto con comillas o como bloque.
- **PDF de una fuente.** En la web se abre en la página de la nota. En el escritorio se abre en el visor del sistema, y Shakes te dice la página.
- **Control de citas**: fuentes borradas, fuentes sin citar y citas textuales sin fuente o sin página. El control previo a exportar también lo avisa.
- **Cronología** sustituye a «Línea». Reúne escenas, acontecimientos y hechos del mundo en tres vistas: lista, mes y eras. Puedes crear un calendario propio y guardar todo como Markdown.
- **Fechas del mundo**: solo un año, un año y un mes, o un día con su hora. Los años pueden ser negativos.
- **Tipos de ficha y campos propios.** Crea un tipo (hechizo, especie, nave) y añade los campos que quieras. Un campo borrado conserva sus valores hasta que confirmas.
- **Etiquetas, imagen y búsqueda** en las fichas.
- **Papelera** al final del árbol. Un capítulo, una parte o una ficha que borras va ahí. Puedes restaurarla en su sitio. Shakes no la vacía sola.
- **Deshacer en el árbol.** Ctrl+Z fuera del texto deshace borrar, mover, renombrar, añadir, reemplazar y cambiar el estado. Ctrl+Mayús+Z lo rehace. El texto escrito después se conserva.
- **Sin archivo.** La pantalla de inicio muestra los proyectos que aún no tienen archivo. Solo el botón «Borrar» los quita.
- **Rescatar un archivo dañado.** Shakes muestra cuántos capítulos y palabras puede leer. También ofrece la última copia. Nunca escribe sobre el archivo dañado.
- **Aviso de archivo alterado.** Cada archivo lleva una suma de comprobación. Shakes avisa si el libro cambió fuera de la app.
- **Copia completa** en el menú Archivo: un `.zip` con el proyecto, su historial, los PDF de sus fuentes y tu diccionario. «Abrir» lo acepta.
- **Restaurar una parte de una versión**: un solo capítulo o solo las fichas. La comparación muestra cada palabra que cambió.
- **El historial viaja en el escritorio.** Shakes lo guarda junto al proyecto, en `<nombre>.shks-historial`. Copia los dos archivos si cambias de equipo.
- **Copias apartadas** en Ajustes › Recuperación. Son los originales que Shakes guarda antes de una reparación o de una conversión.
- **Densidad de la interfaz** en Ajustes › General: cómoda, predeterminada o compacta. También puedes cambiar su tamaño, del 80 al 150 %. El texto del manuscrito tiene sus propios ajustes.
- **Búsqueda avanzada.** Busca con una expresión regular. Elige el libro, el capítulo o la parte seleccionada, y solo los diálogos o solo la narración. Shakes detiene una expresión que tarda más de 2 segundos.
- **Operaciones en el texto** en el menú «Más»: comillas y rayas, espacios dobles, párrafos vacíos, líneas cortadas, caracteres ocultos y mayúsculas. Ves cada cambio antes de aceptarlo. Shakes guarda una versión previa.
- **Tipografía del idioma del libro** al escribir: comillas, raya, puntos suspensivos y apóstrofo, más los espacios del francés. Ctrl+Z devuelve lo que tecleaste. La hoja de estilo puede cambiar los signos.
- **Atajos a tu gusto** en Ajustes › Atajos. Shakes no acepta un atajo repetido y dice qué acción lo usa.
- **Pegado limpio.** Lo que copias de Word, Google Docs o una página web llega sin colores ni tipos de letra. Conserva listas, notas al pie, negritas y cursivas.
- **Barra de formato completa**: subrayado, tachado, lista numerada y enlace. Lo que no cabe está en el menú «Más».
- **Insertar un carácter** en el menú «Más»: rayas, espacios duros, comillas y símbolos, con los últimos que usaste.
- **Caracteres ocultos** en el menú «Resaltar»: espacios duros o dobles, guiones blandos y otros signos que no se ven.
- **Notas al pie y comentarios de varias líneas.** Intro añade una línea y Ctrl+Intro acepta. Word, EPUB y PDF conservan las líneas de una nota.
- **Revisión editorial** en el modo Editar: informe por capítulo, correcciones con su motivo, voces, plan paso a paso, reglas y hoja de estilo. Se hace en tu equipo.
- **Gramática en cinco idiomas**: español, inglés, portugués, francés y alemán. Shakes revisa el determinante, el adjetivo, el sujeto con su verbo, los homófonos y las comas. Los demás idiomas revisan tipografía, palabras dobles y repeticiones.
- **Ignorar un aviso** solo aquí, en el capítulo o en toda la obra. También puedes apagar la regla.
- **Perfiles de revisión**: Borrador, Narrativa, Académico, Periodístico y los que tú crees.
- **Hoja de estilo** con términos, grafías, mayúsculas, comillas, rayas y números. Puedes exportarla e importarla en otro proyecto.
- **Tu diccionario** en Ajustes › Escritura. Puedes verlo, editarlo, importarlo y exportarlo como `.txt`. «Añadir a la obra» guarda una palabra solo para el proyecto.
- **Métricas por capítulo**: frases, párrafos, ritmo, vocabulario, diálogo y legibilidad, con la fórmula de cada idioma.
- **Progreso y «Cancelar»** al crear un PDF, un Word o un EPUB. Puedes seguir escribiendo mientras tanto.
- **Word completo.** El archivo lleva listas reales, subrayado, tachado, enlaces, código, estilos con nombre, un índice que Word actualiza y los datos del libro. La cabecera de una tabla se repite en cada página.
- **Word con el diseño de «Maquetar».** Si elegiste un diseño, Word usa su letra, sus márgenes, su papel y su cabecera. «Manuscrito editorial» también vale para Word. «Notas en Word» pone las notas al pie o al final.
- **Los cambios y los comentarios viajan en Word.** Al exportar, eliges el texto final o el texto con sus cambios. Word muestra los mismos cambios, con su autor y su fecha.
- **Importar un Word con revisiones.** Shakes pregunta si las conservas, las aceptas o las rechazas. Sus comentarios llegan al mismo sitio del texto.
- **Importar una página web y un guion de Fountain.** La página llega limpia, como un texto pegado. El guion conserva portada, actos, sinopsis, notas y énfasis.
- **PDF para imprenta** en «Maquetar»: sangrado, marcas de corte y el perfil de color de tu imprenta. Con el perfil, el archivo sale como PDF/X-4. La cubierta usa los mismos ajustes.
- **Páginas maestras y secciones.** Una maestra pone hasta tres textos arriba y tres abajo de cada página. También puede tener sus márgenes y dos columnas. Una sección cambia la maestra y los números desde un capítulo.
- **Índice analítico y glosario.** Marca palabras en el menú «Más», o deja que Shakes proponga los nombres de tus fichas. El glosario sale de las definiciones de la hoja de estilo.
- **Imágenes con pie**, descripción, tamaño y sitio en la página. PDF, Word, EPUB y HTML llevan el pie.
- **Salto de página** e **idioma de una frase** en el menú «Más». El corrector ortográfico no subraya una frase en otro idioma.
- **Datos de la edición**: ISBN, editorial, colección, número, materias, derechos y colaboradores.
- **Palabras del libro en seis idiomas.** «Capítulo», «Índice» o «Notas» salen en el idioma de la obra. Puedes cambiar cada una.
- **Letra de reserva y fuentes `.otf`.** Un carácter que falta en tu letra sale con otra. Shakes no usa una fuente si su licencia prohíbe incrustarla.
- **El control previo lleva al sitio.** Haz clic en una línea y Shakes abre el capítulo, la imagen o el dato. También revisa las páginas: texto fuera de la caja, caracteres sin letra, imágenes pobres, márgenes y lomo.
- **Poesía: sílabas y rima en el margen.** Cada verso muestra su medida y su letra, como «11 A». La cabecera reconoce la forma: soneto, romance, décima y otras. En inglés y alemán, el número es una estimación y no hay letra.
- **Romper o unir una sinalefa** con un clic en el poema. Shakes guarda tu elección. Una diéresis («rüido») separa dos vocales de una palabra. Apaga las marcas en Resaltar › Métrica de los versos.
- **Argumento**, en Planificar, para ensayos y artículos: tesis, afirmaciones, evidencias y objeciones. Cada evidencia puede llevar su fuente, su página y su lugar en el texto. Shakes avisa de lo que falta.
- **Datos del artículo**: resumen, palabras clave y longitud. Son para ti: no salen en los archivos exportados.
- **Diario con fechas.** Cada entrada nueva guarda su fecha. Cronología muestra los días sin entrada. Shakes avisa de una entrada fuera de orden.
- **Novela epistolar.** Cada carta dice quién la escribe, a quién, desde dónde y a qué carta responde. **Correspondencia**, en Planificar, muestra las cartas de cada pareja. Shakes avisa si una respuesta es anterior a su carta.
- **Convocatoria**, en Planificar, para cuentos: mínimo y máximo de palabras, y el peso de cada parte frente a una plantilla.
- **Una vista para cada guion**, en la herramienta «Guion». Cine: escenas por lugar y momento. Teatro: parlamentos y palabras por personaje y acto. Cómic: palabras por viñeta, con aviso. Audio: sonidos, músicas y duración.
- **Descripción de cada personaje o voz** en «Guion». El PDF añade esa lista después de la portada.
- **Mapas y tramas con el teclado.** En Conexiones, Historia, Árbol genealógico y Arcos de personaje, las flechas van de un elemento a otro e Intro lo abre. En Conexiones, Mayús y una flecha mueven la ficha.
- **Sugerencias con el teclado.** Pon el cursor en una palabra subrayada y pulsa Mayús+F10. Elige con las flechas e Intro. Escape vuelve al texto.
- **Lector de pantalla.** Las faltas, los comentarios y los cambios registrados tienen un nombre que el lector puede leer. Nadie lo ha probado aún con NVDA ni con VoiceOver.
- **Alto contraste de Windows** en toda la app: interruptores, barras, marcas y calendario de constancia.
- **«Reintentar»** cuando falla un análisis, una herramienta o la maqueta. Un análisis largo muestra cuántos capítulos lleva.
- **Privacidad**, en Ajustes. Muestra cada conexión a internet, qué envía y cuándo. Cada una se puede apagar.
- **Borrar todos los datos de este equipo**, en Ajustes › Privacidad. Shakes te ofrece antes una copia de todos tus proyectos. No toca tus archivos `.shks`.
- **Corrector de portugués, francés y alemán sin conexión.** Los tres diccionarios vienen con la app, como los de español e inglés.
- **La versión web se abre sin conexión.** Cuando hay una versión nueva, Shakes te avisa y espera a que la aceptes.
- **Registro de fallos** en Ajustes › Recuperación. Guarda los últimos 200 fallos en tu equipo, sin tu texto ni tus rutas. Shakes no lo envía.

### Cambiado
- **Plugins se llama «Herramientas».** Cada herramienta tiene un interruptor y ya no se instala. Las tuyas siguen encendidas. Al apagar una, sus datos se quedan en el proyecto.
- **Las herramientas dependen del tipo de obra.** Un poemario no muestra la biblia del mundo ni el árbol genealógico. «Ver todas» las muestra. Cambiar de tipo no borra nada.
- «Diálogo y comillas» ya no es una herramienta. Ahora es la tipografía del idioma, en Ajustes › Escritura. Si la tenías apagada, sigue apagada.
- **Comparar deja marcas en tu texto.** Las diferencias con una versión o con el archivo de un lector son ahora cambios registrados. Un cambio de formato dice cuál es, y un párrafo que cambió de sitio sale como «movido». Una revisión a medias de la 2.x se convierte al abrir el proyecto.
- **Los datos de la escena siguen al cursor**, en la cabecera del capítulo y en el panel Contexto.
- El botón «+» del árbol añade la pieza después de la elegida, no al final.
- «Borrador de historia» ya no es una herramienta. La premisa y los beats están en Estructura, y las ideas en la bandeja de ideas. Sus escenas pendientes pasan a capítulos vacíos al final del libro.
- «Calendario» y «Cronología del mundo» ya no son herramientas. La página Cronología tiene sus datos y sus vistas.
- «Rellenar sinopsis vacías» también rellena las escenas de un capítulo con varias.
- «Notas al margen» ya no es una herramienta. Tus notas pasan a comentarios, en el mismo sitio del texto.
- «Mesa de edición», «Linter de estilo» y «Repeticiones y muletillas» ya no son herramientas. La primera es la Revisión editorial. Las otras dos están en el menú «Resaltar».
- Lo que ignoraste, tus puntos hechos y tus notas de «Mesa de edición» siguen en la revisión. Shakes guarda también los datos originales dentro del proyecto.
- La revisión por pasadas sale de «Cambios» y la hoja de estilo sale de «Historia». Las dos están en «Revisión editorial».
- **La legibilidad puede cambiar al actualizar.** Cada idioma usa su fórmula y su cuenta de sílabas. Un idioma sin fórmula no muestra el dato.
- **El atajo de tachado es Ctrl+Mayús+X.** Ctrl+Mayús+S solo hace «Guardar como».
- Shakes une cada letra con su acento al abrir, importar o pegar. Así la búsqueda y la cuenta ven una sola letra.
- «Tramas», «Inconsistencias» y «Sesión y pomodoro» ya no son herramientas aparte. La primera está en Historia, la segunda en Continuidad y la tercera en la sesión de escritura.
- Las tramas antiguas pasan a Historia al abrir el proyecto. Shakes guarda también los datos originales dentro del proyecto.
- «Resaltar» sustituye a «Sin subrayados».
- Shakes ya no lista ni descarga plugins de GitHub. Aún puedes añadir temas y estructuras desde un archivo.
- La app carga una cuarta parte menos de código al abrir. Cada herramienta se carga solo si está encendida.
- Un comentario queda unido a su texto. Sigue en su sitio si cambias las palabras, también si comentas varios párrafos.
- Exportar, contar palabras y las herramientas usan el texto con los cambios aceptados.
- «Sincronizar con Obsidian» incluye las etiquetas y los campos propios.
- Word, EPUB, HTML, Markdown y PDF conservan el subrayado, el tachado, los enlaces, el código y las listas de varios niveles. En el PDF, un enlace se puede pulsar.
- Lo que Shakes exporta a Word, Markdown, HTML o Fountain vuelve igual. Cada formato tiene límites: Fountain, por ejemplo, no tiene listas ni enlaces.
- Un error del control previo impide crear un EPUB y un PDF/X-4. Los demás formatos avisan y pueden continuar.
- El EPUB lleva partes y capítulos anidados en su índice, sus zonas con nombre y datos de accesibilidad.
- Las notas pueden ir al pie, al final de cada capítulo o al final del libro, también en Word y EPUB.
- Una imagen nueva se guarda con 300 ppp para el ancho de tu página. Antes, el límite era 1600 píxeles.
- El PDF incrusta solo las letras que usa.
- **Interfaz nueva.** Una sola barra sustituye a la cinta y a la barra de iconos. Tiene los menús Archivo, Proyecto y Vista, los modos y el menú Herramientas.
- **La hoja gana espacio.** El título, el estado y las fichas del capítulo están en la hoja y se desplazan con el texto. La fecha y la meta están en «Datos de la escena».
- **Cada módulo tiene la misma cabecera**: dónde estás, título, descripción y acciones. Cada herramienta se abre en su modo.
- El menú Herramientas agrupa las herramientas por su uso, con icono y nombre.
- Los tamaños, colores, botones, menús y avisos son iguales en toda la app y en las herramientas.
- El idioma del texto se cambia en Proyecto › Idioma del texto.
- La barra de estado muestra menos datos. «En este equipo, sin archivo» sustituye al aviso rojo «Sin guardar».
- **La interfaz sencilla muestra tres datos abajo**: si está guardado, las palabras del capítulo y las de hoy.
- La sesión de escritura está en el menú Vista, no en Proyecto.
- Antes de borrar, Shakes dice qué borra y cómo recuperarlo. Si no se puede recuperar, también lo dice.
- Con una pantalla táctil, los botones miden al menos 44 píxeles. Con ratón, al menos 24.
- Con una ventana estrecha, el árbol y los paneles se abren sobre la hoja.
- Seis temas tienen otra luminosidad en algunos colores para que el texto se lea bien. Shakes también actualiza los temas instalados.
- **Las copias diarias tienen límite.** Precaución: Shakes borra las copias que sobran. Conserva las de los últimos 30 días y una por mes de las anteriores. Solo borra copias que creó él. Para guardarlas todas, activa «Conservar todas las copias» en Ajustes › Copias de seguridad.
- «Guardar como» crea un proyecto distinto, con el mismo historial. El original no cambia.
- El historial de versiones ocupa mucho menos: no repite el texto igual.
- Al elegir un capítulo con el teclado, el foco sigue en el árbol. Entrar lo pasa al texto.
- **Escribir en un libro largo es mucho más rápido.** Con 180 000 palabras, cada letra ocupa la app 24 ms en lugar de 117. Con 500 000 palabras, 23 ms en lugar de 234.
- **Cada capítulo conserva su propio deshacer.** Puedes ir a otro capítulo, volver y usar Ctrl+Z. Shakes recuerda los últimos 20 capítulos hasta que cierras el proyecto.
- «Reemplazar todo» se deshace con Ctrl+Z en el capítulo abierto. Para los demás, usa Ctrl+Z en el árbol o la copia previa.
- **El corrector se enciende antes.** El diccionario francés abre en 0,5 s en lugar de 7. El portugués no llegaba a abrirse.
- «Estadísticas» ya no para la ventana. Con 500 000 palabras la paraba más de un segundo.
- **El número de palabras puede cambiar al actualizar.** Una palabra con cursiva en medio cuenta como una. Una raya suelta ya no cuenta. Dos palabras unidas por un espacio de no separación cuentan como dos.

### Corregido
- En el escritorio, el corrector de inglés no podía leer su diccionario y no marcaba nada.
- Al arrancar, la ventana del escritorio salía negra con un rectángulo blanco. Ahora aparece con la primera pantalla lista y con el color del tema.
- En macOS, guardar podía sustituir un archivo de solo lectura. Ahora Shakes avisa y no lo toca.
- El número de resultados y el de reemplazos podían ser distintos si una palabra tenía cursiva en medio. Ahora son iguales. Una nota al pie dentro de la palabra se conserva.
- «Reemplazar» volvía sobre el texto nuevo si contenía lo que buscas. Ahora avanza al resultado siguiente, también en otro capítulo.
- Importar, restaurar o borrar un capítulo contaba como escritura de hoy. Ya no. Un día con más texto borrado que escrito muestra su signo menos.
- La revisión no veía «los niño», «ellos dice» ni «estaban cansado». Ahora consulta un léxico y calla si duda.
- El generador de personajes escribía «conoce a undefined» si el vínculo era con un personaje tuyo. También ponía «hermano de» en la ficha de una mujer, y «profesoro» como oficio. Una madre podía tener casi la edad de su hijo. El de lugares ya no repite el mismo gancho.
- La revisión, la continuidad y las exportaciones paraban la ventana en un libro largo. Ahora se hacen aparte.
- «Guardar como» con el teclado también tachaba el texto elegido.
- Al cerrar un menú, una ventana o un panel, el teclado se quedaba sin sitio. Ahora vuelve a donde estabas.
- Los nombres de las tramas y de las relaciones se leían mal en los temas claros.
- La página era más ancha que una ventana de 375 píxeles si la interfaz estaba al 125 % o más.
- Un fallo de una herramienta ya no para el editor ni cierra su página sin aviso. Solo falla esa herramienta, con los botones «Reintentar» y «Apagar». Tras dos fallos se apaga sola.
- Importar un Word con un párrafo movido lo repetía. Un Word con revisiones aceptaba todo sin aviso.
- Importar un Word de Shakes convertía la portada y los créditos en un capítulo.
- Con la app en inglés, la continuidad, el control previo y los fallos de un archivo salían en español.
- En la página web exportada, los subtítulos pequeños salían como «* * *».
- Una nota al pie larga salía de la página. Ahora continúa en la siguiente.
- Una fila de tabla más alta que la página salía de ella, y las celdas unidas perdían su sitio, también en Markdown y LaTeX.
- Un verso largo salía de la caja.
- Una imagen PNG o WebP podía faltar en el PDF sin aviso.
- Con el registro de cambios activo, abrir un capítulo que termina en una lista añadía un cambio que no hiciste.
- Fountain unía dos versos separados por un salto de línea. Ahora conserva el salto.
- Un aviso breve desaparecía con el siguiente guardado automático. Ahora dura 6 segundos.
- Poner negrita o cursiva en un capítulo largo tardaba unos 200 ms. Ahora solo se revisa el párrafo que cambia.
- Un proyecto nuevo borraba el anterior si no tenía archivo. Lo mismo pasaba al abrir un archivo. Ahora cada proyecto tiene su propio sitio.
- Cerrar o recargar justo después de escribir perdía lo último. Ahora se conserva, también al cerrar la ventana del escritorio.
- Dos pestañas con el mismo proyecto se pisaban. Ahora la segunda solo permite leer.
- Un proyecto que no se podía leer se sustituía por uno vacío. Ahora Shakes muestra una pantalla de recuperación y no lo toca.
- Sin el plugin de notas al margen, el editor borraba esas notas del texto. Ahora siempre se conservan.
- En el escritorio, un fallo al exportar podía dejar el archivo anterior a medias. Ahora toda escritura es atómica.
- Dos proyectos con el mismo título compartían la copia diaria. Ahora cada uno tiene la suya.
- Una ficha dañada dejaba la app en blanco en cada arranque. Ahora Shakes la repara y abre el proyecto.
- Un fallo en una pestaña cerraba toda la app. Ahora las demás pestañas siguen en uso.
- Un nombre con formato dentro no se detectaba como mención.
- Una segunda pregunta de la app sustituía a la primera, y la primera quedaba sin respuesta. Ahora esperan su turno.
- Encender o apagar el corrector borraba el historial de deshacer del capítulo.
- Si borrabas un proyecto justo después de cerrarlo, quedaba guardada la posición del cursor. Ahora no queda nada.
- El temporizador y «Solo avanzar» tapaban la última línea del texto.
- En la vista continua, «Máquina de escribir» dejaba media ventana vacía entre dos capítulos.
- El foco del teclado no se veía en el título del capítulo y podía salir de un diálogo.

### Seguridad
- La app ya no ejecuta código que llega de fuera ni guarda código en el equipo. Las herramientas son parte de la app.
- La política de seguridad del escritorio ya no permite `unsafe-eval` ni el dominio de archivos sueltos de GitHub. Tampoco permite imágenes de internet. La versión web usa la misma política.
- Los paquetes de la app están actualizados. Una vulnerabilidad grave en uno de ellos impide publicar una versión.
- **Diccionarios comprobados.** Shakes descarga una versión exacta de cada diccionario y comprueba su huella. Si no coincide, lo descarta y te avisa.
- **Límites al importar.** Shakes rechaza un archivo de más de 60 MB, o de más de 200 MB descomprimido. También rechaza un `.zip` con más de 5000 entradas o con rutas peligrosas. El aviso dice qué límite pasa.

## [2.1.0] - 2026-12-21
### Añadido
- **Revisión editorial por pasadas** en la pestaña Cambios: estructura, ritmo, estilo y corrección. Cada hallazgo explica la regla y abre el capítulo. Puedes apagar reglas, cambiar su gravedad e ignorar hallazgos.
- **Grafías del proyecto**: indica la forma que evitas y la que prefieres.
- **Continuidad**: Shakes avisa de nombres casi iguales, de objetos en dos lugares el mismo día y de edades que no cuadran con la ficha. Lee edades en cifras y en letra, en español e inglés.
- **Objetos presentes** en los datos de cada escena.
- **Acontecimientos en la línea de tiempo**, en orden cronológico.
- **Perfiles de salida por tipo de obra**: poemario, ensayo, artículo web, diario, epistolario y guion.
- **Importación completa** de Word y Markdown: tablas, imágenes, listas, citas, código y notas. Una vista previa muestra partes, capítulos y avisos antes de importar. Puedes añadir el texto al final del libro.
- Pruebas de regresión para los once tipos de obra.

### Corregido
- La exportación perdía los bloques de código y convertía las listas numeradas en viñetas.
- Algunos caracteres de control rompían los archivos de Word y EPUB.
- Fountain perdía los personajes, las acotaciones y las transiciones de un guion.
- Markdown perdía las citas y pegaba el código a la tabla siguiente.
- Un archivo de proyecto dañado podía cerrar la app.
- Un texto importado que no estaba en UTF-8 salía con caracteres erróneos.
- En una saga, la pestaña Historia marcaba como borradas las escenas de los otros libros.
- LaTeX perdía cursivas, negritas, listas, citas, código, tablas, saltos de verso y elementos de guion. También usaba siempre el español como idioma.
- El PDF de un libro de 180 000 palabras tarda menos de la mitad.
- La barra de estado se salía de la pantalla en ventanas de menos de 1150 px.
- El aviso de cambio externo salía aunque solo cambiara la fecha del archivo. Ahora decide el contenido. También detecta un cambio hecho entre abrir y guardar por primera vez.

### Seguridad
- La importación rechaza documentos de más de 60 MB, comprimidos o descomprimidos.
- El modelo de amenazas describe el estado actual.

## [2.0.0] - 2026-12-20
Versión de consolidación. Reúne las etapas 1.5 a 1.9: base segura del formato, experiencia de escritura, inteligencia narrativa, estudio creativo y editorial, y estudio de publicación.

### Añadido
- Documento del formato `.shks` 2.x: `docs/formato-shks.md`.
- Guía de recuperación, migración y solución de problemas: `docs/recuperacion.md`.
- Prueba de flujo de punta a punta (crear, escribir, guardar, reabrir, revisar, exportar) que corre sin pantalla.

### Migración y compatibilidad
- Shakes 2.0 abre archivos 1.x y guarda una copia del original antes de reescribirlos.
- Shakes 1.x no abre archivos 2.x. Si necesitas volver, exporta antes tu texto.
- Un archivo de un esquema más nuevo no se abre ni se reescribe.
- Los plugins solo cargan si su código coincide con el sello SHA-256 de la app.

## [1.9.0] - 2026-12-20
### Añadido
- **Perfiles de salida**: cuatro de fábrica (novela impresa, novela comercial, manuscrito para editorial, libro electrónico) y los tuyos. Salen en Ctrl+K. «Guardar perfil de salida…» guarda el tuyo.
- **Control previo**: antes de exportar, Shakes avisa de obra sin texto, capítulos sin título o vacíos, falta de título o autor, EPUB sin portada e imágenes sin texto alternativo.
- **Validación de archivos**: EPUB, Word y PDF se comprueban antes de guardarse. Si fallan, no se escribe nada y el proyecto no cambia. El aviso dice qué falló.
- Pruebas automáticas que exportan un libro y un guion a EPUB y Word y validan la estructura.

## [1.8.0] - 2026-12-20
### Añadido
- **Jardín de ideas**: cada idea crece (semilla, brote, lista), se enlaza con otras y se convierte en capítulo o ficha sin copiar el texto.
- **Ejercicios de escritura** distintos para cada formato. Si la escena tiene objetivo, conflicto o resultado, algunos ejercicios los usan.
- **Hoja de estilo** en la pestaña Historia: nombres, apodos y palabras inventadas que el corrector no marca.
- Un comentario cuyo texto citado ya no está en el capítulo se conserva y muestra un aviso. No se borra solo.
- Ajustes apaga por separado los subrayados de repeticiones, muletillas y estilo.

## [1.7.0] - 2026-12-20
### Añadido
- **Datos de la escena**: punto de vista, lugar, personajes presentes, objetivo, conflicto, resultado y notas privadas. Todo es opcional y va plegado.
- **Menciones con confirmación**: si dos fichas comparten un nombre o apodo, Shakes pide confirmar la mención en el panel de contexto. No asigna nada por su cuenta.
- Todas las fichas admiten apodos. Las fichas de lugar, objeto y facción tienen una plantilla de notas.
- **Pestaña Historia**: tramas con beats ligados a escenas, acontecimientos con fichas y fecha, y la matriz «quién sabe qué».
- **Continuidad**: reglas que avisan de posibles inconsistencias (ficha borrada, personaje en dos lugares el mismo día, personaje que sabe algo antes de que ocurra, trama abierta sin actividad). Cada aviso enlaza a su evidencia y se puede resolver, posponer o ignorar. El análisis no frena la escritura.

## [1.6.0] - 2026-12-19
### Añadido
- **Espacios de trabajo**: Concentración, Borrador, Consulta y Revisión. Se cambian desde la barra de estado o con Ctrl+K.
- **Panel contextual** en Consulta: muestra el resumen de la escena y las fichas que nombra. No toma el foco del editor.
- **Bandeja de ideas**: Ctrl+Shift+I captura una idea desde cualquier espacio. Enter la guarda y devuelve el foco al texto.
- **Sesiones de escritura**: inicia y termina una sesión desde la barra de estado. La meta de palabras es opcional. Sin rachas ni avisos.
- Shakes recuerda el cursor de cada capítulo y el espacio de trabajo. La posición no cuenta como cambio del archivo.
- Botones para mostrar u ocultar el árbol y el panel de contexto. Ajustes cambia el ancho del árbol.
- **Accesibilidad**: el editor tiene rol y etiqueta, los avisos de estado se anuncian, y un enlace «Saltar al texto» lleva el foco al editor. Se respeta prefers-reduced-motion.
- Pantalla de trabajo adaptada a móvil y tableta estrecha (menos de 700 px).

## [1.5.0] - 2026-12-19
### Añadido
- **Formato de archivo 2.x**: el archivo `.shks` lleva un identificador de proyecto y un número de revisión. Shakes lee los archivos 1.x y los convierte al abrirlos. Antes de convertir, guarda una copia del original (`.1.x.bak` junto al archivo y una copia interna).
- **Escritura atómica** en la app de escritorio: Shakes escribe un archivo temporal y lo renombra. Un fallo a mitad de escritura ya no deja el archivo roto.
- **Retención de versiones**: las copias automáticas se reducen a 20 recientes, una por día (14 días), una por semana (8 semanas) y una por mes (6 meses). Las copias manuales no se borran.
- Si el proyecto guardado en el navegador está dañado, Shakes guarda una copia de rescate antes de crear uno vacío.
### Cambiado
- Las versiones salen del archivo `.shks` y van a un almacén aparte (IndexedDB). Las copias diarias y las descargas sí las incluyen.
- El autoguardado espera como máximo 3 segundos desde el primer cambio sin guardar.
### Seguridad
- La app de escritorio usa una política CSP.
- El alcance del sistema de archivos se limita a lo que el usuario elige en un diálogo. Una lista de rutas prohibidas protege carpetas sensibles.
- Shakes ejecuta solo el código de plugins que coincide con su sello SHA-256. Un plugin nuevo necesita una versión nueva de la app.

## [1.4.0] - 2026-12-17
### Añadido
- Plugin **Generador de lugares infinitos**: crea lugares sin fin. Cada lugar contiene otros lugares y cada uno se explora de nuevo. Opciones: época, cultura, tipo, tono y clima. Cada lugar trae gente, gancho, rumor y secreto. Guarda las fichas enlazadas.
- Plugin **Generador de personajes infinitos**: crea personajes al azar o con los datos que fije el autor (papel, género, edad, oficio, nombre). Bloquea un campo para conservarlo. Crea familias, parejas y bandas con relaciones en los dos sentidos.
- Plugin **Chat Stories**: escribe un chat como un guion («Ana: hola») y ve las burbujas en un teléfono. Tres estilos, notas de tiempo, fotos y varios chats por libro. Exporta una página HTML con «escribiendo…».
- **Creador de idiomas 2.1.0**: nueva pestaña «Paso a paso» con seis pasos (sonido, largo de las palabras, orden, letras, palabras esenciales y prueba). Los pasos de gramática y letras se completan solos.
- **Relaciones recíprocas**: una relación se guarda en las dos fichas. Si A es amiga de B, B es amiga de A. Si A es padre de B, B es hijo o hija de A. El selector ofrece relaciones listas (amistad, pareja, familia, mentor…) y «Otra…».
- Campo **Género** en la ficha de personaje, para escribir «hijo» o «hija», «novio» o «novia».
- Documentación: flujo de trabajo con GitHub en `docs/flujo-github.md` y plantilla de pull request.
### Cambiado
- La app de escritorio abre con la ventana maximizada.
- Los proyectos antiguos completan solos las relaciones que estaban en un solo lado.
- El CI también compila las ramas `develop`.
- La release y la web se publican desde `develop`: no hace falta pasar por `master`.
- `develop` es la rama por defecto y tiene reglas: pull request y checks `windows` y `macos` obligatorios.
- README con una demo de dos minutos.

## [1.3.0] - 2026-12-16
### Añadido
- Plugin **Biblia del mundo**: el wiki de tu mundo en 11 áreas (geografía, historia, religión, gobierno, economía, sociedad, lengua y arte, tecnología, especies, magia y conflictos) con 62 preguntas guía y entradas propias; se guarda como Markdown. Común a toda la saga.
- Plugin **Cronología del mundo**: hechos con año (también negativo) agrupados en eras, calendario propio («a. F.», «d. F.»), fichas vinculadas y exportación a Markdown.
- Plugin **Entrevista de personaje**: 27 preguntas en seis bloques (pasado, deseos y miedos, día a día, voz, relaciones, secretos); las respuestas pasan a las notas de la ficha.
- Plugin **Emociones y sentidos**: señales del cuerpo, gestos y sensaciones de 16 emociones, cómo se ven al crecer y palabras para los cinco sentidos; clic para copiar.
- **9 estructuras nuevas**: Círculo de la historia (Dan Harmon), Pirámide de Freytag, Cinco actos, Kishōtenketsu, Curva de Fichte, Viaje de la heroína, Romance, Misterio acogedor y Tragedia.
- **7 plantillas de escena** nuevas: escena (objetivo, conflicto, desastre), secuela, diálogo con subtexto, acción, revelación, primer capítulo y romance.
- **8 temas nuevos**: Océano, Musgo, Lavanda, Sakura (Naturaleza) y Pergamino, Grafito, Neón, Café (Atmósferas).
- Web: página **Plugins** que explica cada plugin, estructura, plantilla y tema (dónde aparece y cómo se usa).
### Corregido
- **Reemplazar** en todo el libro: ahora encuentra texto con `&`, `<` o `>` (el panel Buscar sí lo encontraba) y un reemplazo con esos caracteres ya no rompe el HTML del capítulo.
- **Abrir otro archivo** cuando el actual no se pudo guardar (error de escritura): antes se abría el otro sin avisar y lo último escrito se perdía; ahora pregunta si abrirlo de todos modos.
- **Guardar como…** y la descarga del `.shks`: el título con `:` o `?` ya no da un nombre de archivo inválido, y la descarga ya no se cancela en Firefox y Safari (se revocaba el enlace antes de empezar).
- Importar Markdown: el nivel del título se calcula por el número de `#` (con un tabulador tras el `#` salía mal).
- Textos fijos en español que no se traducían en inglés: «Mi historia», «Libro 1», «Mi saga», «Antes de restaurar», «de Autor» en la portada y «Capítulo 1» al importar.


## [1.2.0] - 2026-12-04
### Añadido
- **Interfaz sencilla**, la de quien empieza: Manuscrito, Fichas, Corcho y Estadísticas, sin cinta ni barra de herramientas. «Todas las herramientas» muestra el resto y Ajustes › General › Interfaz sencilla lo vuelve a esconder. Quien ya usaba Shakes sigue con la interfaz completa. Recorrido corto de 9 paradas para este modo.
- **Constancia** en Estadísticas: racha de días escribiendo (o llegando a la meta diaria), mejor racha, calendario de palabras de las últimas 18 semanas, fecha límite con las palabras que tocan al día y días libres que no rompen la racha. La racha también sale en la barra de estado.
- **Lectura cómoda** en Ajustes › Escritura: letras Atkinson Hyperlegible y OpenDyslexic, interlineado, espacio entre letras y «Foco en el párrafo», que atenúa todo menos el párrafo en que escribes.
- **Lectores beta** en la pestaña Cambios: crea una copia del libro en un solo `.html` que se abre en cualquier navegador. Los lectores reaccionan a frases (me gusta, confuso, aburrido), comentan cada capítulo y marcan dónde dejaron de leer; devuelven un `.json`. Shakes junta las respuestas de todos, con un resumen por capítulo y filtro por lector.
- **Versión web instalable y sin conexión**: se puede instalar como app desde el navegador y sigue funcionando sin red.
- Plugin **Registro de envíos**: a qué agentes, editoriales, revistas o concursos mandaste la obra, en qué quedó cada envío y cuáles pasaron el plazo sin respuesta; exporta a `.csv`.
- Plugin **Publicar por entregas**: copia cada capítulo listo para Wattpad, AO3, Royal Road, foros (BBCode) o Markdown, marca lo publicado y calcula las semanas de reserva.
- Plugin **Registro del proceso**: anota cuánto tecleas, pegas y borras cada día y guarda un informe con la huella SHA-256 del texto. No prueba autoría ni detecta IA.
- Plugin **Solo avanzar**: mientras está activo no se puede borrar, para sacar el primer borrador entero.
### Quitado
- Plugin **Lectura en voz alta**: se desinstala solo al actualizar.





## [1.1.0] - 2026-12-04


### Añadido


- **Versión para Mac** (`.dmg` universal: Intel y Apple Silicon), compilada en GitHub Actions. El actualizador y la web ofrecen a cada sistema su instalador.


- **Análisis en VirusTotal** de cada instalador antes de publicar la release. Bloquea con 3 o más detecciones con firma concreta; las de aprendizaje automático solo se avisan. Los informes van en las notas.
- **Firma del instalador de Windows** con SignPath Foundation (gratis para código abierto), preparada en el CI: se activa al configurar SignPath (`docs/firma.md`). Política de firma de código en el README y la web.


- **Versión web**: Shakes se puede usar en el navegador sin instalar nada, en https://iamjuaness.github.io/Shakes/app/ (se publica con GitHub Pages en cada push a `master`).

- **Release automática**: al subir a `master` una versión de `package.json` sin etiqueta, el CI crea la etiqueta y publica la release.


### Cambiado


- **Pantalla de inicio** al estilo de Word: Inicio (tipos de obra + recientes), Nuevo, Abrir y Ajustes en una barra lateral.


- **Crear es inmediato**: elige un tipo de obra y empieza a escribir; el nombre y la carpeta se eligen al guardar (Ctrl+S). El libro toma el nombre del archivo.


- **Abrir** unificado: proyectos y carpetas recientes en pestañas, más «Examinar…». Una carpeta reciente muestra los proyectos que contiene.


- **Ajustes** por secciones, cada opción con su explicación; **Actualizaciones** con sección propia y acceso directo en la pantalla de inicio.


- **Buscar** en un panel lateral (Ctrl+F, Ctrl+H para reemplazar): resultados de todo el libro, coincidencias resaltadas en el texto, Intro/Shift+Intro para saltar, mayúsculas y palabra completa.


- Mesa de edición: el «Plan de edición» pasa a **Revisión paso a paso**, con progreso, la pasada que toca abierta y enlaces a sus herramientas.


- Paleta de colores nueva (tinta violeta y coral).


- **Logo nuevo**: una pluma que acaba de escribir una «S» caligráfica, con los colores de la nueva paleta (`assets/logo.svg`; iconos regenerados con `tauri icon`).


- **Recorrido de bienvenida** más completo: 17 paradas que explican qué se puede hacer en cada zona y cómo, paso a paso; cambia solo a la pestaña que explica.


- **Repeticiones y muletillas 1.3.0**: los sinónimos salen de un tesauro de unas 21.000 palabras (OpenThesaurus, LGPL) además de la lista propia. Se ordenan según la frase: «abrió los ojos» propone «entreabrió» y «abrió la carta» propone «rasgó». Concuerdan con el artículo y el sustantivo («la cara» → «faz»; «una casa enorme» → «gigantesca»). Se quitan los que romperían la frase, como «lo fijó la vista en».


### Arreglado


- El tema «Según el sistema» se aplica al abrir y cambia en vivo; cambiar el tema desde la pantalla de inicio ya funciona.


### Quitado


- Conexión con LanguageTool en la Mesa de edición.





## [1.0.0] - 2026-11-27


### Añadido


- Pestaña **Cambios**: revisa cambio a cambio lo que envía un lector (`.shks`, `.docx`, `.md`) o lo que cambió desde una versión; comentarios sobre el texto, incluidos los de Word.


- **Mesa de edición**: concordancia, tildes diacríticas, leísmo y laísmo; saltos de punto de vista y de tiempo; voz de cada personaje; reglas para inglés; conexión con LanguageTool instalado en tu equipo.


- **Notas al pie, imágenes y tablas** en el texto, en el PDF, Word y EPUB.


- Maquetar: **cubierta completa** con lomo calculado, **fuentes propias** (`.ttf`), interletraje, ligaduras, guiones en más idiomas, griego y cirílico.


- Word y EPUB llevan los mismos preliminares que el PDF.


- Cuatro modos (**Planificar, Escribir, Editar, Publicar**), pestaña **Guía** y recorrido de la primera vez.


- **Vista continua** de capítulos y **editor dividido**.


- **Copias diarias** en una carpeta aparte y aviso si el archivo cambió en otro equipo (no se pisa).


- Paneles de los plugins en inglés.


- Actualizador firmado: las versiones nuevas se instalan desde la app. Desde la 0.9.0 o anterior hay que actualizar a mano una última vez.


- Pruebas de interfaz; `npm test` ejecuta todas.


- Pestaña **Maquetar**: el libro compuesto en páginas con vista previa. Formatos (5 × 8", 5,5 × 8,5", 6 × 9", bolsillo, A5 y manuscrito editorial), márgenes enfrentados, tres tipografías libres incrustadas, justificado con guiones en español, viudas y huérfanas, capitulares, cabeceras y folios, anteportada, portada, créditos, dedicatoria, epígrafe, índice, agradecimientos y biografía. Avisa de problemas de imprenta y calcula el lomo.


- Plugin **Mesa de edición**: informe por capítulo, correcciones de todo el libro (ortotipografía, gramática, estilo, narrativa y repeticiones), correcciones seguras en bloque con copia previa y plan de seis pasadas.


- Plugin **Lectura en voz alta** desde el cursor.


- Plugin **Kit de publicación**: logline, sinopsis, contraportada, carta a editoriales y lista de tareas.


- Paleta de acciones (**Ctrl+K**) para ir a cualquier pestaña, capítulo, ficha o acción.


### Corregido


- El PDF ya no incluye fecha, título ni dirección del navegador: lo genera Shakes y se guarda directamente.


- El EPUB lleva el idioma de la obra, hoja de estilo y un archivo por capítulo.


### Eliminado


- Plugin «Manuscrito para editoriales»: ahora es un formato de la pestaña Maquetar.


- Plugin **Creador de idiomas**: un idioma completo a partir del idioma del libro (una palabra para cada palabra de su diccionario), sonidos y estilos de partida, gramática con plurales, tiempos y personas, traductor que conjuga y reordena (español e inglés), letras propias dibujables, dialectos por cambios de sonido y cultura.


- Plugin **Sistemas de magia**: modo sencillo y complejo, escala de magia blanda a dura, reglas, escuelas, hechizos, rangos, personajes usuarios, avisos de coherencia e ideas al azar.


### Cambiado


- Las fichas se listan agrupadas por tipo (Personajes, Lugares, Objetos, Facciones).


- Mapa de relaciones: orden automático que separa los grupos y evita cruces, líneas curvas, un color por tipo de relación (dos relaciones entre las mismas fichas se ven por separado), resaltado al pasar el cursor y botón «Reordenar».


- La pestaña «Mapa» pasa a llamarse «Conexiones» (mapa de conexiones entre personajes). Se puede acercar, alejar y desplazar, y las fichas con más conexiones se ven más grandes.


- En el mapa de conexiones cada tipo de ficha tiene su icono: persona, casa (lugar), cubo (objeto) y escudo (facción).


- Todas las exportaciones, incluidas las de los plugins, están en Archivo › Exportar a.


- Las herramientas de los plugins pasan a una barra vertical a la derecha, cada una con su icono. Desaparecen los menús «Herramientas ▾» y «Más ▾»; Plugins es una pestaña. Las que solo actúan mientras escribes no salen en la barra.


- Importar (Markdown, texto y Word) y exportar a HTML, LaTeX y Fountain vienen en la app, en Archivo; los plugins «Importar» y «Exportar extra» desaparecen.


- Árbol genealógico rehecho: iconos de persona, generaciones ordenadas (abuelos, padres, hijos), parejas juntas, hijos bajo sus padres, familias separadas en recuadros y zoom.


- El árbol genealógico admite bucles (viajes en el tiempo): la relación que cierra el bucle se dibuja aparte, en rojo punteado y marcada como «paradoja».


- **Arcos de personaje** rehecho: tipo de arco, mentira, defecto y arco de la ficha, seis momentos clave con capítulo, nota y estado, curva de cambio, presencia por capítulo y avisos.


- **Tramas** rehecho: línea de tiempo con un carril por trama y zoom, descripción, tipo y personajes, nota y fase en cada capítulo, avisos de tramas abandonadas o sin resolver y confirmación al borrar. Se conservan las marcas anteriores.





## [0.9.0] - 2026-11-27


### Añadido


- Plugin **Creador de idiomas**: un idioma completo a partir del idioma del libro (una palabra para cada palabra de su diccionario), sonidos y estilos de partida, gramática con plurales, tiempos y personas, traductor que conjuga y reordena (español e inglés), letras propias dibujables, dialectos por cambios de sonido y cultura.


- Plugin **Sistemas de magia**: modo sencillo y complejo, escala de magia blanda a dura, reglas, escuelas, hechizos, rangos, personajes usuarios, avisos de coherencia e ideas al azar.


### Cambiado


- Las fichas se listan agrupadas por tipo (Personajes, Lugares, Objetos, Facciones).


- Mapa de relaciones: orden automático que separa los grupos y evita cruces, líneas curvas, un color por tipo de relación (dos relaciones entre las mismas fichas se ven por separado), resaltado al pasar el cursor y botón «Reordenar».


- La pestaña «Mapa» pasa a llamarse «Conexiones» (mapa de conexiones entre personajes). Se puede acercar, alejar y desplazar, y las fichas con más conexiones se ven más grandes.


- En el mapa de conexiones cada tipo de ficha tiene su icono: persona, casa (lugar), cubo (objeto) y escudo (facción).


- Todas las exportaciones, incluidas las de los plugins, están en Archivo › Exportar a.


- Las herramientas de los plugins pasan a una barra vertical a la derecha, cada una con su icono. Desaparecen los menús «Herramientas ▾» y «Más ▾»; Plugins es una pestaña. Las que solo actúan mientras escribes no salen en la barra.


- Importar (Markdown, texto y Word) y exportar a HTML, LaTeX y Fountain vienen en la app, en Archivo; los plugins «Importar» y «Exportar extra» desaparecen.


- Árbol genealógico rehecho: iconos de persona, generaciones ordenadas (abuelos, padres, hijos), parejas juntas, hijos bajo sus padres, familias separadas en recuadros y zoom.


- El árbol genealógico admite bucles (viajes en el tiempo): la relación que cierra el bucle se dibuja aparte, en rojo punteado y marcada como «paradoja».


- **Arcos de personaje** rehecho: tipo de arco, mentira, defecto y arco de la ficha, seis momentos clave con capítulo, nota y estado, curva de cambio, presencia por capítulo y avisos.


- **Tramas** rehecho: línea de tiempo con un carril por trama y zoom, descripción, tipo y personajes, nota y fase en cada capítulo, avisos de tramas abandonadas o sin resolver y confirmación al borrar. Se conservan las marcas anteriores.





## [0.8.0] - 2026-11-26


### Añadido


- **Web de Shakes** (`docs/`, GitHub Pages): descarga de la última versión directamente desde las releases y tutoriales de uso (primer proyecto, escribir cómodo, corrector, fichas, Taller creativo, guiones, exportar, atajos y problemas frecuentes).


- **Para cualquier tipo de escrito**: al crear un proyecto se elige novela, cuento, poemario (Intro = verso, Intro dos veces = estrofa), ensayo / no ficción, artículos / blog, diario (cada entrada con la fecha), novela epistolar, guion de cine, teatro, cómic / novela gráfica o radio / pódcast. Cada tipo llama a sus piezas por su nombre (poema, entrada, carta, página…) y se puede cambiar en los datos de la obra.


- **Guion para teatro, cómic y radio**: elementos propios (acotación y aparte; viñeta, descripción, cartela y onomatopeya; voz, sonido y música), con su formato en el editor y en el PDF.


- **Taller creativo** (se instala solo): personajes completos creados de acuerdo a tu historia —nombre de la cultura y época elegidas, edad según su papel, oficio de ese mundo, virtudes, defecto, herida, mentira, arco, deseo, miedo, secreto, voz, rasgo físico y su relación con tu protagonista—, más lugares, objetos, conflictos con tus personajes, giros de trama, «¿y si…?», títulos, «Estoy atascado» con ejercicios y sprints de escritura. Lo generado sale en el idioma del libro.


- **Nombres de 62 culturas y 8 épocas** (Antigüedad, Edad Media, siglos XVI–XVIII, XIX, XX, actualidad, fantasía y ciencia ficción), por género y con las costumbres de cada una: dos apellidos, patronímicos nórdicos, apellido delante en Asia oriental y Hungría, apellidos eslavos en femenino, «ibn/bint», «hijo de»… Incluye pueblos originarios de América (mexica, maya, inca, mapuche, guaraní) y nombres inventados para fantasía y ciencia ficción.


- **Escritorio**: abrir, guardar, elegir carpeta y exportar usan los diálogos y archivos nativos del sistema (sin permisos «de sitio web» ni diálogos minimizados); las carpetas elegidas se recuerdan entre sesiones. Exportar pregunta dónde guardar.


- PDF del guion generado por Shakes, sin pasar por el diálogo de impresión: sin fecha ni URL del navegador; Courier 12, negrita y cursiva, diálogos partidos con (MÁS) / (CONT.).


- **Corrector ortográfico en el idioma de cada libro**, no en el de la interfaz: se elige al crear el proyecto o en la barra de estado. Unos 90 idiomas (Hunspell); español e inglés vienen incluidos y los demás se descargan una vez y quedan guardados. Se puede apagar en Ajustes. Sustituye a los plugins `ortografia-es`/`ortografia-en`, que se quitan solos.


- **Plugin Guion** (se instala solo al abrir un guion): proyecto nuevo «Guion» con escenas (y actos opcionales); elementos de guion (encabezado, acción, personaje, acotación, diálogo, transición) con Tab/Mayús+Tab e Intro; «INT.»/«EXT.» y «CORTE A:» se reconocen solos; la escena toma el nombre de su encabezado; desglose de escenas y reparto con minutos aproximados; exportación a Fountain y a PDF con formato de industria.


- Guion con el formato profesional: Courier 12 sencillo (1 página ≈ 1 minuto), márgenes de 1" (izquierdo 1,5"), papel Carta o A4 (se propone según el idioma), sangrías de personaje (9,65 cm), diálogo (6,6 cm, 35 caracteres de ancho) y acotación (8,26 cm), transiciones a la derecha, sin justificar, encabezados en mayúsculas sin negrita, negrita permitida en la acción, portada sin número y páginas numeradas arriba a la derecha («2.»). Word y EPUB también salen con formato de guion.


- Guion: autocompletar personajes (los que ya hablan y las fichas): «AN» + Intro = ANA. Aviso de encabezados incompletos (INT./EXT. LUGAR - DÍA/NOCHE) en el editor y en el desglose. Reconoce «fundido a negro», «corte a», «dissolve to»…


- Botón «⁂» de cambio de escena dentro de un capítulo (se exporta como «* * *»).


- «Sin subrayados»: escribir sin ver correcciones de ortografía, estilo ni repeticiones, y revisar después.


- Ajustes de escritura: tamaño del texto y ancho de la columna.


- El título del capítulo o escena se cambia escribiendo directamente en la barra superior.


### Cambiado


- **Los libros se escriben por capítulos** (agrupados en partes si se quiere); las escenas quedan para los guiones. Los proyectos antiguos se convierten al abrirlos: las escenas de cada capítulo se unen en él, separadas con «* * *», y antes se guarda una copia en Versiones.


- Al abrir un proyecto se vuelve a lo último que se estaba escribiendo, no al primer capítulo.


- Los plugins incluidos en la app se actualizan solos cuando la app trae una versión más nueva.


- El corrector trabaja en un hilo aparte (Web Worker): cargar un diccionario o pedir sugerencias ya no congela la app.


- Linter de estilo, repeticiones y diálogo automático solo se activan si el libro está en español; las estadísticas ocultan adverbios en -mente y legibilidad INFLESZ en otros idiomas.


- Los subrayados (ortografía, estilo, repeticiones) solo se recalculan en el párrafo que cambia: escribir en capítulos largos ya no se ralentiza.


### Arreglado


- Pérdida de datos: «Nuevo» y luego «Volver al proyecto» recuperaba el proyecto tal como estaba al abrirlo y el autoguardado pisaba el archivo con esa copia vieja.


- «Cerrar proyecto» sin archivo (solo en el navegador) lo borraba sin avisar: ahora ofrece Guardar como….


- Abrir otro archivo perdía lo escrito en el último medio segundo.


- Instalar un plugin con extensiones de editor no tenía efecto hasta cambiar de capítulo.


- El corrector del navegador subrayaba a la vez que el de Shakes (y en el idioma del sistema).


- Fichas automáticas abría una ventana a mitad de frase que se quedaba con el Intro y creaba la ficha sin querer: ahora es un aviso discreto que no quita el teclado. Ya no propone palabras EN MAYÚSCULAS (sonidos, siglas, encabezados de guion) como nombres.


- PDF del guion: la portada desbordaba y dejaba una página en blanco.


- Las exportaciones avisan de dónde se guardó el archivo (antes caían en Descargas sin decir nada); el PDF recuerda desmarcar «Encabezados y pies de página» del diálogo de impresión.


- En un guion, «Exportar Fountain» de Exportar extra remite a «Exportar guion (Fountain)…», que sí conserva los elementos de guion.





## [0.7.0] - 2026-11-21


### Añadido


- **Plugins con código instalables sin actualizar la app**, como las extensiones de VS Code: un `plugin.json` con `"main"` apunta a un `.js` que Shakes descarga al instalar y guarda con el plugin. Pide confirmación porque ejecuta código. Todas las herramientas pasan a este sistema (menos Ortografía, que lleva diccionarios) y las instalaciones existentes se migran solas. Nuevo plugin: **Borrador de historia** (premisa, lluvia de ideas, beats por plantilla y tablero de escenas que pasan al manuscrito).


### Cambiado


- Las herramientas (menos Ortografía) ya no van compiladas en la app: son plugins externos (`main.js`) y las instalaciones existentes se migran solas al abrir. Para publicar un plugin nuevo basta subir `plugins/` a GitHub: `npm run plugins` genera el `main.js`.





## [0.6.0] - 2026-11-17


### Añadido


- **Fichas de personaje** con estructura propia: apodos o nombres cortos, edad, ocupación, origen, virtudes, defecto central, trasfondo, mentira que se cree, arco de cambio y rasgo inspirador. Los apodos solo aparecen en personajes; las notas antiguas se conservan. Obsidian-sync vuelca estos campos.


- **Estado de escena** (borrador / revisada / final) con punto de color en el árbol y etiqueta en el corcho.


- Idiomas: interfaz en español e inglés, con selector en Ajustes (por defecto, el del sistema).


- Pestaña y pantalla de **Ajustes**: idioma, tema (sistema/claro/oscuro), carpeta predeterminada de proyectos nuevos, intervalo de copia automática y búsqueda de actualizaciones.


- **Actualizador**: al abrir, Shakes consulta la última release de GitHub; si hay una más nueva avisa arriba con el botón «Actualizar» (descarga el instalador) y muestra las novedades.


- Este changelog, visible desde Ajustes.


- Plugins `ortografia-es` y `ortografia-en` (subrayado, sugerencias y diccionario propio).


- Atajos: `Esc` sale del modo concentración, `Ctrl+,` abre Ajustes.


### Cambiado


- Barra superior: menú **Archivo** (Nuevo, Abrir, Guardar, Guardar como, Exportar, Cerrar) con atajos `Ctrl+N/O/S/Shift+S`; la cinta cabe en una fila; los plugins con panel van en «Más ▾»; «Estilo» pasa a «Estadísticas».


- Fecha, estado y meta de la escena con etiqueta visible; metas del libro y diaria con campo numérico en vez de diálogo.


- Tipos de ficha guardados como ids (`character`, `place`…); los proyectos antiguos se migran solos.


- Código: E/S de archivos en `fileio.ts`, exportación en `exporting.ts`, barra en `Ribbon.tsx`, contrato de plugins en `src/pluginApi.ts` (con `host.t` para traducir); el CI corre todos los tests.


- El tema claro/oscuro ahora se recuerda entre sesiones.


- Estructuras integradas (Tres actos, Viaje del héroe…) y títulos por defecto en el idioma elegido.


### Corregido


- Al eliminar una ficha se guarda antes una copia y se quitan las relaciones que apuntaban a ella.





## [0.5.0]


- Apodos en las fichas, «Abrir carpeta…» y exportar sin nombres de escena.





## [0.4.0]


- Plugin `notas-laterales` con markdown.





## [0.3.0]


- Sagas y universos, sustitutos en un clic en el linter, pantalla de inicio estilo Word y raíz borrable.





## [0.2.0]


- Sistema de plugins, proyecto nuevo con carpeta y catálogo en GitHub.





## [0.1.0]


- Shakes v1 y v2: editor, árbol, fichas, línea de tiempo, mapa, estilo, versiones y exportación (Word, EPUB, PDF, Markdown).


