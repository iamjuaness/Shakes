# Formato de proyecto 2.x (`.shks`)

Este documento describe el archivo `.shks` que escribe Shakes 2.0. Fuente: `src/core/format/migrar.ts` y `src/core/format/archivo.ts`.

## Regla básica

El archivo es JSON en UTF-8. Shakes lee y escribe el archivo entero. No hay ficheros auxiliares junto al proyecto.

## Campos de primer nivel

| Campo | Tipo | Significado |
|---|---|---|
| `format` | `"shakes-project"` | Identifica el archivo. |
| `schemaVersion` | número | Versión del esquema. En 2.0 vale 2. |
| `appVersion` | texto | Versión de Shakes que escribió el archivo. |
| `projectId` | texto | Identidad estable del proyecto. No cambia al guardar. |
| `revision` | número | Sube en cada guardado. Detecta escrituras cruzadas. |
| `savedAt` | texto ISO | Fecha UTC del último guardado. |
| `book` | nodo | Raíz de la obra. Ver «Nodos». |
| `cards` | lista | Fichas del mundo (personaje, lugar, objeto, facción). |
| `goal`, `dailyGoal` | número | Metas de palabras. |
| `log` | objeto | Palabras escritas por día. |
| `ext` | objeto | Datos de herramientas y de la app, por nombre. |
| `lang`, `last` | texto | Idioma de la obra y última pieza abierta. |
| `extensions` | objeto | Lo que esta versión no conoce, por espacio de nombres. |

## Nodos

Cada nodo tiene `id`, `kind`, `title` y `children`. Los capítulos y las escenas llevan `content` (HTML).
Campos opcionales: `summary`, `goal`, `status`, `date`, `meta` y `escena` (punto de vista, lugar, presentes, objetivo, conflicto, resultado, notas).
Las referencias a fichas usan el `id` de la ficha, nunca el nombre.

## Datos en `ext`

| Clave | Contenido |
|---|---|
| `ideas` | Jardín de ideas: texto, estado, enlaces y destino de la conversión. |
| `sesiones` | Historial de sesiones de escritura. |
| `historia` | Tramas, acontecimientos, conocimiento por personaje y estado de los hallazgos. |
| `menciones` | Decisiones sobre menciones con nombre compartido. |
| `estilo` | Hoja de estilo: términos que el corrector acepta. |
| `editorial` | Revisión por pasadas: hallazgos ignorados, reglas apagadas, gravedades y grafías. |
| `perfiles` | Perfiles de salida del usuario. |
| `maqueta` | Ajustes de maquetación por obra. |
| `comentarios`, `revision` | Comentarios anclados y revisión en curso. |

## Lo que no va en el archivo

- Las versiones. Viven en IndexedDB, en la clave `rev:<projectId>`. Una copia diaria o una descarga sí las lleva dentro, en `versions`.
- La posición del cursor y el espacio de trabajo. Viven en IndexedDB, en la clave `pos:<projectId>`.
- Los ajustes de la app.

## Compatibilidad

- Shakes 2.x abre archivos 1.x. Antes de reescribir uno, guarda una copia del original.
- Si `schemaVersion` es mayor que el que Shakes conoce, Shakes se niega a abrir el archivo. No lo reescribe.
- Un campo desconocido de un archivo 1.x pasa a `extensions.legacy`. Shakes lo conserva al guardar.
- Shakes 1.x no abre archivos 2.x.
