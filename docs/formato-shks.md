# Formato de proyecto (`.shks`)

**Precaución.** Shakes 2.x no abre un archivo del esquema 3. Conserva la copia que Shakes crea antes de convertir un proyecto.

Este documento describe los dos esquemas del archivo `.shks`. Shakes 2.x escribe el esquema 2. Shakes 3 escribe el esquema 3.
Fuente: `src/core/format/migrar.ts` y `src/core/format/archivo.ts`.

## Regla básica

El archivo es JSON en UTF-8. Shakes lee y escribe el archivo entero. En el escritorio, el historial de versiones va en otro archivo. Ver «Historial».

## Campos de primer nivel

| Campo | Tipo | Significado |
|---|---|---|
| `format` | `"shakes-project"` | Identifica el archivo. |
| `schemaVersion` | número | Versión del esquema: 2 o 3. |
| `appVersion` | texto | Versión de Shakes que escribió el archivo. |
| `projectId` | texto | Identidad estable del proyecto. No cambia al guardar. |
| `revision` | número | Sube en cada guardado. Detecta escrituras cruzadas. |
| `savedAt` | texto ISO | Fecha UTC del último guardado. |
| `suma` | texto | SHA-256 del texto JSON de `book`. Si falta, el archivo se abre igual. Desde la 3.0. |
| `book` | nodo | Raíz de la obra. Ver «Nodos». |
| `cards` | lista | Fichas del mundo (personaje, lugar, objeto, facción). Ver «Fichas». |
| `goal`, `dailyGoal` | número | Metas de palabras. |
| `log` | objeto | Palabras escritas por día. |
| `ext` | objeto | Datos de herramientas y de la app, por nombre. |
| `lang`, `last` | texto | Idioma de la obra y última pieza abierta. |
| `extensions` | objeto | Lo que esta versión no conoce, por espacio de nombres. |

## Nodos

Cada nodo tiene `id`, `kind`, `title` y `children`. Los capítulos y las escenas llevan `content` (HTML).
Campos opcionales en los dos esquemas: `summary`, `goal`, `status` y `meta`.
`meta` guarda los datos de la obra: `author`, `year`, `blurb`, `cover`, `isbn`, `editorial`, `coleccion`, `numero`, `materias`, `derechos`, `colaboradores` y `reparto`. Los ocho últimos llegan en la 3.0.
`meta.reparto` es la descripción de cada personaje de un guion: `{ "ANA": "la farera" }`.
Las referencias a fichas usan el `id` de la ficha, nunca el nombre.

| Dato | Esquema 2 | Esquema 3 |
|---|---|---|
| Datos de la escena | `escena`, uno por capítulo | `escenas`, un objeto por `id` de escena |
| Fecha | `date`, texto libre | `escenas[id].fecha` |
| Primera escena | No tiene `id` | Usa el `id` del capítulo, o el de `inicial` si existe |

Cada entrada de `escenas` puede tener `titulo`, `resumen`, `estado`, `meta`, `fecha`, `pov`, `lugar`, `presentes`, `objetivo`, `conflicto`, `resultado` y `notas`.
Una carta puede tener también `remite` y `destinatario` (fichas) y `responde` (el `id` de otra carta). La fecha de una entrada de diario es `escenas[id].fecha`.

## Escenas

Un capítulo es un solo texto. Cada separador `<hr data-escena="id">` empieza la escena con ese `id`. Fuente: `src/tramos.ts`.
La migración da a cada separador el `id` `<id del capítulo>~<número>`. Dos migraciones del mismo archivo dan los mismos `id`.

## Fechas

Una fecha es `{ año, mes, dia, hora }`. Solo `año` es obligatorio, y puede ser negativo. `hora` es texto, como «05:30». Fuente: `src/fecha.ts`.

## Marcas del texto (esquema 3)

