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
Las referencias a fichas usan el `id` de la ficha, nunca el nombre.

| Dato | Esquema 2 | Esquema 3 |
|---|---|---|
| Datos de la escena | `escena`, uno por capítulo | `escenas`, un objeto por `id` de escena |
| Fecha | `date`, texto libre | `escenas[id].fecha` |
| Primera escena | No tiene `id` | Usa el `id` del capítulo, o el de `inicial` si existe |

Cada entrada de `escenas` puede tener `titulo`, `resumen`, `estado`, `meta`, `fecha`, `pov`, `lugar`, `presentes`, `objetivo`, `conflicto`, `resultado` y `notas`.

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
| `<cite data-f="id" data-p="12-14">` | Cita de una fuente. La página de fuentes llega en el bloque 10. |
| `<span data-idx="término">` | Entrada del índice. El índice llega en el bloque 12. |
| `<hr data-salto>` | Salto de página. No empieza una escena. |

`htmlFinal` (`src/texto.ts`) da el texto con los cambios aceptados y sin marcas. La exportación, los conteos y las herramientas usan ese texto.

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
| `estilo` | Hoja de estilo: términos que el corrector acepta. |
| `editorial` | Revisión por pasadas: hallazgos ignorados, reglas apagadas, gravedades y grafías. |
| `perfiles` | Perfiles de salida del usuario. |
| `maqueta` | Ajustes de maquetación por obra. |
| `comentarios`, `revision` | Comentarios y revisión en curso. En el esquema 3, el ancla está en el texto. |
| `registrar`, `revisiones` | Registro de cambios activo, y autor y fecha de cada cambio. Desde la 3.0. |
| `fichas` | Tipos de ficha del usuario, con sus campos. Desde la 3.0. |
| `cronologia` | Hechos del mundo, eras, nombres de los años y calendario propio. |
| `migracion` | Fechas que la migración no pudo leer. Shakes las muestra una vez y borra la clave. |
| `papelera` | Capítulos, partes y fichas borrados, con su sitio original. Desde la 3.0. |

| `legado`, `migrado` | Datos originales de una herramienta retirada, y la fecha de su conversión. La versión 3.1 borrará `legado`. |

Las demás claves son de las herramientas. Cada una escribe solo en la suya: el `id` de la herramienta o la `clave` de su manifiesto.

### Tramas de la herramienta antigua

`ext.tramas` es de la herramienta «Tramas», retirada en 3.0. Shakes la convierte al abrir el proyecto, sea cual sea su esquema:

1. Cada elemento de `plots` pasa a una trama de `ext.historia.tramas`.
2. Cada pareja de capítulo y trama de `map` pasa a un momento, con el texto y la fase de `notas`.
3. Los datos originales pasan a `ext.legado.tramas`.
4. La fecha queda en `ext.migrado.tramas`.

## Historial

Las versiones se guardan sin repetir texto. `textos` es una lista de textos distintos. En `versiones`, el `content` de cada nodo es un índice de esa lista.

- En todos los equipos: IndexedDB, clave `rev:<projectId>`. Una lista antigua se lee igual.
- En el escritorio: también `<nombre>.shks-historial`, junto al proyecto. Es JSON comprimido con gzip. Lleva el `projectId`: Shakes no mezcla el de otro proyecto.
- En la copia completa (`.zip`): `historial.json`, junto a `proyecto.shks` y `diccionario.json`.

## Lo que no va en el archivo

- Las versiones. Ver «Historial». Una copia diaria o una descarga sí las lleva dentro, en `versions`.
- La posición del cursor y el espacio de trabajo. Viven en IndexedDB, en la clave `pos:<projectId>`.
- Los ajustes de la app.

## Migración del esquema 2 al 3

1. Shakes guarda el original antes de escribir. En el escritorio es `<nombre>.shks.2.x.bak`. En todos los equipos es la clave `bak:<projectId>:2.x`.
2. Shakes da un `id` a cada separador de escena.
3. Los datos y la fecha del capítulo pasan a su primera escena.
4. Una fecha que Shakes no puede leer pasa a las notas de la escena, y Shakes avisa una vez.
5. Shakes busca la cita de cada comentario y pone su ancla en el texto. Un comentario sin coincidencia se conserva como «sin ancla».

La migración es una función pura. Ejecutarla dos veces da el mismo resultado. `npm run corpus` la comprueba con todos los proyectos de `corpus/`.
Una sesión de revisión abierta (`ext.revision`) no cambia en esta migración.

## Compatibilidad

- Shakes 2.x y 3 abren archivos 1.x. Antes de reescribir uno, guardan una copia del original.
- Si `schemaVersion` es mayor que el que Shakes conoce, Shakes se niega a abrir el archivo. No lo reescribe.
- Un campo desconocido de un archivo 1.x pasa a `extensions.legacy`. Shakes lo conserva al guardar.
- Shakes 1.x no abre archivos 2.x ni 3. Shakes 2.x no abre archivos 3.
