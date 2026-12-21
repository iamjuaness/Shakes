# Changelog / Novedades





Formato basado en [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/). Cada release de GitHub usa la sección de su versión.





## [Sin publicar]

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
- Documento del formato `.shks` 2.x: `docs/formato-shks-2x.md`.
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