| Marca | Significado |
|---|---|
| `<span data-c="id">` | Ancla de un comentario de `ext.comentarios`. |
| `<ins data-r="id">` | Texto que un cambio registrado añadió. |
| `<del data-r="id">` | Texto que un cambio registrado borró. No cuenta como texto y no se exporta. |
| `<span data-rf="id">` | Texto con un cambio de formato registrado. |
| `data-rp="ins:id"`, `data-rp="del:id"` | Salto de párrafo, separador, imagen o tabla que un cambio añadió o borró. |
| `<cite data-f="id" data-p="12-14">` | Cita de una fuente de `ext.fuentes`. `data-p` es opcional. Ver «Fuentes, notas y citas». |
| `<span data-idx="faro!historia">` | Entrada del índice analítico. Una subentrada va detrás de «!». |
| `<span lang="fr">` | Texto en otro idioma. |
| `<span data-hiato="1"> </span>` | Espacio de un verso donde el usuario rompió la sinalefa. No se exporta. |
| `<hr data-salto>` | Salto de página. No empieza una escena. |
| `<img data-w data-h data-ancho>` | Imagen: píxeles y ancho en tanto por ciento. `alt` es su descripción. |
| `data-leyenda`, `data-tam`, `data-donde` | De una imagen, opcionales: pie, tamaño (`ancho`, `pagina`) y sitio (`arriba`, `abajo`). |

`htmlFinal` (`src/texto.ts`) da el texto con los cambios aceptados y sin marcas. La exportación, los conteos y las herramientas usan ese texto.

## Fuentes, notas y citas (esquema 3)

Fuente: `src/investigacion/fuentes.ts`. Shakes comprueba estos datos al leerlos y no cambia el archivo.

| Dato | Contenido |
|---|---|
| `ext.fuentes` | Lista de fuentes. `id`, `tipo`, `autores` y `titulo` son obligatorios. Los demás campos son texto. |
| `ext.notasInv` | Notas: `id`, `tipo` (`cita`, `parafrasis`, `idea`), `texto` y `capitulos`. Opcionales: `fuenteId`, `pagina`, `comentario` y `etiquetas`. |
| `ext.citas` | `estilo` (`apa`, `mla`, `chicago-fecha`, `chicago-notas`, `ieee`, `iso690`) y `lugar` (`obra`, `capitulo`). |

- El texto guarda la fuente y la página de cada cita. Las palabras de la cita y la bibliografía se calculan al mostrar y al exportar.
- Una cita a una fuente que no existe se conserva. En la app y en el libro exportado se ve `[?]`.
- `adjunto` es `<id>/<nombre del archivo>`. El PDF no está en el `.shks`. Está en el equipo, o en la copia completa como `adjuntos/<id>.pdf`.

## Fichas

El esquema 3 añade cuatro campos opcionales a cada ficha:

- `tipo`: `id` de un tipo del usuario. `type` conserva el tipo de la app en el que se basa.
- `campos`: valores de los campos del usuario, por `id` de campo.
- `etiquetas`: lista de textos.
- `imagen`: imagen dentro del archivo (`data:image/…`). Shakes descarta una dirección externa.

## Datos en `ext`

| Clave | Contenido |
|---|---|
| `ideas` | Jardín de ideas: texto, estado, enlaces y destino de la conversión. |
| `sesiones` | Historial de sesiones de escritura. |
| `historia` | Tramas, acontecimientos, conocimiento por personaje y estado de los hallazgos. Una trama puede llevar `color`, `tipo`, `desc` y `fichas`. Cada momento (`beats`) puede llevar `escenaId` y `fase`. |
| `menciones` | Decisiones sobre menciones con nombre compartido. |
| `estilo` | Hoja de estilo: términos que el corrector acepta. `nota` es la definición para el glosario. |
| `tipografia` | Signos de la obra: comillas y raya. Desde la 3.0. |
| `editorial` | Revisión editorial: hallazgos ignorados, reglas apagadas, gravedades y grafías. Desde la 3.0 también `perfil`, `numeros`, y los puntos hechos (`hechos`) y notas (`notas`) del plan. |
| `perfiles` | Perfiles de salida del usuario. |
| `maqueta` | Ajustes de maquetación por obra. Desde la 3.0 también `maestras`, `secciones`, `rotulos` y los datos para la imprenta. Las fuentes y los perfiles de color quedan en el equipo. |
| `comentarios` | Comentarios. En el esquema 3, el ancla está en el texto. |
| `registrar`, `revisiones` | Registro de cambios activo, y autor y fecha de cada cambio. En un cambio de una comparación, `de` es la versión o el archivo, y `entrante` dice si el texto nuevo es el del otro. El tipo `movido` es un párrafo que cambió de sitio. Desde la 3.0. |
| `decisiones` | Cambios aceptados o rechazados: fecha, capítulo, texto anterior y nuevo (1000 letras como máximo), autor y resultado. Guarda los últimos 5000. Desde la 3.0. |
| `capitulosNuevos` | Capítulos de un lector que aún no están en el libro. Desde la 3.0. |
| `fichas` | Tipos de ficha del usuario, con sus campos. Desde la 3.0. |
| `cronologia` | Hechos del mundo, eras, nombres de los años y calendario propio. |
| `migracion` | Lo que Shakes debe contar de una migración: fechas que no pudo leer y escenas del borrador. Lo muestra una vez y borra la clave. |
| `papelera` | Capítulos, partes y fichas borrados, con su sitio original. Desde la 3.0. |
| `escaleta` | Vista de la escaleta: `forma`, `columnas` y `grupo`. Desde la 3.0. |
| `estructura` | `premisa`, `tema`, `final` y `beats`. Cada beat tiene `id`, `nombre` y `texto`, y puede llevar `escenaId`. Desde la 3.0. |
| `viajes` | Viajes entre dos lugares: `id`, `de`, `a` (fichas) y `horas`. Desde la 3.0. |
| `argumento` | Un argumento por ensayo o artículo, con su `id` como clave: `tesis`, `claves` y `afirmaciones`. Cada afirmación tiene `id`, `texto` y `puntos`. Un punto tiene `id`, `tipo` (`evidencia`, `objecion`) y `texto`. Opcionales: `fuenteId`, `pagina` y `lugar` (`cap`, `cita`). Desde la 3.0. |
| `convocatoria` | Una por cuento, con el `id` de la obra como clave: `minimo`, `maximo`, `plantilla` y `partes`. `partes` dice en qué parte va cada sección. Desde la 3.0. |
| `legado`, `migrado` | Datos originales de una herramienta retirada, y la fecha de su conversión. La versión 3.1 borrará `legado`. |

Las demás claves son de las herramientas. Cada una escribe solo en la suya: el `id` de la herramienta o la `clave` de su manifiesto.

### Tramas de la herramienta antigua

`ext.tramas` es de la herramienta «Tramas», retirada en 3.0. Shakes la convierte al abrir el proyecto, sea cual sea su esquema:

1. Cada elemento de `plots` pasa a una trama de `ext.historia.tramas`.
2. Cada pareja de capítulo y trama de `map` pasa a un momento, con el texto y la fase de `notas`.
3. Los datos originales pasan a `ext.legado.tramas`.
4. La fecha queda en `ext.migrado.tramas`.

### «Mesa de edición»

`ext.edicion` es de la herramienta «Mesa de edición», retirada en 3.0. Shakes la convierte al abrir el proyecto:

1. `ignorados`, `hechos` y `notas` pasan a `ext.editorial`. Un hallazgo ignorado sigue ignorado.
2. Los datos originales pasan a `ext.legado.edicion`.
3. La fecha queda en `ext.migrado.edicion`.

### «Notas al margen»

La herramienta «Notas al margen», retirada en 3.0, escribía sus notas en el texto: `<span data-nota="…">`. Shakes las convierte al abrir el proyecto o al restaurar una versión:

1. Cada nota pasa a un comentario de `ext.comentarios`, con su ancla `data-c` en el mismo sitio.
2. El capítulo, la cita y el texto de cada nota quedan en `ext.legado.notas`.
3. La fecha queda en `ext.migrado.notas`.

### «Borrador de historia»

`ext.borrador` es de la herramienta «Borrador de historia», retirada en 3.0. Shakes la convierte al abrir el proyecto:

1. `premisa`, `tema`, `final` y `beats` pasan a `ext.estructura`. No sustituyen lo que ya hay ahí.
2. `ideas` pasa a `ext.ideas`.
3. Cada escena sin `done` pasa a un capítulo vacío al final del libro. Su `id` es `borrador-` más el `id` antiguo. Su objetivo, su conflicto y su resultado pasan a sus datos.
4. Si el proyecto no tiene un libro que acepte capítulos, esas escenas pasan a ideas.
5. Los datos originales pasan a `ext.legado.borrador`, y la fecha a `ext.migrado.borrador`.

`calendario` no guardaba datos. `cronologia-mundo` ya usaba `ext.cronologia`, que no cambia.

### Revisión en curso de la 2.x

`ext.revision` guardaba el otro texto de una comparación sin terminar. Shakes la convierte al abrir el proyecto:

1. Shakes guarda una versión.
2. Las diferencias pasan a cambios registrados.
3. Los datos originales pasan a `ext.legado.revision`, y la fecha a `ext.migrado.revision`.

## Historial

Las versiones se guardan sin repetir texto. `textos` es una lista de textos distintos. En `versiones`, el `content` de cada nodo es un índice de esa lista.

- En todos los equipos: IndexedDB, clave `rev:<projectId>`. Una lista antigua se lee igual.
- En el escritorio: también `<nombre>.shks-historial`, junto al proyecto. Es JSON comprimido con gzip. Lleva el `projectId`: Shakes no mezcla el de otro proyecto.
- En la copia completa (`.zip`): `historial.json`, junto a `proyecto.shks`, `diccionario.json` y `adjuntos/`.

## Lo que no va en el archivo

- Las versiones. Ver «Historial». Una copia diaria o una descarga sí las lleva dentro, en `versions`. El archivo también las lleva si el almacén del equipo está lleno.
- La posición del cursor y el espacio de trabajo. Viven en IndexedDB, en la clave `pos:<projectId>`.
- Los ajustes de la app.

## Migración del esquema 2 al 3

1. Shakes guarda el original antes de escribir. En el escritorio es `<nombre>.shks.2.x.bak`. En todos los equipos es la clave `bak:<projectId>:2.x`.
2. Shakes da un `id` a cada separador de escena.
3. Los datos y la fecha del capítulo pasan a su primera escena.
4. Una fecha que Shakes no puede leer pasa a las notas de la escena, y Shakes avisa una vez.
5. Shakes busca la cita de cada comentario y pone su ancla en el texto. Un comentario sin coincidencia se conserva como «sin ancla».

La migración es una función pura. Ejecutarla dos veces da el mismo resultado. `npm run corpus` la comprueba con todos los proyectos de `corpus/`.
Una sesión de revisión abierta (`ext.revision`) no cambia en esta migración. Shakes la convierte después, al abrir el proyecto.

## Compatibilidad

- Shakes 2.x y 3 abren archivos 1.x. Antes de reescribir uno, guardan una copia del original.
- Si `schemaVersion` es mayor que el que Shakes conoce, Shakes se niega a abrir el archivo. No lo reescribe.
- Un campo desconocido de un archivo 1.x pasa a `extensions.legacy`. Shakes lo conserva al guardar.
- Shakes 1.x no abre archivos 2.x ni 3. Shakes 2.x no abre archivos 3.
