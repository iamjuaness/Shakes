# Shakes 3.0 — Especificación técnica

> **Versión de referencia:** 2.1.0, commit `507d99b` de `develop`
> **Versión que cubre:** 3.0.0, una sola versión
> **Fecha:** 21 de diciembre de 2026
> **Estado:** aprobada. El autor aprobó las siete decisiones de la sección 3 el 21 de diciembre de 2026.
> **Evidencia:** `AUDITORIA_2_1_0.md` revisa 242 puntos y remite a los requisitos de este documento.
> **Relación con la 2.0:** esta especificación continúa `SHAKES_2_0_ESPECIFICACION_TECNICA.md`. Donde las dos difieren, vale esta.

## Índice

1. [Resumen](#1-resumen)
2. [Alcance](#2-alcance)
3. [Decisiones aprobadas](#3-decisiones-aprobadas)
4. [Fallas encontradas](#4-fallas-encontradas)
5. [Datos a salvo](#5-datos-a-salvo)
6. [Escritura fluida](#6-escritura-fluida)
7. [Editor y exportación fieles](#7-editor-y-exportación-fieles)
8. [Herramientas propias](#8-herramientas-propias)
9. [Escenas, escaleta, fichas y cronología](#9-escenas-escaleta-fichas-y-cronología)
10. [Corrección lingüística](#10-corrección-lingüística)
11. [Control de cambios](#11-control-de-cambios)
12. [Investigación y bibliografía](#12-investigación-y-bibliografía)
13. [Publicación y maquetación](#13-publicación-y-maquetación)
14. [Herramientas por formato](#14-herramientas-por-formato)
15. [Interfaz](#15-interfaz)
16. [Núcleo, seguridad y privacidad](#16-núcleo-seguridad-y-privacidad)
17. [Formato de archivo 3](#17-formato-de-archivo-3)
18. [Pruebas](#18-pruebas)
19. [Orden de trabajo](#19-orden-de-trabajo)
20. [Riesgos](#20-riesgos)
21. [Lo que no se pudo comprobar](#21-lo-que-no-se-pudo-comprobar)

---

## 1. Resumen

Shakes 2.1.0 tiene muchas funciones, pero falla en seis puntos que un escritor nota.

1. **Puede perder texto.** Crear o abrir otro proyecto borra el actual si no tiene archivo. Una ficha dañada deja la app en blanco.
2. **Se vuelve lento con un libro largo.** Con 180 000 palabras, cada tecla bloquea la ventana unos 70 ms. Con 500 000 son unos 120 ms.
3. **No conoce las escenas de un libro.** El punto de vista, el lugar y la fecha son de todo el capítulo.
4. **Repite herramientas.** Hay dos sistemas de tramas, dos de notas, dos de sesiones y cuatro de revisión de estilo.
5. **No llega a la imprenta ni a la editorial.** Las notas y filas largas salen de la página. Word pierde las revisiones.
6. **Le faltan dos áreas.** No registra los cambios mientras se escribe. No gestiona fuentes ni bibliografía.

Todo entra en la versión 3.0.0. El trabajo se divide en 15 bloques internos. Ninguno se publica por separado.

## 2. Alcance

### 2.1. Incluido

- Seguridad de los datos y recuperación.
- Velocidad de escritura en libros largos.
- Corrección del editor, la búsqueda y el conteo.
- Fidelidad de la importación y de la exportación.
- Plugins integrados en la app y herramientas sin duplicar.
- Escenas dentro de los capítulos, escaleta, fichas a medida y cronología única.
- Corrección lingüística local en cinco idiomas.
- Control de cambios, con revisiones nativas de Word.
- Fuentes, citas y bibliografía.
- Maquetación para imprenta y EPUB accesible.
- Herramientas propias de cada formato.
- Contraste, tamaño, teclado y lector de pantalla.
- Diagnóstico local y privacidad visible.

### 2.2. Excluido

| Tema | Motivo |
|---|---|
| Colaboración, comentarios en tiempo real, cuentas, permisos | El autor la excluye. |
| Plugins de terceros, tienda, firma de terceros, entorno aislado | Todos los plugins son del autor. |
| Sincronización propia | ADR-011 de la 2.0. La carpeta de la nube del usuario ya funciona. |
| IA generativa | ADR-012 de la 2.0. |
| Cifrar las copias | Perder la contraseña es perder el manuscrito. El sistema operativo ya protege la carpeta. |
| Convertir imágenes a CMYK | Decisión E5. |
| PDF etiquetado (PDF/UA) | EPUB cubre la lectura accesible en esta versión. |
| Visor de PDF propio | El sistema y el navegador ya tienen uno. |
| App móvil | No hay demanda comprobada. La web debe abrir en un móvil, pero no es un objetivo de diseño. |

El archivo para lectores beta se queda como está. No es colaboración: es un HTML que el autor envía y recibe.

## 3. Decisiones aprobadas

| Id | Decisión | Respuesta | Consecuencia |
|---|---|---|---|
| E1 | ¿Los plugins se compilan dentro de la app? | Sí. | Se retiran el catálogo remoto, los sellos y `'unsafe-eval'`. La firma del instalador cubre el código. No hace falta firmar ni aislar cada plugin. Sustituye a D2 de la 2.0. |
| E2 | ¿Se retiran las herramientas duplicadas de la sección 8.2? | Sí, con migración de sus datos. | Quedan 24 de las 35 herramientas actuales. |
| E3 | ¿Cómo entran las escenas en un libro? | Como tramos del capítulo, separados por el corte `* * *`. | El capítulo sigue como un texto continuo. Respeta la decisión del 26 de noviembre de 2026 («libros por capítulos»). |
| E4 | ¿Qué motor corrige la gramática en cinco idiomas? | Motor propio con un léxico por idioma (LEN-02 y LEN-03). | Funciona en la web y pesa poco. Detecta menos errores que LanguageTool. |
| E5 | ¿Shakes convierte las imágenes a CMYK? | No. El texto sale en negro puro. Las imágenes llevan su perfil sRGB. | PDF/X-4 lo admite. La imprenta convierte con su propio perfil. Una imprenta que exija CMYK necesita otro programa. |
| E6 | ¿Cómo se valida PDF/X-4? | Pruebas propias en cada cambio y un control manual con un programa comercial o de la imprenta. | No se encontró un validador gratuito. La documentación de veraPDF solo cubre PDF/A y PDF/UA. |
| E7 | ¿Se puede buscar una fuente por su DOI en internet? | Sí, solo cuando el usuario pulsa «Buscar DOI». | La petición envía el DOI, nunca el texto. Sin conexión se usa BibTeX, RIS o escritura a mano. |

**Alternativa a E3.** Un nodo hijo por escena parte el editor en piezas. Obliga a rehacer la exportación, la vista continua y la búsqueda. Por eso no se propone.

**Alternativa a E4.** LanguageTool (LGPL 2.1) cubre los cinco idiomas. Su aplicación pesa unos 156 MB y necesita Java 17. No puede funcionar en la versión web.

## 4. Fallas encontradas

La columna «Prueba» dice cómo se comprobó cada falla:

- **R**: reproducida en el navegador o en una prueba.
- **M**: medida.
- **L**: leída en el código, sin ejecutar.

### 4.1. Pérdida de datos

| Id | Falla | Prueba | Requisito |
|---|---|---|---|
| F01 | «Nuevo» (Ctrl+N) borra el proyecto actual si no tiene archivo. No aparece ningún aviso. El texto no queda en ninguna clave de IndexedDB. | R | SEG-01 |
| F02 | «Abrir» (Ctrl+O) borra el proyecto actual si no tiene archivo, igual que F01. | R | SEG-01 |
| F03 | El texto de los últimos instantes se pierde al cerrar o recargar. Se escribió una palabra, se recargó a los 300 ms y la palabra desapareció. El margen máximo es de 3 s. | R | SEG-02 |
| F04 | Si el plugin `notas-margen` no está activo, el editor descarta las notas del texto. La primera edición del capítulo las borra. | R (editor aislado) | SEG-08 |
| F05 | Dos pestañas de la web comparten la clave `project`. La última que guarda pisa a la otra. | L | SEG-01 |
| F06 | Un error al leer el proyecto en el arranque se ignora y se muestra la pantalla de inicio. Las copias `rescate:<fecha>` no se ven en ninguna pantalla. | L | SEG-04 |
| F07 | La web no pide almacenamiento persistente. El navegador puede borrar IndexedDB si falta espacio. | L | SEG-03 |
| F08 | Las versiones viven solo en el IndexedDB de un equipo. No viajan con el `.shks`. D3 de la 2.0 pedía una carpeta en el escritorio y no se hizo. | L | SEG-07 |
| F09 | «Guardar como» crea dos archivos con el mismo `projectId`. Los dos comparten un historial. | L | SEG-07 |

### 4.2. Velocidad

Compilación de producción, i7-8665U, corpus de 181 971 palabras, 60 capítulos y 80 fichas.

| Medida | Libro de 887 palabras | Libro de 181 971 palabras |
|---|---|---|
| Parte síncrona de cada tecla, mediana | 5 ms | 16 ms |
| Parte síncrona de cada tecla, máximo | 14 ms | 95 ms |
| Tarea larga por tecla, mediana | ninguna | 68 ms |
| Tarea larga máxima, con 20 versiones guardadas | sin medir | 108 ms |

Una tarea larga bloquea la ventana más de 50 ms. El navegador solo informa de esas. En el libro grande apareció al menos una por tecla.

| Id | Causa | Prueba | Requisito |
|---|---|---|---|
| F10 | `update` crea una identidad nueva para los 60 capítulos aunque cambie uno. Ninguna caché por nodo puede funcionar. | M | REN-01 |
| F11 | Cada tecla llama a `totalWords` (28 ms) al menos una vez y a `menciones` (26 ms). | M | REN-02 |
| F12 | Cada tecla convierte el capítulo entero a HTML y pinta de nuevo toda la `App`. | L | REN-03 |
| F13 | Cada autoguardado clona el proyecto con sus versiones. Con 20 versiones son 71 ms; sin ellas, 3 ms. | M | REN-04 |
| F14 | `fichas-auto` y los comentarios recalculan todas sus marcas en cada cambio. | L | REN-05 |
| F15 | El bloque `App-*.js` pesa 1459 kB. Unos 669 kB son el código de los 35 plugins, como texto. | M | PLU-01 |

### 4.3. Editor, búsqueda y conteo

| Id | Falla | Prueba | Requisito |
|---|---|---|---|
| F16 | Cambiar de capítulo, reemplazar todo o restaurar borra el historial de deshacer. | L | EDI-01 |
| F17 | Borrar, mover o renombrar en el árbol no se puede deshacer. No hay papelera. La app crea una versión antes de borrar, pero restaurarla devuelve todo el libro. | L | SEG-05, SEG-06 |
| F18 | El conteo falla: `in<em>crei</em>ble` da 3, `hola&nbsp;mundo` da 1 y `— Hola — dijo` da 4. | R | EDI-02 |
| F19 | Una mención con formato dentro del nombre (`A<em>na</em>`) no se detecta. | R | EDI-02 |
| F20 | La búsqueda encuentra 2 coincidencias y «Reemplazar todo» cambia 1 si el formato parte la palabra. | R | EDI-03 |
| F21 | «Reemplazar» repite sobre el mismo sitio si el texto nuevo contiene el buscado. Tres clics dieron «cuchillo viejo viejo viejo». | R | EDI-04 |
| F22 | Un texto importado cuenta como palabras escritas hoy. Un día con más borrado que escrito muestra 0. | L, R | EDI-05 |
| F23 | La barra no ofrece subrayado, tachado, lista numerada ni enlace. El editor sí los admite. | L | EDI-06 |
| F24 | Las notas al pie y los comentarios se escriben en un campo de una línea. | L | EDI-07 |
| F25 | Un segundo diálogo sustituye al primero. La promesa del primero nunca termina. El foco sale del diálogo. | L | EDI-08 |
| F26 | La barra de estado del modo sencillo está llena. Muestra 4 espacios, 2 paneles, el estado, la sesión, unos 90 idiomas y 3 contadores. | R | EDI-09 |

### 4.4. Importación y exportación

| Id | Falla | Prueba | Requisito |
|---|---|---|---|
| F27 | Word, EPUB y Markdown pierden el subrayado, el tachado, los enlaces y el código en línea. | R | EXP-01 |
| F28 | Las listas salen como párrafos con «• ». Las listas anidadas se aplanan. | R | EXP-02 |
| F29 | Word usa siempre Georgia. El preajuste «Manuscrito editorial» solo cambia el PDF. | L | EXP-03 |
| F30 | La importación de Word conserva negrita y cursiva. Pierde subrayado, tachado y enlaces. | L | EXP-04 |
| F31 | Las reglas de continuidad y varios errores de formato solo tienen texto en español. | L | EXP-05 |

### 4.5. Estructura y herramientas

| Id | Falla | Prueba | Requisito |
|---|---|---|---|
| F32 | Un libro no tiene escenas. Los datos de escena y las reglas de continuidad son por capítulo. | L | ESC-01 |
| F33 | El árbol no puede dividir, unir, duplicar, insertar en un punto ni mover varios. No muestra dónde cae lo que se arrastra. | L | ESC-03 |
| F34 | El corcho es plano. No ordena, no agrupa y no filtra. | L | ESC-04 |
| F35 | La línea de tiempo solo admite fechas del calendario real. | L | CRO-01 |
| F36 | Las fichas tienen 4 tipos fijos, sin campos propios, etiquetas, imagen ni búsqueda. | L | FIC-01 |
| F37 | Un comentario se ancla por su texto citado. Marca la primera coincidencia, no pasa de un párrafo y se pierde al editar la cita. | L | COM-01 |
| F38 | Siete grupos de herramientas hacen lo mismo con datos distintos. | L | UNI-01 a UNI-09 |
| F39 | Los plugins usan `new Function`, un catálogo en GitHub y sellos. Todo eso protege contra terceros que no existen. | L | PLU-01 |

### 4.6. Fallas que añadió la auditoría

| Id | Falla | Prueba | Requisito |
|---|---|---|---|
| F40 | Una ficha con `name: null` en IndexedDB deja la app en blanco en cada arranque. | R | NUC-01 |
| F41 | Una nota al pie de 1100 palabras puso 336 textos fuera de la página. | R | MAQ-01 |
| F42 | Una fila de tabla más alta que la página puso 574 textos fuera. | R | MAQ-02 |
| F43 | Una tabla de 120 filas ocupa 10 páginas y muestra la cabecera una vez. | R | MAQ-02 |
| F44 | Importar un Word con un párrafo movido lo duplica. | R | REV-04 |
| F45 | Importar un Word con revisiones acepta lo insertado y borra lo eliminado, sin aviso. | R | REV-04 |
| F46 | Pegar desde Word convierte listas en «·    uno», notas en enlaces y conserva párrafos vacíos. | R | EDI-10 |
| F47 | La búsqueda no encuentra texto con tilde combinada, guion blando o espacio de ancho nulo. | R | EDI-12 |
| F48 | La gramática detecta 9 de 24 errores en español, 4 de 8 en inglés y ninguno en portugués, francés y alemán. | R | LEN-02, LEN-03 |
| F49 | La legibilidad usa la fórmula del español en todos los idiomas. Un texto en inglés da 131 sobre 100. | R | LEN-06 |
| F50 | Los libros en francés, alemán, portugués e italiano llevan rótulos en español. | R | MAQ-04 |
| F51 | El PDF de la cubierta tiene `TrimBox` igual a `MediaBox`, con el sangrado dentro. | R | MAQ-07 |
| F52 | 21 de 38 combinaciones de tema y modo bajan de un contraste de 4,5:1. | M | INT-01 |
| F53 | Con 500 000 palabras, la tecla tarda unos 120 ms en verse. Las pasadas bloquean la ventana unos 2 s. | M | REN-07, REN-08 |
| F54 | Unos 40 errores se capturan sin decir nada. No hay registro. | L | NUC-02 |
| F55 | PDF, Word y EPUB no usan la escritura atómica. | L | SEG-10 |
| F56 | Siete módulos del núcleo importan código de `plugins/`. | L | NUC-03 |
| F57 | Comparar versiones muestra «mundo → mundo» si solo cambia el formato. | R | REV-05 |
| F58 | Importar un Word de Shakes convierte la portada y los créditos en un capítulo. | R | EXP-08 |
| F59 | Una imagen que no es JPEG desaparece de Word y del PDF sin aviso. | R (Word), L (PDF) | MAQ-05 |
| F60 | No existe registro de fuentes, citas ni bibliografía. | L | INV-01 a INV-06 |
| F61 | El diccionario del usuario vive en `localStorage`. No se ve, no se edita y no viaja. | L | LEN-05 |
| F62 | HTML y Fountain no se pueden importar. | R | EXP-06 |
| F63 | Un verso largo pasa a la línea siguiente sin sangría. | R | MAQ-12 |
| F64 | Los diccionarios se descargan sin versión fija ni comprobación. | L | PRI-03 |
| F65 | El corrector de inglés no carga su diccionario en el escritorio. Vite mete el archivo pequeño en el código como `data:`, y la política de seguridad lo bloquea. | R (en Edge, con la misma política) | PRI-03 |
| F66 | Al arrancar en el escritorio, la ventana sale negra con un rectángulo blanco durante casi un segundo. Con el tema oscuro sigue un destello blanco. | R (en Windows 11) | — |
| F67 | El generador de personajes escribe «conoce a undefined» si el vínculo va a una ficha del proyecto. «Hermano de» y «compañero de» usan el género de la otra persona. Escribe «profesoro». La edad de un hijo solo mira la del padre. | R (en las capturas de la web) | — |

## 5. Datos a salvo

**Regla del bloque:** ninguna acción del usuario borra texto sin una copia que el usuario pueda ver y recuperar.

### SEG-01. Un almacén por proyecto

**Comportamiento.** Cada proyecto vive en su propia clave. Crear, abrir o cerrar un proyecto nunca toca otro. La pantalla de inicio muestra la sección «Sin archivo» con los proyectos que no están en disco.

**Claves de IndexedDB.**

| Clave | Contenido | Sustituye a |
|---|---|---|
| `proj:<projectId>` | `Project` sin `versions` | `project` |
| `handle:<projectId>` | Archivo del proyecto | `handle` |
| `visto:<projectId>` | `Marca` del archivo | `visto` |
| `locales` | `Local[]` | — |

```ts
interface Local { projectId: string; titulo: string; palabras: number; modificado: string; archivo?: string; pendiente: boolean; abierto: boolean }
// pendiente: hay cambios que no están en un archivo. abierto: no se cerró, así que se reabre al arrancar.
```

El proyecto activo se guarda en `sessionStorage`, clave `shakes.activo`. Así cada pestaña recuerda el suyo. Si falta, se abre el último con `abierto: true` que no esté en otra pestaña. Si no hay ninguno, aparece la pantalla de inicio.

**Reglas.**

1. `Root.onOpen` y `Root.onClose` no escriben `null` ni otro proyecto en una clave ajena.
2. Al cerrar con el archivo escrito, se borra `proj:<id>`. La escritura debe devolver `true` antes del borrado.
3. Al cerrar sin archivo, `proj:<id>` se conserva con `pendiente: true`. No aparece ningún diálogo de amenaza: el texto está a salvo.
4. Solo el botón «Borrar» de la sección «Sin archivo» borra un proyecto local. Pide confirmación con el título y las palabras.
5. Al abrir un archivo con un `proj:<id>` pendiente y distinto, se usa el flujo de conflicto actual.
6. Una pestaña pide `navigator.locks` con el nombre `shakes:<projectId>`. Si otra pestaña lo tiene, el proyecto se abre en solo lectura y con un aviso.

**Migración.** Precaución: no borres la clave antigua antes de comprobar la nueva.

1. Lee `project`, `handle` y `visto`.
2. Escribe `proj:<id>`, `handle:<id>`, `visto:<id>` y `locales`.
3. Lee `proj:<id>` y compara `projectId` y el número de palabras.
4. Borra las claves antiguas.

**Archivos.** `src/store.ts` (claves y `Local`), `src/Root.tsx`, `src/main.tsx`, `src/App.tsx` (autoguardado, `openFile`, `cerrar`, `saveAs`), `src/Welcome.tsx`.

**Aceptación.** F01, F02 y F05 no se reproducen. Tras Ctrl+N, el proyecto anterior está en «Sin archivo» con todo su texto.

### SEG-02. Guardar al salir

**Comportamiento.** Cerrar la ventana, recargar o cambiar de pestaña no pierde texto.

**Diseño.**

1. En `visibilitychange` (oculta), la app guarda sin esperar.
2. En `pagehide`, la app escribe un diario en `localStorage`, clave `shakes.diario:<projectId>`. La escritura es síncrona, por lo que termina siempre.
3. El diario lleva el proyecto entero, sin versiones. Así conserva también los cambios de estructura.
4. En el arranque, si el diario es más nuevo que `Local.modificado`, la app abre el diario. Después lo borra.
5. En el escritorio, `onCloseRequested` espera a `aDisco` con un tope de 5 s. Después cierra la ventana. Añade el permiso `core:window:allow-destroy`.

**Límite.** Un proyecto con imágenes puede superar los 5 MB de `localStorage`. En ese caso la app usa `beforeunload` y el navegador pide confirmación.

**Aceptación.** Escribir y recargar antes de 100 ms conserva el texto. Cerrar la ventana del escritorio con cambios deja el archivo al día.

### SEG-03. Almacenamiento persistente en la web

La app llama a `navigator.storage.persist()` cuando se crea el primer proyecto. Ajustes muestra si el navegador lo concedió y el espacio usado. Si no lo concedió, un aviso recomienda guardar un archivo.

### SEG-04. Arranque con error visible

Si la lectura del proyecto falla, la app muestra una pantalla de recuperación. Esa pantalla tiene cuatro acciones: «Reintentar», «Descargar los datos en bruto», «Abrir una copia» e «Ir al inicio». La app no escribe en la clave dañada. Las copias `rescate:<fecha>` y `bak:<id>` aparecen en Ajustes › Recuperación con su fecha y un botón para descargarlas.

### SEG-05. Papelera

**Comportamiento.** Borrar un capítulo, una parte o una ficha lo mueve a la papelera del proyecto. La papelera está al final del árbol. Permite restaurar una pieza o vaciarla con confirmación.

```ts
// project.ext.papelera. Las versiones 2.x conservan las claves de `ext` que no conocen: no cambia el esquema.
interface EnPapelera { id: string; borrado: string; padreId?: string; indice: number; nodo?: Node; ficha?: Card }
```

**Reglas.**

1. La pieza vuelve a su padre y a su índice. Si el padre no existe, vuelve al final del último grupo que admite ese tipo de pieza.
2. La papelera no cuenta palabras. No entra en la búsqueda ni en la exportación.
3. La app no la vacía sola.

### SEG-06. Deshacer en el árbol

**Comportamiento.** Ctrl+Z fuera del editor deshace la última operación de estructura: borrar, mover, renombrar, dividir, unir, duplicar o cambiar estado. Ctrl+Mayús+Z la rehace. La pila guarda 50 operaciones en memoria.

**Precaución.** Deshacer la estructura no debe quitar texto escrito después.

```ts
interface Paso { nombre: string; antes: Node; despues: Node } // los nodos cuyo texto cambió salen de comparar los dos
```

1. Si la operación cambió el texto de un nodo y ese texto cambió después, no se deshace. La app remite a la versión previa.
2. En los demás nodos se toma la estructura de `antes` y el texto actual.

### SEG-07. Historial que viaja y no se mezcla

**Almacén deduplicado.** Hoy 20 versiones de 100 000 palabras ocupan 14,31 MB. Casi todo es texto repetido.

```ts
interface Historial { formato: 1; textos: string[]; versiones: VersionGuardada[] }
// En VersionGuardada, `content` de cada nodo es un índice de `textos`.
```

`empaquetar(versions)` y `desempaquetar(h)` viven en `src/core/format/historial.ts`. La clave sigue siendo `rev:<projectId>`. Un valor antiguo (una lista) se lee igual.

**Archivo del historial en el escritorio.** Shakes escribe `<nombre>.shks-historial` junto al proyecto, comprimido con `fflate`. Lo escribe al cerrar y como mucho cada 10 minutos. Al abrir, une las versiones por `id`. Si falta el archivo, no hay error. La web sigue solo con IndexedDB.

**Identidad de las copias.** «Guardar como» sobre un proyecto con archivo crea un `projectId` nuevo y copia el historial. El primer «Guardar como» de un proyecto sin archivo conserva el `projectId`.

**Restaurar una parte.** La pestaña Versiones permite restaurar un solo capítulo o solo las fichas. La comparación usa el motor por palabras de `src/revision.ts`, no la lista de títulos.

### SEG-08. El núcleo conserva todo lo que hay en el texto

El editor del núcleo declara siempre las marcas y los atributos que una herramienta escribe en el texto. `Nota` pasa de `notas-margen` a `src/editorExtra.ts`. El plugin solo aporta el panel.

**Prueba de contrato.** Una prueba pasa por el editor sin herramientas un HTML con cada marca y atributo conocido. El HTML de salida debe ser igual al de entrada.

### SEG-09. Rescatar un archivo dañado

**Comportamiento.** Si un `.shks` no se puede leer entero, la app ofrece «Rescatar lo legible». Muestra cuántos capítulos y palabras encontró. Abre el resultado como un proyecto nuevo.

1. `rescatar(texto)` vive en `src/core/format/rescate.ts`. Recorre el JSON y extrae cada nodo completo con `title` y `content`.
2. Nunca escribe sobre el archivo dañado.
3. El sobre gana `suma`, el SHA-256 de `book`. Si no coincide al abrir, la app avisa y propone la última copia. Un archivo sin `suma` se abre igual que hoy.

**Aceptación.** Con el corpus cortado al 50 %, el rescate recupera todos los capítulos completos anteriores al corte.

### SEG-10. Toda escritura es atómica

`escribir_atomico` acepta también bytes. PDF, Word, EPUB, HTML y copias pasan por él. La app no crea el archivo vacío antes de escribir. Si la escritura falla, el archivo anterior sigue intacto.

### SEG-11. Copias con límite y copia completa

1. Se guardan las copias de los últimos 30 días y una por mes de los anteriores. Ajustes permite conservar todas.
2. **Precaución:** la app solo borra archivos que creó ella, con su nombre exacto de copia.
3. «Exportar copia completa» crea un `.zip` con el `.shks`, el historial, los adjuntos de INV-03 y el diccionario del usuario.
4. «Abrir» acepta ese `.zip`.

## 6. Escritura fluida

**Meta.** En el corpus de 180 000 palabras, la mediana del bloqueo por tecla baja a 16 ms o menos. El percentil 95 baja a 32 ms o menos. Hoy la mediana es de unos 68 ms.

### REN-01. Árbol con identidad estable

`update` devuelve el mismo objeto si nada cambió debajo. Lo mismo hacen `remove`, `move` y `shift`.

```ts
export function update(root: Node, id: string, fn: (n: Node) => Node): Node {
  if (root.id === id) return fn(root);
  let cambio = false;
  const children = root.children.map((c) => { const n = update(c, id, fn); if (n !== c) cambio = true; return n; });
  return cambio ? { ...root, children } : root;
}
```

**Prueba.** Tras editar 1 capítulo de 60, 59 conservan su identidad.

### REN-02. Cachés por nodo

- `totalWords` usa un `WeakMap<Node, number>`. Depende de REN-01.
- `menciones` y `mentions` usan una caché por nodo y por lista de fichas.
- `App` calcula las menciones solo si la fila «Aparecen aquí» o el panel Contexto están a la vista. Las calcula 300 ms después de la última tecla.

### REN-03. El texto vive en el editor mientras se escribe

**Diseño.**

1. `onUpdate` marca el capítulo como sucio. No llama a `getHTML()`.
2. `vaciar()` pasa el HTML al proyecto. Se ejecuta 400 ms después de la última tecla y nunca más de 2 s después de la primera.
3. Toda función que lee el texto llama antes a `vaciar()`: guardar, versión, exportar, buscar, cambiar de capítulo, abrir otra pestaña y el diario de SEG-02.
4. El contador del capítulo sale del documento del editor, no del HTML.
5. `TreeView`, `Contexto`, la cinta y la barra de estado usan `React.memo`. Reciben nodos con identidad estable.

**Precaución.** Una lectura sin `vaciar()` da texto viejo. Por eso `project` se lee a través de una sola función, `actual()`, que vacía y devuelve el proyecto.

### REN-04. Versiones fuera del proyecto en memoria

`Project.versions` sale de `Project`. `App` guarda el historial en un estado aparte y lo escribe solo cuando cambia. El autoguardado escribe `proj:<id>`, sin versiones. `serializar(p, revision, historial?)` recibe el historial para las copias diarias y las descargas.

**Cambio en la implementación.** El bloque 2 ya guarda el historial en `rev:<id>` y lo escribe solo cuando cambia. El autoguardado escribe `proj:<id>`, sin versiones. Con 20 versiones cuesta lo mismo que sin ellas (`docs/architecture/performance-baseline.md`). Por eso el campo `versions` sigue en el tipo `Project`: quitarlo toca unos 15 archivos que manejan datos y no gana tiempo. Una prueba de `src/locales.test.ts` fija este comportamiento.

### REN-05. Marcas incrementales

`fichas-auto` y `comentariosEnTexto` recalculan solo los párrafos que cambiaron. Los dos usan `src/comun/decorar.ts`, que ya trabaja así.

### REN-06. Medición repetible

`scripts/bench-tecleo.mjs` abre la compilación de producción en Edge sin ventana, por CDP. Node ya trae `WebSocket`, así que no hace falta una dependencia. El script carga el corpus grande, escribe 40 letras y suma el tiempo ocupado del hilo principal por letra (`TaskDuration`). Da la mediana, el percentil 95 y el máximo. La primera ejecución, antes de los cambios, fija la referencia con esta misma medida. Termina en menos de un minuto. El resultado va a `docs/architecture/performance-baseline.md`.

### REN-07. Análisis en un Web Worker

**Comportamiento.** Ningún análisis bloquea la escritura. Un resultado antiguo nunca sustituye a uno nuevo.

```ts
// src/analisisWorker.ts
type Pedido = { turno: number; tarea: "continuidad" | "revision" | "metricas" | "pdf" | "docx" | "epub"; cambiados: Node[]; orden: string[] };
type Respuesta = { turno: number; capId?: string; parte: unknown; fin: boolean };
```

1. El Worker guarda los resultados por capítulo. Un pedido envía solo los capítulos que cambiaron.
2. La ventana ignora una respuesta con un `turno` anterior al último.
3. Las exportaciones muestran progreso y un botón «Cancelar». Cancelar termina el Worker.
4. Cerrar el proyecto termina el Worker. La caché de ortografía tiene un tope de 50 000 palabras.

### REN-08. Metas con 100 000, 300 000 y 500 000 palabras

`bench-tecleo` y `bench-proyecto` usan los tres tamaños. `scripts/generar-estres.mjs` crea los archivos.

| Medida | Hoy, 500 000 | Meta, 500 000 |
|---|---|---|
| De la tecla al siguiente cuadro, mediana | 119 a 123 ms | 33 ms |
| De la tecla al siguiente cuadro, percentil 95 | 142 a 152 ms | 50 ms |
| Bloqueo por un análisis | unos 2000 ms | 50 ms |
| Buscar una palabra | 40 ms | 100 ms |

La memoria de la app no se midió. La primera ejecución fija su referencia.

### EDI-01. Deshacer que sobrevive al cambio de capítulo

1. La app guarda el `EditorState` de los últimos 20 capítulos en memoria.
2. Al volver a un capítulo, restaura su estado si el documento coincide con el texto actual. Si no coincide, crea un estado nuevo.
3. La clave de React del editor deja de incluir `rev`, `spell` y `compacto`. Esos valores llegan por referencia a las decoraciones.
4. «Reemplazar todo» cambia el capítulo abierto con una transacción, que se puede deshacer. En los demás capítulos descarta el estado guardado. La versión previa se sigue creando.

## 7. Editor y exportación fieles

### EDI-02. Una sola función de texto

`src/texto.ts` es la única fuente de texto plano. La usan el conteo, la búsqueda, las menciones, la continuidad y el resumen.

```ts
export function textoDe(html: string): string;      // etiquetas en línea: sin espacio; bloques, <br> y celdas: salto; entidades resueltas
export function contar(texto: string): number;      // una palabra tiene al menos una letra o un número
export function mapaDe(html: string): { texto: string; origen: number[] }; // origen[i]: posición en el HTML del carácter i
```

| Entrada | Resultado |
|---|---|
| `in<em>crei</em>ble` | 1 palabra |
| `hola&nbsp;mundo` | 2 palabras |
| `— Hola — dijo` | 2 palabras |
| `<p>uno</p><p>dos</p>` | 2 palabras |

El total de un libro puede cambiar al actualizar. Las novedades de la versión lo explican.

### EDI-03. Buscar y reemplazar a través del formato

La búsqueda trabaja sobre `mapaDe(html).texto`. El reemplazo usa `origen` para cambiar los mismos caracteres en el HTML. El texto nuevo toma el formato del primer carácter sustituido. **Aceptación:** el número de coincidencias y el de reemplazos son siempre iguales.

### EDI-04. «Reemplazar» avanza

Después de un reemplazo, la app elige la primera coincidencia que empieza en `p.from + r.length` o después. Si no hay más en el capítulo, pasa al siguiente.

### EDI-05. Palabras de hoy

```ts
interface DayLog { start: number; end: number } // sin cambios
```

1. Importar, restaurar, convertir en saga y mover a la papelera suman su diferencia de palabras también a `start`. Así no cuentan como escritura.
2. El texto pegado sí cuenta. La herramienta `proceso` ya lo separa.
3. Si el saldo del día es negativo, se muestra con su signo.

### EDI-06. Barra de formato completa

La barra añade subrayado, tachado, lista numerada y enlace. El enlace pide la dirección en un diálogo y admite `http`, `https` y `mailto`. Un menú «Más» agrupa tabla, imagen, nota y comentario cuando la barra no cabe en una fila.

### EDI-07. Notas al pie y comentarios de varias líneas

`ask` acepta `{ largo: true }` y muestra un `<textarea>`. Intro añade una línea. Ctrl+Intro acepta.

### EDI-08. Diálogos en cola

`DialogHost` guarda una lista de peticiones y muestra la primera. El diálogo usa el elemento nativo `<dialog>` con `showModal()`, que atrapa el foco y lo devuelve al cerrar.

### EDI-09. Barra de estado tranquila

En modo sencillo, la barra de estado muestra tres datos: estado de guardado, palabras del capítulo y palabras de hoy. El idioma pasa a los datos del libro. Los espacios de trabajo y los paneles pasan al menú Vista. La sesión se inicia desde la paleta o el menú Vista. El modo completo conserva todo, salvo el idioma.

### EDI-10. Pegado limpio

`src/pegado.ts` limpia el HTML antes de que entre al editor, con `transformPastedHTML`.

| Origen | Entrada | Resultado |
|---|---|---|
| Word | párrafos con `mso-list` | lista real, con nivel y tipo |
| Word | `_ftnref` y `MsoFootnoteText` | nota al pie |
| Word y Docs | párrafos vacíos | se quitan |
| Cualquiera | `* * *`, `***`, `⁂` solos en un párrafo | corte de escena |
| Cualquiera | colores, fuentes y tamaños | se quitan |
| Cualquiera | imagen en el portapapeles | imagen reducida por `reducir` |

Ctrl+Mayús+V pega solo texto. **Prueba:** `corpus/pegado/` guarda HTML real de Word, Google Docs, LibreOffice y un navegador, con su resultado esperado.

### EDI-11. Tipografía según el idioma

`src/tipografia.ts` sustituye al plugin `dialogo-auto`. Funciona al escribir y como operación en bloque (EDI-14).

| Idioma | Comillas | Comillas internas | Diálogo | Espacios |
|---|---|---|---|---|
| Español | « » | “ ” | raya — | — |
| Inglés | “ ” | ‘ ’ | comillas | — |
| Portugués | « » o “ ” | “ ” o ‘ ’ | travessão — | — |
| Francés | « » | “ ” | tiret — | espacio duro fino antes de `; ! ?` y duro antes de `:` y dentro de « » |
| Alemán | „ “ | ‚ ‘ | comillas | — |

1. La hoja de estilo del proyecto puede cambiar cada valor.
2. Ctrl+Z justo después devuelve lo que se tecleó.
3. `...` pasa a `…`. `--` pasa a raya.

### EDI-12. Unicode y caracteres ocultos

1. El texto se normaliza a NFC al abrir, importar, pegar y buscar.
2. La búsqueda ignora el guion blando y el espacio de ancho nulo.
3. «Mostrar caracteres ocultos» marca espacios duros, dobles, de ancho nulo, guiones blandos, tabuladores y controles de dirección.
4. El menú «Insertar carácter» ofrece raya, semirraya, espacio duro, espacio fino, puntos suspensivos, comillas y los últimos usados.
5. Quitar caracteres ocultos es una operación en bloque, no automática.

### EDI-13. Atajos a gusto

`src/atajos.ts` tiene una sola tabla de acciones. La usan el teclado, la paleta, los menús y la ayuda. Ajustes permite cambiar cada atajo y restaurarlo. La app rechaza un atajo repetido y dice qué acción lo usa.

```ts
interface Accion { id: string; nombre: Clave; atajo?: string; zona: "app" | "editor" | "arbol"; run: () => void }
// Settings.atajos: Record<string, string>   solo los que el usuario cambió
```

### EDI-14. Buscar avanzado y operaciones en bloque

1. La búsqueda añade expresión regular, ámbito (selección, capítulo, libro) y filtro por diálogo o narración.
2. Una expresión no válida muestra el motivo. Una que tarda más de 2 s se cancela en el Worker.
3. Las operaciones en bloque son: cambiar mayúsculas, comillas y rayas, espacios dobles, párrafos vacíos, unir líneas cortadas y quitar caracteres ocultos.
4. Cada operación muestra antes los cambios y su número. Crea una versión previa. Ctrl+Z la deshace en el capítulo abierto.

### EXP-01. Formato en línea completo

`Run` gana cuatro campos opcionales. El lector de bloques es el mismo para Word, EPUB, HTML, Markdown y PDF.

```ts
export interface Run { t: string; b: boolean; i: boolean; nota?: string; u?: boolean; s?: boolean; cod?: boolean; href?: string }
```

| Formato | Subrayado | Tachado | Enlace | Código |
|---|---|---|---|---|
| Word | `w:u` | `w:strike` | `w:hyperlink` con relación | fuente Courier New |
| EPUB y HTML | `<u>` | `<s>` | `<a>` | `<code>` |
| Markdown | `<u>` | `~~` | `[t](url)` | `` ` `` |
| PDF | línea | línea | texto y anotación | Courier |

### EXP-02. Listas reales

`Block` gana `lista?: { nivel: number; ordenada: boolean; inicio?: number }`. Word usa `numbering.xml` y `w:numPr`. EPUB usa `<ul>` y `<ol>` anidados. Markdown usa sangría. El PDF usa sangría por nivel.

### EXP-03. Word con el preajuste elegido

Word toma la fuente, el cuerpo, el interlineado, la sangría, los márgenes, el tamaño de página, el separador y la cabecera de `Ajustes`. El preajuste «Manuscrito editorial» sale con fuente de 12 puntos, doble espacio y cabecera «Apellido / Título / página». Sin ajustes de maquetación, Word sale como hoy.

### EXP-04. Importación simétrica

La importación de Word conserva subrayado, tachado y enlaces. **Prueba:** exportar a Word e importar el resultado da el mismo HTML para todas las marcas de EXP-01 y EXP-02.

### EXP-05. Mensajes en los dos idiomas

Los mensajes de `reglas.ts`, `migrar.ts`, `archivo.ts` y `publicacion.ts` pasan por `i18n.ts`. Una prueba compara las claves de los dos idiomas.

### EXP-06. Importar HTML y Fountain

- **HTML.** El lector acepta `.html` y `.htm`. Usa la limpieza de EDI-10 y el mismo reparto por títulos que Markdown.
- **Fountain.** `desdeFountain(texto)` crea un guion con los elementos de `guion.ts`. Conserva portada, secciones, sinopsis, notas y énfasis.

### EXP-07. Word completo

1. `docProps/core.xml` lleva título, autor, idioma, descripción y materia. La importación los lee.
2. El índice es un campo `TOC` que Word actualiza. El archivo pide la actualización al abrir.
3. Las cabeceras de tabla se repiten en cada página.
4. Las notas al final usan `endnotes.xml`, al importar y al exportar.
5. Citas, texto centrado y pies de imagen usan estilos con nombre.

### EXP-08. Ida y vuelta

`scripts/ida-vuelta.mjs` exporta e importa un capítulo con cada elemento del editor, en Word, Markdown, HTML y Fountain. Compara el HTML de salida con el de entrada. Una tabla declara lo que cada formato no puede guardar. Toda otra diferencia es un fallo.

Shakes marca sus páginas preliminares con el estilo `ShakesPreliminar`. La importación las reconoce y no crea un capítulo con ellas.

## 8. Herramientas propias

### 8.1. Plugins integrados

#### PLU-01. Compilar las herramientas en la app

`plugins/index.ts` carga cada herramienta bajo demanda. Vite crea un bloque por herramienta.

```ts
const cargadores = import.meta.glob<{ default: ToolPlugin }>("./herramientas/*/index.tsx");   // diferido
const fichas = import.meta.glob<Manifiesto>("./herramientas/*/plugin.json", { eager: true, import: "default" });
```

Cada `index.tsx` exporta su herramienta por defecto. Los temas y las estructuras siguen como JSON del catálogo.

**Aceptación.** El bloque `App-*.js` baja de 1459 kB a 850 kB o menos. Las tres advertencias `INEFFECTIVE_DYNAMIC_IMPORT` desaparecen.

#### PLU-02. Retirar lo que protege contra terceros

Borra estas piezas después de que PLU-01 pase todas las pruebas:

- `src/remote.ts`, `src/cjs.ts`, `src/pluginsLock.ts`, `src/extTools.ts` y `scripts/build-plugins.mjs`, con sus pruebas.
- Los 35 archivos `main.js` compilados y el script `plugins` de `package.json`.
- El campo `code` de los plugins guardados en IndexedDB.
- `'unsafe-eval'` y `https://raw.githubusercontent.com` de la CSP. `api.github.com`, `github.com` y `*.githubusercontent.com` se quedan, porque el actualizador los usa. `cdn.jsdelivr.net` se queda por los diccionarios. Se añade `api.crossref.org` (E7).

#### PLU-03. Pestaña «Herramientas»

La pestaña Plugins se llama Herramientas. Cada herramienta tiene un interruptor, no un botón de instalar. Se agrupan por espacio: Planificar, Escribir, Editar y Publicar. Lo que el usuario tenía instalado queda activo. Un identificador retirado se traduce al que lo sustituye.

#### PLU-04. Contrato de los plugins oficiales

```ts
export interface Manifiesto {
  api: 1; id: string; nombre: Bilingue; descripcion: Bilingue; version: string;
  zona: "planificar" | "escribir" | "editar" | "publicar";
  formatos?: Formato[];                       // sin él, sirve a todos (FMT-01)
  permisos: ("leer" | "texto" | "fichas" | "datos" | "red" | "archivos")[];
}
```

1. `ToolHost` da solo las funciones que cubren los `permisos`. Una herramienta con `datos` escribe solo en `ext[<id>]`.
2. La compilación falla si un manifiesto no cumple el tipo o si su `api` no es la actual.
3. Es un límite contra errores propios. No es una barrera contra código hostil.
4. `docs/plugins-oficiales.md` explica cómo crear uno, con un ejemplo que se compila en las pruebas.

#### PLU-05. Un plugin que falla no tumba la app

1. Cada panel, capa y acción corre dentro de `Limite` (NUC-01).
2. Un fallo muestra «Esta herramienta falló» con dos botones: «Reintentar» y «Apagar».
3. Tras dos fallos en una sesión, la herramienta se apaga sola. Sus datos se conservan.
4. El error entra en el diagnóstico (NUC-02) con el identificador y la versión.

### 8.2. Una herramienta por tarea

**Regla de migración.** Precaución: no borres los datos antiguos en la misma versión que los convierte.

1. Al abrir el proyecto, convierte los datos y escribe `ext.migrado[<id>]` con la fecha.
2. Mueve los datos antiguos a `ext.legado[<id>]`.
3. La versión 3.1 borra `ext.legado`.

| Id | Se retira | Se queda | Conversión |
|---|---|---|---|
| UNI-01 | `tramas` (`ext.tramas`) | Historia (`ext.historia.tramas`) | `plots` pasa a `Trama`. Cada par de `map` pasa a un `Beat` con su capítulo, el texto de la nota y la fase. |
| UNI-02 | `inconsistencias` | Continuidad | Su comparación de ojos y pelo pasa a la regla nueva CON-009. La de edad ya existe en CON-006. |
| UNI-03 | `sesion-pomodoro` | Sesiones (`ext.sesiones`) | Sin datos. La sesión gana la opción «Descanso de 5 minutos cada 25». |
| UNI-04 | `notas-margen` | Comentarios | Después de COM-01. Cada `data-nota` pasa a un `Comentario` con su marca. |
| UNI-05 | `linter-estilo`, `repeticiones` | Revisión editorial | Sus motores se quedan como biblioteca. Sus subrayados pasan al menú «Resaltar». |
| UNI-06 | `mesa-edicion` (`ext.edicion`) | Revisión editorial (`ext.editorial`) | `ignorados` se une. `hechos` y `notas` pasan a las pasadas. El informe y las voces pasan a ser vistas. |
| UNI-09 | `dialogo-auto` | Tipografía (EDI-11) | Sin datos. Si estaba activo, la corrección al escribir queda encendida. |
| UNI-07 | `borrador`, `calendario`, `cronologia-mundo` | Ideas, escaleta y cronología | Después de ESC-04 y CRO-01. |

La herramienta `tramas` tiene mejor dibujo que Historia. Por eso Historia adopta su línea de tiempo, sus fases y sus avisos.

```ts
export interface Trama { id: string; nombre: string; abierta: boolean; beats: Beat[]; color?: string; tipo?: "principal" | "subtrama"; desc?: string; fichas?: string[] }
export interface Beat { id: string; texto: string; escenaId?: string; fase?: "planteamiento" | "giro" | "climax" | "resolucion" }
```

#### UNI-08. Menú «Resaltar»

Un solo menú enciende y apaga cada marca: ortografía, fichas, repeticiones, estilo y comentarios. Sustituye a «Sin subrayados». El estado se guarda por espacio de trabajo. En «Borrador», todo empieza apagado salvo la ortografía.

## 9. Escenas, escaleta, fichas y cronología

### ESC-01. Escenas dentro del capítulo

**Comportamiento.** Un capítulo es un texto continuo. Cada corte `* * *` empieza una escena. El árbol muestra las escenas bajo el capítulo si hay más de una. Un clic en una escena lleva el cursor a ese punto.

**Datos.** El corte lleva el identificador de la escena que empieza después de él.

```html
<p>Final de la primera escena.</p>
<hr data-escena="6f1c…">
<p>Inicio de la segunda.</p>
```

```ts
interface Node { /* … */ escenas?: Record<string, DatosEscena>; inicial?: string } // `escenas` sustituye a `escena`; `inicial`: id del primer tramo
interface DatosEscena extends EscenaMeta { titulo?: string; resumen?: string; estado?: Status; fecha?: FechaMundo; meta?: number }
interface Tramo { capId: string; id: string; indice: number; html: string; datos?: DatosEscena }

export function tramos(cap: Node): Tramo[]; // src/tramos.ts
```

**Reglas.**

1. La primera escena usa el `id` del capítulo, salvo que `Node.inicial` diga otro. Las referencias actuales a capítulos siguen válidas sin migrarlas.
2. Un `<hr>` sin identificador recibe uno al abrir el capítulo.
3. Si al pegar se repite un identificador, el editor da uno nuevo al segundo corte. Lo hace con `appendTransaction`.
4. Si se borra un corte, sus datos se quedan en `escenas` hasta la próxima apertura del proyecto. Así Ctrl+Z los recupera.
5. La escena de un guion es un capítulo con un solo tramo. El código la trata igual.
6. La exportación ignora `data-escena`.

**Continuidad.** Las reglas CON trabajan con `Tramo`, no con `Node`. Un capítulo con dos lugares deja de dar un aviso falso.

### ESC-02. Datos de la escena

El panel «Datos de la escena» sigue al cursor. Muestra los datos del tramo donde está el cursor. Si el capítulo tiene un solo tramo, se ve como hoy.

### ESC-03. Operaciones de estructura

| Operación | Atajo | Función en `src/tree.ts` |
|---|---|---|
| Dividir el capítulo en el cursor | Ctrl+Mayús+Intro | `dividir(root, id, antes, despues)` |
| Unir con el siguiente, con un corte en medio | menú | `unir(root, id)` |
| Duplicar | menú | `duplicar(root, id)` |
| Insertar antes o después | menú | `insertar(root, padreId, indice, nodo)` |
| Mover arriba o abajo | Alt+↑, Alt+↓ | `shift` (existe) |
| Mover una escena a otro capítulo | arrastrar | `moverTramo(root, tramoId, capId, indice)` |
| Elegir varios | Ctrl+clic, Mayús+clic | `moverVarios(root, ids, destino)` |

1. El árbol muestra una línea en el punto de destino mientras se arrastra.
2. Toda operación entra en la pila de SEG-06.
3. Dividir y duplicar dan identificadores nuevos a las copias.
4. El botón «+» inserta después de la pieza elegida, no al final.

### ESC-04. Escaleta

La escaleta sustituye al corcho. Es una sola vista con dos formas, tarjetas y tabla. Las dos leen `tramos()`.

- **Columnas de la tabla:** título, resumen, punto de vista, lugar, estado, palabras, meta, fecha y tramas. Se editan en la celda. El usuario elige cuáles ve.
- **Agrupar por:** parte, capítulo, punto de vista, estado o trama.
- **Filtrar por:** texto, punto de vista, estado y etiqueta.
- **Ordenar:** arrastrar cambia el orden del manuscrito. Solo funciona sin filtros y con el grupo «parte» o «capítulo».
- **Teclado:** flechas para moverse, Intro para editar, Alt+flecha para mover.

La configuración se guarda en `ext.escaleta`.

**Migración de `borrador`.** Las ideas pasan a `ext.ideas`. Cada escena pasa a un capítulo vacío con objetivo, conflicto y resultado en sus datos. Los que ya se enviaron al manuscrito (`done`) no se repiten. La premisa, el tema, el final y los beats quedan en «Estructura», dentro de Planificar.

### FIC-01. Fichas a medida

```ts
interface TipoFicha { id: string; nombre: string; base?: CardType; campos: Campo[] }
interface Campo { id: string; nombre: string; tipo: "texto" | "largo" | "opciones" | "ficha"; opciones?: string[] }
interface Card { /* … */ campos?: Record<string, string>; etiquetas?: string[]; imagen?: string }
// project.ext.fichas = { tipos: TipoFicha[] }
```

1. Los 4 tipos actuales se quedan. El usuario puede añadirles campos y puede crear tipos.
2. Borrar un campo oculta sus valores. No los borra hasta que el usuario lo confirma.
3. La imagen se guarda como JPEG de 1200 px de lado mayor como máximo.
4. La lista de fichas tiene búsqueda por nombre, apodo, etiqueta y contenido.
5. `obsidian-sync` exporta los campos y las etiquetas.

### CRO-01. Una sola cronología

La cronología sustituye a la Línea de tiempo, a `calendario` y a `cronologia-mundo`. Tiene tres vistas de los mismos datos: lista, mes y eras.

```ts
interface FechaMundo { año: number; mes?: number; dia?: number; hora?: string }
interface Calendario { nombre: string; meses: { nombre: string; dias: number }[]; semana: string[] }
// project.ext.cronologia = { calendario?: Calendario; antes: string; despues: string; eras: Era[]; hechos: Hecho[] }
export function orden(f: FechaMundo, c?: Calendario): number; // días desde el año 0; sin calendario, gregoriano
```

1. Una fecha puede tener solo el año, o el año y el mes.
2. Un proyecto tiene un calendario. Sin calendario propio, usa el gregoriano.
3. Un calendario propio no tiene años bisiestos en esta versión.
4. Los hechos del mundo, los acontecimientos de Historia y las escenas aparecen juntos. Cada tipo se puede ocultar.
5. Las reglas de continuidad comparan con `orden()`.

**Migración.** `Node.date` en formato ISO pasa a `FechaMundo`. Un texto que no es una fecha se conserva en `escenas[id].notas` y se avisa. Los datos de `cronologia-mundo` ya están en `ext.cronologia` y no cambian. `Acontecimiento.fecha` se convierte igual que `Node.date`.

### COM-01. Comentarios anclados con una marca

```html
<p>El <span data-c="a1b2">cuchillo</span> se detuvo.</p>
```

1. La marca `comentario` es del núcleo y admite solapes (`excludes: ""`).
2. Un comentario puede cubrir varios párrafos.
3. Al editar el texto marcado, el comentario se queda en su sitio.
4. Si se borra todo el texto marcado, el comentario pasa a «Sin ancla» con su cita original.
5. La exportación, la comparación de versiones y el conteo ignoran la marca.
6. El archivo para lectores beta sigue con citas. La importación busca la cita una vez y pone la marca.

**Migración.** Cada comentario con cita busca su texto en el capítulo con `mapaDe`. Si aparece, se pone la marca. Si no aparece, pasa a «Sin ancla». Las marcas `data-nota` de UNI-04 pasan a `data-c`.

### NAR-01. Plan frente a manuscrito

La escaleta gana la vista «Plan y texto». No crea datos nuevos. Compara lo que ya existe.

| Plan | Manuscrito | Aviso |
|---|---|---|
| Presentes de la escena | Menciones detectadas | falta o sobra un personaje |
| Meta de palabras | Palabras reales | desvío mayor del 30 % |
| Beat de una trama | Escena asignada | beat sin escena o escena sin texto |
| Punto de vista | Narrador detectado | no coinciden |

### NAR-02. Ausencias y viajes

- **CON-010.** Un personaje que aparece en tres escenas o más desaparece durante el último tercio del libro. Se puede marcar como «salida intencionada».
- **CON-011.** Un personaje llega a un lugar antes de lo que permite el viaje. Usa `ext.viajes`, con dos lugares y las horas entre ellos. Sin ese dato no hay aviso.

## 10. Corrección lingüística

**Regla del bloque:** un aviso falso cuesta más que un error sin detectar. Ninguna regla entra sin medir su precisión.

### LEN-01. Un solo motor de reglas

`src/lengua/` reúne `mesa-edicion`, `linter-estilo`, `repeticiones` y `pasadas`. Todas las vistas leen los mismos hallazgos.

```ts
export interface ReglaLengua {
  id: string; version: number; idiomas: Idioma[]; pasada: Pasada; gravedad: Gravedad;
  porque: Bilingue; ejemplo: { mal: string; bien: string };
  buscar: (p: Parrafo, ctx: Contexto) => Hallazgo[];
}
export interface Hallazgo { regla: string; from: number; to: number; sug?: string[]; segura?: boolean }
```

Cada aviso muestra el motivo, el ejemplo y las sugerencias. Las claves de lo ignorado conservan su formato, así que nada ignorado vuelve a salir.

### LEN-02. Cinco idiomas con reglas propias

Cada idioma vive en su archivo: `es.ts`, `en.ts`, `pt.ts`, `fr.ts` y `de.ts`. Se carga solo el de la obra.

| Familia | es | en | pt | fr | de |
|---|---|---|---|---|---|
| Tipografía y espacios | sí | sí | sí | sí | sí |
| Palabra doble y repeticiones cercanas | sí | sí | sí | sí | sí |
| Muletillas y redundancias | sí | sí | sí | sí | sí |
| Homófonos frecuentes | sí | sí | sí | sí | sí |
| Determinante con nombre | sí | a/an | sí | sí | artículo con nombre |
| Sujeto con verbo | sí | sí | sí | sí | sí |
| Coma entre sujeto y verbo, y vocativo | sí | no | sí | no | no |
| Coma ante subordinada | no | no | no | no | sí |
| Mayúscula en nombres | no | no | no | no | sí |

Un idioma sin archivo propio usa solo tipografía, palabra doble y repeticiones. La app lo dice en Ajustes de la obra.

### LEN-03. Concordancia con léxico

Las reglas actuales adivinan el género por la terminación. Por eso «Los niño» no se detecta.

1. Un léxico compacto da categoría, género, número y persona de cada palabra.
2. El léxico se genera con `scripts/lexico.mjs` y se guarda comprimido, un archivo por idioma.
3. **Precaución:** comprueba la licencia de la fuente antes de usarla. Debe ser compatible con GPL-3.0.
4. La regla calla si una palabra tiene dos lecturas posibles que cambian el resultado.
5. Las reglas cubren tres casos: determinante con nombre, nombre con adjetivo y sujeto con verbo.

**Primera tarea.** Prueba dos fuentes para el español: las marcas de Hunspell y un diccionario morfológico libre. Elige con LEN-04. Si ninguna llega a la meta, vuelve a la decisión E4 antes de seguir.

### LEN-04. Medir la precisión

`corpus-lengua/<idioma>.json` guarda frases correctas e incorrectas, con la familia de cada error. Entra en git, porque no contiene texto de terceros. Un hablante o una gramática debe respaldar cada frase.

| Medida | Meta por idioma |
|---|---|
| Frases correctas | 200 como mínimo |
| Frases incorrectas | 100 como mínimo |
| Frases correctas con un aviso de gravedad alta | 3 % como máximo |
| Errores detectados en las familias declaradas | 60 % como mínimo |

La prueba falla si una regla nueva empeora la primera medida. Las 24 frases de la auditoría entran como primer grupo.

### LEN-05. Ignorar, diccionarios y hoja de estilo

1. Un aviso se puede ignorar aquí, en el capítulo, en la obra o apagando la regla.
2. El diccionario del usuario pasa de `localStorage` a IndexedDB. Se puede ver, editar, importar y exportar como `.txt`.
3. «Añadir a la obra» guarda la palabra en la hoja de estilo, que viaja con el `.shks`.
4. La hoja de estilo reúne grafías, términos, comillas, rayas, números y mayúsculas. Se puede copiar a otro proyecto.

### LEN-06. Métricas y perfiles

**Métricas por capítulo.**

| Métrica | Cálculo |
|---|---|
| Legibilidad | es: Szigriszt-Pazos. en: Flesch. fr: Kandel-Moles. de: Amstad. pt: Flesch adaptado. Otros: no se muestra. |
| Longitud de oraciones y párrafos | mediana, percentil 90 y máximo |
| Variedad de vocabulario | formas distintas en ventanas de 500 palabras |
| Construcciones repetidas | tres frases seguidas con el mismo inicio o la misma longitud |
| Diálogo | porcentaje por capítulo y por personaje |

**Perfiles.** Un perfil es una lista de reglas con su gravedad. Hay cuatro de serie: Borrador, Narrativa, Académico y Periodístico. El usuario puede crear otros. Se guardan en `ext.editorial.perfil`.

## 11. Control de cambios

### REV-01. Registrar los cambios

**Comportamiento.** El botón «Registrar cambios» marca todo lo que se escribe, borra o da formato. Lo borrado sigue visible y tachado.

```html
<p>El <del data-r="a1">viejo</del><ins data-r="a2">antiguo</ins> faro.</p>
```

```ts
// ext.revisiones
interface Cambio { id: string; tipo: "ins" | "del" | "formato" | "parrafo"; autor: string; fecha: string; antes?: string[] } // antes: marcas previas
```

1. `ins`, `del` y `formato` son marcas del núcleo. Un `appendTransaction` convierte cada edición en marcas.
2. Borrar algo insertado en la misma revisión lo quita de verdad.
3. Dividir o unir párrafos se guarda en el atributo `data-rp` del párrafo.
4. Una sustitución es un `del` y un `ins` contiguos con el mismo autor. Se resuelve de una vez.
5. Cambios seguidos del mismo autor y tipo comparten identificador.
6. `textoDe` ignora `del`. Así el conteo, la búsqueda, las menciones y los análisis ven el texto final.
7. La exportación usa el texto final, salvo que el usuario elija Word con revisiones.

**Límite.** Los cambios de estructura de una tabla no se registran. La app lo avisa y crea una versión previa.

### REV-02. Resolver y navegar

1. Acepta o rechaza un cambio, la selección, un capítulo o toda la revisión. También se puede filtrar por autor.
2. F7 y Mayús+F7 van al cambio siguiente y al anterior, también entre capítulos.
3. Un clic en un cambio abre un globo con autor, fecha, «Aceptar» y «Rechazar».
4. Resolver toda la revisión crea una versión previa.
5. La vista cambia entre «Con marcas», «Final» y «Original».

### REV-03. Historial de decisiones

`ext.decisiones` guarda cada resolución: fecha, capítulo, texto anterior, texto nuevo, autor y resultado. El tope es de 5000 y se quitan las más antiguas. El panel permite buscar, filtrar y exportar a CSV.

### REV-04. Revisiones y comentarios en Word

| Elemento | Exportar | Importar |
|---|---|---|
| Inserción | `w:ins` | marca `ins` con autor y fecha |
| Eliminación | `w:del` con `w:delText` | marca `del` |
| Formato | `w:rPrChange` | marca `formato` |
| Marca de párrafo | `w:rPr` con `w:ins` o `w:del` | `data-rp` |
| Movimiento | `w:del` y `w:ins` | `moveFrom` pasa a `del` y `moveTo` pasa a `ins` |
| Comentario y respuesta | `comments.xml` con su intervalo | comentario anclado (COM-01) |

Al importar, la app pregunta: «Conservar las revisiones», «Aceptar todas» o «Rechazar todas». **Aceptación:** F44 y F45 no se reproducen. Un archivo de Shakes con revisiones se abre en Word y muestra las mismas.

### REV-05. Comparar versiones

`revision.ts` crea marcas de REV-01 en lugar de su propia sesión. Queda un solo sistema para comparar, revisar lo que devuelve un editor y registrar.

1. Un cambio de formato dice «negrita», no repite la palabra.
2. Un párrafo igual en otro sitio sale como «movido».
3. Una sesión antigua en `ext.revision` se convierte al abrir el proyecto.

## 12. Investigación y bibliografía

El módulo vive en `src/investigacion/`. Aparece en ensayo, artículo y novela. En los demás formatos se puede encender.

### INV-01. Fuentes

```ts
// ext.fuentes
interface Fuente {
  id: string; tipo: "libro" | "capitulo" | "articulo" | "web" | "tesis" | "prensa" | "audiovisual" | "otro";
  autores: { apellido: string; nombre?: string; rol?: "autor" | "editor" | "traductor" }[];
  titulo: string; contenedor?: string; editorial?: string; lugar?: string; fecha?: string; volumen?: string; numero?: string;
  paginas?: string; doi?: string; isbn?: string; url?: string; consultado?: string; idioma?: string; etiquetas?: string[]; adjunto?: string;
}
```

Los campos siguen los nombres de CSL-JSON al importar y exportar. La lista se puede buscar, ordenar y filtrar. Dos fuentes con el mismo DOI o ISBN se señalan como posibles duplicados.

### INV-02. Importar y exportar

- **Sin conexión.** Lee y escribe BibTeX, RIS y CSL-JSON.
- **Con conexión.** «Buscar DOI» consulta `api.crossref.org`. Solo se envía el DOI.

### INV-03. Documentos PDF

1. Una fuente puede tener un PDF. En el escritorio se guarda la ruta. En la web se guarda una copia en IndexedDB.
2. El PDF no entra en el `.shks`. Entra en la copia completa (SEG-11).
3. El PDF se abre en el visor del sistema o del navegador, en la página de la nota. No se añade un visor propio.
4. Si el archivo cambió de sitio, la app pide buscarlo.

### INV-04. Notas de investigación

```ts
// ext.notasInv
interface NotaInv { id: string; tipo: "cita" | "parafrasis" | "idea"; fuenteId?: string; pagina?: string; texto: string; comentario?: string; capitulos: string[]; etiquetas?: string[] }
```

Una nota se inserta en el texto con un botón. La cita entra con comillas o como bloque, según su longitud y el estilo. `notas-laterales` sigue para abrir un archivo externo.

### INV-05. Citas y bibliografía

```html
<p>El faro cambió de dueño <cite data-f="f1" data-p="23"></cite>.</p>
```

1. La cita guarda el identificador de la fuente y la página. El texto visible se calcula con el estilo elegido.
2. Cambiar una fuente o el estilo actualiza todas las citas y la bibliografía.
3. La bibliografía sale sola al final del libro o de cada capítulo.
4. Los estilos son APA 7, MLA 9, Chicago (autor-fecha y notas), IEEE e ISO 690. Viven en `src/investigacion/estilos.ts`, sin dependencia nueva. `citeproc` se descarta: es AGPL 1.0 o CPAL y no es compatible con GPL-3.0.
5. En estilos de notas, la cita crea una nota al pie o al final (MAQ-01).
6. Word recibe el texto de la cita. No recibe campos de Zotero.

**Prueba.** Cada estilo tiene 20 casos o más: uno, dos y muchos autores, sin fecha, sin autor, capítulo, web y traducción. Cada caso se copia del manual del estilo y nombra su sección.

### INV-06. Control de citas

El control muestra cuatro listas: citas a una fuente borrada, fuentes sin citar, citas textuales sin fuente y citas textuales sin página. Una cita textual sin fuente es un bloque de cita o un entrecomillado de 8 palabras o más, fuera de un diálogo. El control previo (MAQ-11) incluye estas listas.

## 13. Publicación y maquetación

**Regla del bloque:** ningún texto sale de la caja sin un aviso. El control previo lo comprueba en cada PDF.

### MAQ-01. Notas largas, al pie y al final

1. Una nota que no cabe continúa en la página siguiente, sobre las notas nuevas. Deja dos líneas como mínimo en cada parte.
2. Una línea separadora más larga indica la continuación.
3. `Ajustes.notas` elige «pie», «final de capítulo» o «final del libro». Word y EPUB respetan la elección.

**Aceptación.** La nota de 1100 palabras de la auditoría no deja textos fuera de la página.

### MAQ-02. Tablas

1. Las filas de cabecera se repiten en cada página.
2. Una fila que no cabe en una página se divide entre líneas. Las demás no se dividen.
3. El ancho de las columnas sale del contenido, con un mínimo de la palabra más larga.
4. Se respetan `colspan` y `rowspan`.

### MAQ-03. Páginas maestras y secciones

```ts
interface Maestra { id: string; nombre: string; izq: Adornos; der: Adornos; margenes?: Margenes; columnas?: 1 | 2 }
interface Adornos { cabeza: [string, string, string]; pie: [string, string, string] } // con {folio} {obra} {parte} {capitulo} {autor}
interface Seccion { desde: string; maestra: string; folio?: "arabigo" | "romano" | "sin"; reinicia?: boolean; abre?: "impar" | "par" | "siguiente" }
```

1. Los preajustes actuales pasan a ser maestras. Un proyecto sin cambios se compone igual que hoy.
2. Los preliminares usan romanos si el usuario lo elige.
3. El editor gana «Salto de página», que se guarda como `<hr data-salto>`.

### MAQ-04. Rótulos en el idioma de la obra

`rotulos` añade francés, alemán, portugués e italiano. Cada rótulo se puede cambiar en la maquetación. Un idioma sin rótulos usa el inglés y el control previo lo avisa.

### MAQ-05. Imágenes con pie

1. La imagen gana pie, texto alternativo, tamaño (columna, ancho o página) y posición.
2. Toda imagen que no sea JPEG se convierte antes de componer. Si falla, el control previo da un error con su nombre.
3. PDF, Word, EPUB y HTML llevan el pie. En EPUB usa `<figure>` y `<figcaption>`.
4. El original se guarda con 300 ppp al ancho de la caja. Hoy se reduce a 1600 px.

### MAQ-06. Fuentes

1. El PDF incrusta solo los glifos usados.
2. Las versalitas y las cifras elzevirianas usan `smcp` y `onum` si la fuente los tiene.
3. Las fuentes `.otf` con contorno CFF se admiten, incrustadas como `FontFile3`.
4. Un glifo que falta se busca en una fuente de reserva. Si tampoco está, el control previo lo lista.
5. **Precaución:** la app lee `fsType` de la fuente propia. Si la licencia prohíbe incrustarla, da un error.

### MAQ-07. PDF para imprenta

| Elemento | Resultado |
|---|---|
| Cajas | `TrimBox` es el tamaño final. `BleedBox` añade el sangrado. `MediaBox` añade las marcas. |
| Sangrado | 3 mm o el valor de la imprenta, en cubierta e interior |
| Marcas de corte | opcionales, fuera del sangrado |
| Color | texto en `DeviceGray`, imágenes en `ICCBased` sRGB |
| Intención de salida | `GTS_PDFX` con el perfil ICC de la imprenta, incrustado |
| Metadatos | XMP con `GTS_PDFXVersion` «PDF/X-4» y `Trapped` |
| Enlaces | ninguno |

El usuario carga el `.icc` de su imprenta. Shakes no incluye perfiles hasta comprobar su licencia. Sin perfil, el archivo sale como PDF normal y no se anuncia como PDF/X-4.

**Aceptación.** `pdfinfo -box` da el tamaño final correcto. Un control comercial o de la imprenta acepta el interior y la cubierta (E6).

### MAQ-08. PDF para pantalla

El PDF de lectura lleva marcadores, enlaces en el índice y en las notas, idioma y título. No se etiqueta para PDF/UA en esta versión.

### MAQ-09. EPUB semántico y accesible

1. El índice anida partes, capítulos y escenas con título. Añade `landmarks`.
2. Portada, prólogo, notas, bibliografía, índice y glosario llevan `epub:type` y su `role`.
3. El paquete lleva los metadatos `schema.org` de accesibilidad y un resumen.
4. `Meta` gana ISBN, editorial, descripción, materias, colección, número, derechos y colaboradores. EPUB, Word, PDF y HTML los usan.
5. El texto alternativo de la portada usa el idioma y el título de la obra.
6. Un tramo en otro idioma lleva `lang`.

**Aceptación.** EPUBCheck da cero errores en todos los proyectos del corpus.

### MAQ-10. Índice analítico y glosario

- **Índice analítico.** `<span data-idx="faro!historia">` marca una entrada, con subentradas tras `!`. La app propone marcas para fichas y términos. El PDF muestra páginas y agrupa seguidas («12-15»). EPUB usa enlaces.
- **Glosario.** Sale de los términos de la hoja de estilo que tienen definición. El orden sigue el idioma de la obra.

### MAQ-11. Control previo

`controlPrevio` recibe también la `Maqueta` y los ajustes.

| Gravedad | Comprobación |
|---|---|
| Error | texto o imagen fuera de la caja, glifo que falta, fuente sin permiso, imagen ilegible, cita a fuente borrada, revisión sin resolver |
| Aviso | imagen con menos de 300 ppp, margen interior pequeño para las páginas, ISBN con dígito incorrecto, falta de texto alternativo, título o autor, capítulo vacío, lomo sin confirmar |

Un error impide PDF/X-4 y EPUB. El usuario puede exportar otros formatos con el aviso delante. Cada línea lleva al lugar del problema.

### MAQ-12. Versos largos

Un verso que no cabe continúa con sangría francesa. Una estrofa no se parte si cabe en la página siguiente.

## 14. Herramientas por formato

### FMT-01. Cada formato muestra lo suyo

El manifiesto declara `formatos` (PLU-04). La pestaña Herramientas, la paleta y los modos muestran solo lo que sirve a la obra. «Ver todas» quita el filtro. Nada se borra al cambiar de formato.

| Formato | Herramientas principales |
|---|---|
| Novela | escaleta, tramas, arcos, continuidad, cronología, ritmo |
| Cuento | escaleta corta, extensión, progresión |
| Poesía | métrica, rima, estrofas |
| Ensayo | argumentos, fuentes, citas, índice analítico |
| Artículo | estructura, legibilidad, fuentes, resumen |
| Diario | entradas por fecha, cronología |
| Epistolar | corresponsales, secuencia |
| Cine y serie | desglose, reparto, Fountain |
| Teatro | actos, reparto, parlamentos |
| Cómic | páginas, viñetas, densidad de texto |
| Radio y pódcast | voces, guía de sonido, duración |

### FMT-02. Poesía

`src/metrica.ts` es puro y tiene pruebas.

```ts
export interface VersoMedido { silabas: number; gramaticales: number; sinalefas: number[]; final: "aguda" | "llana" | "esdrujula"; rima?: string }
export function medir(verso: string, idioma: "es" | "pt" | "fr"): VersoMedido;
export function esquema(estrofa: string[], idioma: string): { rima: string; tipo: "consonante" | "asonante" | "libre"; forma?: string }; // «ABBA», «soneto»
```

1. El margen del editor muestra las sílabas y la letra de rima de cada verso.
2. Un clic en una sinalefa la rompe o la une. La elección se guarda en el poema.
3. Español, portugués y francés tienen medida completa. Inglés y alemán muestran una estimación de sílabas, sin pies métricos.

**Aceptación.** 100 versos de dominio público con medida conocida, 95 % de acierto en español.

### FMT-03. Ensayo y artículo

El panel «Argumento» une tesis, afirmaciones, evidencias y objeciones. Cada evidencia puede llevar una fuente (INV-01) y un lugar del texto. Avisa de afirmaciones sin evidencia y de evidencias sin fuente. El artículo añade resumen, palabras clave y longitud objetivo.

### FMT-04. Diario y novela epistolar

- **Diario.** La fecha de la entrada es un dato (`FechaMundo`), no solo el título. La cronología muestra las entradas y los días sin entrada. Una entrada fuera de orden se avisa.
- **Epistolar.** Cada carta tiene remitente, destinatario, lugar, fecha y carta a la que responde. La vista «Correspondencia» muestra el hilo de cada pareja. Avisa si una respuesta es anterior a la carta que contesta.

### FMT-05. Guion, teatro, cómic y audio

| Formato | Se añade |
|---|---|
| Cine y serie | importar Fountain (EXP-06), escenas por lugar y momento |
| Teatro | lista de personajes con descripción, parlamentos y palabras por personaje y acto |
| Cómic | viñetas por página, palabras por viñeta y aviso de exceso |
| Radio y pódcast | lista de voces, guía de sonidos y músicas, duración estimada por escena |

Las cuatro vistas salen de `lineas()` y `reparto()`, que ya existen. No crean datos nuevos, salvo la descripción del reparto.

### FMT-06. Novela y cuento

La novela usa ESC, UNI-01 y NAR. El cuento añade un límite de palabras de la convocatoria, una barra de progreso y la proporción de cada parte frente a su plantilla.

## 15. Interfaz

### INT-01. Contraste

Una prueba recorre todos los temas en los dos modos. El texto normal necesita 4,5:1 sobre cada fondo que usa. Los 21 casos actuales se corrigen con el mismo tono y otra luminosidad. `forced-colors` tiene su propio bloque de estilos.

### INT-02. Tamaño y adaptación

1. Ajustes ofrece un tamaño de interfaz de 80 % a 150 %. El escritorio usa el zoom del webview. La web remite al zoom del navegador.
2. La página no se ensancha más que la ventana a 375 px.
3. Todo botón mide 24 × 24 px como mínimo, y 44 × 44 px con puntero táctil.
4. Con menos de 760 px, el árbol y los paneles se abren sobre el texto, no a su lado.

### INT-03. Teclado y lector de pantalla

1. Toda acción se alcanza con el teclado. Las pestañas usan flechas.
2. El foco vuelve a su origen al cerrar un panel o un diálogo.
3. Los cambios de guardado, de exportación y de revisión se anuncian.
4. Las marcas de revisión y de corrección tienen un nombre que el lector puede leer.
5. `docs/prueba-accesibilidad.md` lista los recorridos con NVDA y con VoiceOver.

### INT-04. Estados y confirmaciones

`src/Estado.tsx` da tres piezas: cargando con progreso, vacío con una acción y error con «Reintentar». Todos los paneles las usan. Una confirmación destructiva nombra lo que se borra, dice cómo recuperarlo y no pone el foco en «Aceptar».

## 16. Núcleo, seguridad y privacidad

### NUC-01. Un fallo no deja la pantalla en blanco

1. El proyecto de IndexedDB pasa por la misma validación que un archivo. Hoy entra casi sin control.
2. `Limite` es un componente que captura errores de dibujo. Envuelve la app, cada pestaña y cada herramienta.
3. Un fallo de la app muestra la pantalla de recuperación de SEG-04. Un fallo de una pestaña deja las demás en uso.

**Aceptación.** Con una ficha `name: null`, la app abre, la ficha sale como «Sin nombre» y el texto está completo.

### NUC-02. Diagnóstico local

`src/diagnostico.ts` guarda los últimos 200 sucesos: fecha, versión, origen y mensaje. `anotar(origen, error)` sustituye a cada captura silenciosa. `error` y `unhandledrejection` también entran.

1. Un registro nunca contiene texto del manuscrito, títulos, nombres ni rutas.
2. Ajustes › Recuperación permite verlo, copiarlo y borrarlo. No se envía solo.
3. Una captura que afecta a datos muestra además un aviso.

### NUC-03. Núcleo sin dependencias de herramientas

1. `_comun`, `linter-estilo/reglas`, `ortografia/revisar`, `guion/guion` y `guion/pdf` pasan a `src/`.
2. Una prueba falla si un archivo de `src/` importa de `plugins/`, salvo el catálogo.
3. `App.tsx` se reparte en `useProyecto`, `useGuardado`, `useAtajos`, `useBusqueda` y `usePaneles`. Meta: 300 líneas o menos en `App.tsx`.
4. El reparto no cambia el comportamiento. Las pruebas pasan antes y después de cada paso.

**Resultado.** Las utilidades están en `src/comun/` y `src/guion/`. `App.tsx` tiene 90 líneas. `src/useApp.ts` une los ganchos, que son los cinco de la lista más `usePlugins` y `useSesion`. Las piezas de la ventana son `Paginas`, `Cabecera`, `Lateral`, `StatusBar` y `acciones`. La prueba del punto 2 es `src/arquitectura.test.ts`.

### NUC-04. Dependencias

Actualiza las versiones menores en el primer bloque, con las pruebas delante. TypeScript 7 queda fuera de esta versión. La integración continua ejecuta `npm audit` y `cargo audit`, y falla con gravedad alta.

### NUC-05. Documentación técnica

`current-state.md`, `domain-map.md` y `threat-model.md` describen la 3.0.0. La guía explica dónde viven los datos y que las copias no van cifradas. Una prueba comprueba que cada archivo que citan existe.

### NUC-06. Caché sin conexión

El nombre de la caché de `sw.js` lleva la versión de la app. Al activarse, borra las cachés anteriores. La app avisa cuando hay una versión nueva lista y no recarga sola.

### PRI-01. Conexiones a la vista

1. La CSP de la 3.0 no admite `'unsafe-eval'` ni imágenes `https:`. Una imagen externa importada se descarga solo si el usuario lo acepta.
2. Ajustes › Privacidad dice «Shakes no recoge datos» y lista cada conexión: actualizaciones, diccionarios y DOI. Cada una se puede apagar.
3. «Borrar todos los datos de este equipo» pide confirmación y ofrece antes la copia completa.

### PRI-02. Límites al importar

| Límite | Valor |
|---|---|
| Archivo de Word, HTML, Markdown o `.zip` | 60 MB |
| Total descomprimido | 200 MB |
| Entradas de un `.zip` | 5000 |
| Profundidad de listas y tablas | 20 |

Un nombre de entrada con ruta absoluta o `..` detiene la importación. Un límite superado da un mensaje con el motivo.

### PRI-03. Diccionarios comprobados

La dirección de cada diccionario lleva versión exacta. `src/huellas.ts` guarda su SHA-256. Un archivo que no coincide se descarta. Portugués, francés y alemán se incluyen en el instalador de escritorio, así la corrección funciona sin conexión desde el inicio.

## 17. Formato de archivo 3

El bloque 4 sube `schemaVersion` a 3. Es la única migración de la versión. Los datos sin efecto en el texto van en `ext`.

| Cambio | Migración de 2 a 3 |
|---|---|
| `Node.escena` | Pasa a `Node.escenas[<id del capítulo>]`. |
| `Node.date` | Pasa a `FechaMundo` en la primera escena. |
| `<hr>` en el texto | Recibe `data-escena`. |
| `Comentario` | Su ancla pasa a `data-c`. |
| Marcas `ins`, `del`, `cite`, `data-rp`, `data-idx` y `data-salto` | Nuevas. No hay nada que convertir. |
| `ext.revision` | Pasa a marcas de REV-01. |
| `suma` en el sobre | Se calcula al guardar por primera vez. |
| `Meta` | Gana campos opcionales (MAQ-09). |
| `ext.borrador` y las fechas de `ext.historia` | Sección 9. |

1. Antes de escribir en formato 3, Shakes guarda el original como `<nombre>.shks.2.x.bak` y en `bak:<id>`.
2. Shakes 2.x se niega a abrir un archivo 3. Ya lo hace hoy con un esquema mayor.
3. La migración es una función pura en `src/core/format/migrar.ts`. Ejecutarla dos veces da el mismo resultado.
4. `docs/formato-shks-2x.md` pasa a `docs/formato-shks.md` y describe los dos esquemas.

## 18. Pruebas

### 18.1. Cambios en las pruebas

- **QA-01.** `scripts/test.mjs` ejecuta los archivos en paralelo, con un máximo de `os.availableParallelism()`. Hoy tarda 33 s porque los ejecuta uno por uno.
- **QA-02.** `scripts/e2e.mjs` prueba la compilación en Edge sin ventana, por CDP. Las pruebas con jsdom no vieron F01, porque no pasan por la pantalla de inicio con un proyecto abierto.
- **QA-03.** La migración 2 a 3 se prueba con todos los proyectos de `corpus/`. Comprueba palabras, fichas, comentarios y referencias antes y después.
- **QA-04.** `docs/prueba-escritorio.md` lista los recorridos manuales en Windows y macOS: abrir, guardar, cerrar con cambios, conflicto, archivo de solo lectura y disco lleno.
- **QA-05.** La integración continua descarga EPUBCheck y valida los EPUB de los proyectos de ejemplo. El PDF se revisa con pruebas propias: cajas, fuentes, XMP, intención de salida y texto dentro de la caja.

### 18.2. Recorridos obligatorios en el navegador

| Recorrido | Resultado |
|---|---|
| Escribir sin archivo y crear otro proyecto | El primero está en «Sin archivo». |
| Escribir sin archivo y abrir un `.shks` | El primero está en «Sin archivo». |
| Escribir y recargar antes de 100 ms | El texto está. |
| Abrir el mismo proyecto en dos pestañas | La segunda es de solo lectura. |
| Borrar un capítulo, seguir en otro y restaurar | Vuelve a su sitio. El texto nuevo sigue. |
| Dañar `proj:<id>` y arrancar | Aparece la pantalla de recuperación. |
| Hacer fallar una herramienta al dibujar | Solo falla su panel. El texto sigue. |
| Pegar un documento de Word con listas y notas | Entran como listas y notas. |
| Registrar cambios, exportar a Word e importar | Están las mismas revisiones. |
| Citar una fuente y cambiar de estilo | Cambian la cita y la bibliografía. |
| Exportar a PDF una nota y una fila más altas que la página | Todo queda dentro de la caja. |
| Usar la app a 375 px y solo con el teclado | No hay desborde. Todo se alcanza. |

### 18.3. Criterios de cada bloque y de la versión

Un bloque entra en `develop` solo si cumple todo esto:

1. Todas las pruebas, `tsc`, la compilación y el corpus pasan.
2. Sus requisitos cumplen la aceptación. Cada falla con **L** tuvo antes una prueba que fallaba.
3. `bench-tecleo` no empeora más del 10 % respecto al bloque anterior.
4. Los recorridos de 18.2 que ya existen pasan en Edge.

La versión 3.0.0 se publica solo si además cumple esto:

1. Los 15 bloques están en `develop`.
2. Se cumplen las metas de REN-08 y de LEN-04.
3. QA-04 pasa a mano en Windows y en macOS.
4. Un control comercial o de la imprenta acepta un PDF/X-4 de interior y otro de cubierta.
5. La auditoría se repite y no queda ningún punto en «Falla».
6. `CHANGELOG.md` y la guía describen lo que cambió para el usuario.

## 19. Orden de trabajo

Cada bloque es una rama desde `develop`, con un commit por requisito y un PR. `develop` no se etiqueta hasta el final. Una corrección urgente de la 2.1 sale del tag `v2.1.0`.

| Bloque | Contenido | Requisitos, en orden |
|---|---|---|
| 1 | Base | QA-01, QA-02, NUC-04, REN-06, NUC-01, NUC-02, EDI-02 |
| 2 | Datos | SEG-01, SEG-02, SEG-08, SEG-04, SEG-10, SEG-09, SEG-03, SEG-05, SEG-06, SEG-07, SEG-11 |
| 3 | Velocidad | REN-01, REN-02, REN-04, REN-03, REN-05, EDI-01, NUC-03 |
| 4 | Formato 3 | ESC-01, COM-01, REV-01, las marcas de INV-05, MAQ-03 y MAQ-10, FIC-01, CRO-01, QA-03 |
| 5 | Herramientas | PLU-01, PLU-04, PLU-05, PLU-03, PLU-02, UNI-01, UNI-02, UNI-03, UNI-08, FMT-01 |
| 6 | Editor | EDI-08, EDI-03, EDI-04, EDI-05, EDI-06, EDI-07, EDI-10, EDI-12, EDI-11, UNI-09, EDI-13, EDI-14 |
| 7 | Lengua | LEN-04, LEN-01, LEN-03, LEN-02, LEN-05, LEN-06, UNI-05, UNI-06, REN-07 |
| 8 | Revisión | REV-02, REV-03, REV-05, UNI-04 |
| 9 | Narrativa | ESC-02, ESC-03, ESC-04, UNI-07, NAR-01, NAR-02 |
| 10 | Investigación | INV-01, INV-02, INV-04, INV-05, INV-03, INV-06 |
| 11 | Intercambio | EXP-01, EXP-02, EXP-04, EXP-03, EXP-07, REV-04, EXP-06, EXP-05, EXP-08 |
| 12 | Publicación | MAQ-01, MAQ-02, MAQ-05, MAQ-04, MAQ-12, MAQ-03, MAQ-06, MAQ-10, MAQ-07, MAQ-08, MAQ-09, MAQ-11 |
| 13 | Formatos | FMT-02, FMT-03, FMT-04, FMT-05, FMT-06 |
| 14 | Interfaz | EDI-09, INT-04, INT-01, INT-02, INT-03 |
| 15 | Cierre | PRI-01, PRI-02, PRI-03, NUC-05, NUC-06, REN-08, QA-04, QA-05 |

**Avance.** Los bloques 1, 2, 3, 4 y 5 están implementados en la rama `feat/base-3.0`. NUC-04 se hizo al final, en `feat/editor-3.0`. Los bloques 6 a 15 están en la rama `feat/editor-3.0`. REN-04 cambió de forma: su sección lo explica. Las menciones se calculan cuando el texto pasa al proyecto, 400 ms después de la última letra. El historial de deshacer es del editor principal: la vista continua y el lado derecho de la vista dividida tienen el suyo, que termina al cerrar esa vista. Una parte del bloque 14 y EDI-08 se adelantaron con el rediseño de la interfaz (`docs/ux/interface-audit.md`). `src/ui/` sustituye a `src/Estado.tsx`, y la interfaz se escala por CSS, sin el zoom del webview. De INT-03 falta el recorrido con NVDA y VoiceOver, que hace una persona. Dividir, unir y duplicar entran en la pila de SEG-06 cuando existan (bloque de estructura). La copia completa de SEG-11 llevará los adjuntos cuando exista INV-03.

**Avance del bloque 4.** `docs/formato-shks.md` describe el formato 3. Estas decisiones completan la especificación:

- **Migración.** `file.esquema` dice qué formato tiene el proyecto en memoria. El `id` de un separador antiguo es `<id del capítulo>~<número>`. Así dos migraciones dan el mismo resultado.
- **Fechas.** Una fecha que no se puede leer pasa a las notas de la escena, y la app avisa una vez. Los hechos del mundo admiten mes, día y hora.
- **Escenas.** La primera escena usa el `id` de su capítulo. El árbol abre solo las escenas del capítulo elegido.
- **Registro.** `data-rp` guarda los saltos de párrafo y los bloques enteros. La marca de formato es `<span data-rf>`. No se registran el tipo de párrafo, las listas ni las citas.
- **Límites del registro.** Un cambio en la estructura de una tabla o en un bloque de código no se registra. La app avisa y guarda una versión previa, como mucho una cada 10 minutos por capítulo.
- **Qué se registra.** Lo que escribes y «Reemplazar todo» se registran. Lo que hacen las herramientas y las restauraciones no.
- **Autores.** `ext.revisiones` conserva el autor y la fecha de los cambios resueltos. Una versión puede tener todavía su marca.
- **Fichas.** Un campo borrado queda oculto hasta que confirmas. Un tipo solo se borra si ninguna ficha lo usa. Un tipo propio se basa en uno de la app.
- **Continuidad.** CON-004 usa las fechas si las dos escenas la tienen. Si no, usa el orden del libro.

**Avance del bloque 5.** `docs/plugins-oficiales.md` describe el contrato. Estas decisiones completan la especificación:

- **Manifiestos.** Cada uno es `manifiesto.ts`, no `plugin.json`. Así `tsc` falla si no cumple el tipo.
- **Datos.** El campo `clave` conserva el nombre antiguo de los datos en `ext`, si no es el `id`.
- **Host.** `setTexto` cambia solo el manuscrito y las versiones. `setDatos` cambia solo `ext[clave]`. Una prueba compara los permisos con el código.
- **Fallos.** La protección cubre también las marcas y los atajos del editor. Una herramienta que no carga en 8 segundos no retiene el texto.
- **Paquetes.** Los temas y las estructuras ya no se descargan de GitHub. Aún se añaden desde un archivo.
- **Formatos.** El filtro usa la obra abierta. Una página abierta no se cierra al cambiar de obra.
- **Tramas.** La conversión se hace en cada apertura si `ext.tramas` existe, también en un proyecto del formato 3. Una trama con fase de resolución entra como cerrada.
- **CON-009.** Compara el color, el largo y la forma. No opina si la frase nombra a dos personajes.
- **Resaltar.** Las muletillas tienen su propia marca. Al empezar, «Concentración» se comporta como «Borrador». Ajustes cambia una marca en todos los espacios.
- **Descanso.** El ciclo de 30 minutos empieza con la sesión.
- **Tamaño.** `App-*.js` mide 417 kB.
- **Medidas.** La mediana y el percentil 95 cumplen el límite del 10 %. El máximo con 501 000 palabras es de una sola letra de cada 40: de 78 a 97 ms. El bloque 4 dio de 55 a 94 ms. Queda por estudiar en REN-08.

**Avance del bloque 6.** Estas decisiones completan la especificación:

- **Bloques de texto.** `src/bloques.ts` da el texto de cada párrafo del HTML. `bloquesDoc` en `src/Buscar.tsx` da el del editor. Una prueba con textos al azar comprueba que son iguales.
- **Buscar.** Una coincidencia no pasa de un párrafo a otro. El texto que el registro marca como borrado no cuenta. Solo la expresión regular va al Worker.
- **Palabras de hoy.** `sinEscribir` corrige el día en cada operación del árbol o del libro. «Reemplazar todo» y las operaciones en bloque tampoco cuentan.
- **Barra.** Una sola fila. El ancho de la barra decide qué pasa al menú «Más», no el ancho de la ventana.
- **Pegado.** El HTML de Word es real: Word 16 lo guardó. Los casos de Google Docs, LibreOffice y un navegador están escritos a mano en `src/pegado.test.ts`. Faltan muestras reales.
- **Tipografía.** El alemán usa la semirraya (–). El portugués usa “ ” al empezar. Otros idiomas solo reciben la raya y los puntos suspensivos. Catalán, gallego, euskera, asturiano e italiano siguen al español.
- **NFC.** Se aplica a los títulos y al texto, también al abrir un proyecto antiguo. Las fichas no cambian.
- **Atajos.** El tachado pasa a Ctrl+Mayús+X. Título y subtítulo usan Ctrl+Mayús+1 y 2, y conservan Ctrl+Alt+1 y 2. Hay combinaciones reservadas, como Ctrl+C.
- **Operaciones.** El registro de cambios apunta los cambios de letras. No apunta los párrafos que se quitan o se unen: la versión previa los conserva.
- **Medidas.** Una operación en 444 000 palabras tarda de 0,04 a 1,7 s. Una búsqueda tarda como mucho 64 ms. El tecleo no cambia.

Quedan para su bloque: las vistas y filtros del registro (REV-02), `ext.revision` (REV-05) y `data-nota` (UNI-04), en el bloque 8. `ext.borrador` (UNI-07) y la retirada de `calendario` y `cronologia-mundo`, en el 9. El salto de página en la maqueta (MAQ-03) y el índice (MAQ-10), en el 12.

**Avance del bloque 7.** Estas decisiones completan la especificación:

- **Fuente del léxico (LEN-03).** Un diccionario morfológico libre gana a las marcas de Hunspell. En español, el determinante pasa de 7 a 16 errores vistos de 17. El adjetivo pasa de 7 a 13 de 13. El sujeto pasa de 0 a 13 de 15. Los avisos falsos bajan de 5 a 0 en 238 frases.
- **Licencias.** Español y portugués: LGPL 2.1. Francés y alemán: CC BY-SA 4.0, que admite pasar a GPL-3.0. Inglés: MIT y BSD, con el diccionario que la app ya tenía. `public/lexicos.txt` cita cada fuente.
- **Tamaño.** Los cinco léxicos ocupan 2,1 MB. La app lee solo el de la obra.
- **Duda.** Una regla calla si una lectura de la palabra hace correcta la frase.
- **Análisis (REN-07).** Un Worker hace la revisión, las métricas y la continuidad. Cada exportación tiene su propio Worker: «Cancelar» lo termina.
- **Corrector.** El léxico no sustituye a Hunspell. La ortografía no cambia.
- **Grafías.** Una grafía de la hoja de estilo no entra en «Corregir las seguras». «Reino» y «reino» pueden ser correctas en la misma obra.
- **Herramientas.** Quedan 28. `ext.edicion` pasa a `ext.legado.edicion`.
- **Fórmulas (LEN-06).** Una fuente externa confirma Flesch, Kandel-Moles, Amstad y la adaptación portuguesa. De Szigriszt-Pazos confirma la forma y el origen, pero no el coeficiente 62,3. Es el que la app ya usaba.

Resultado de LEN-04. «Vistos» cuenta los errores que la regla de su familia encuentra:

| Idioma | Frases correctas | Con aviso alto | Familia con menos aciertos | Vistos |
|---|---|---|---|---|
| es | 238 | 0 | coma entre sujeto y verbo | 6 de 7 |
| en | 215 | 0 | sujeto con verbo | 20 de 22 |
| pt | 216 | 0 | sujeto con verbo | 13 de 16 |
| fr | 216 | 0 | homófonos | 26 de 30 |
| de | 206 | 0 | mayúscula y subordinada | 11 de 12 |

Las frases son del proyecto, y las reglas se ajustaron con ellas. Por eso también se midieron frases ajenas de Universal Dependencies. Estas no están en git. El aviso alto sale en el 0,2 % de las frases en español, el 1,5 % en inglés, el 0,3 % en portugués, el 1,2 % en francés y el 1,9 % en alemán. No se separó cuántos de esos avisos son errores reales.

Ningún hablante nativo ha revisado las frases en portugués, francés y alemán.

Quedan para su bloque: `data-nota` (UNI-04), en el bloque 8, y las metas de REN-08, en el 15.

**Avance del bloque 8.** Estas decisiones completan la especificación:

- **Un solo sistema (REV-05).** Una comparación marca el texto propio con los cambios de REV-01. Ya no hay una sesión aparte. `src/revision.ts` compara, y `src/cambios.ts` lo aplica al proyecto.
- **Qué texto es el nuevo.** Con el archivo de un lector, el texto nuevo es el suyo. Con una versión anterior, el texto nuevo es el propio. En los dos casos, «Rechazar» devuelve el texto viejo.
- **Cambios sin resolver.** Una comparación nueva los acepta antes. La app pregunta primero y guarda una versión.
- **«Dejar la comparación».** Quita las diferencias de la comparación y conserva el texto propio. No es una decisión: no entra en el historial.
- **Seguridad.** La comparación lee los dos textos en el resultado. Si uno no coincide, marca el capítulo entero como borrado e insertado. En 3000 pares al azar no hizo falta.
- **Bloque de código.** El propio no lleva marcas y no se compara. El que llega entra como párrafo.
- **Vistas (REV-02).** «Final» y «Original» son solo para leer. El editor espera oculto, con su texto y su historial de deshacer. Buscar, F7 y abrir una escena vuelven a «Con marcas».
- **Barra.** Sale solo si el capítulo tiene cambios. Con el teclado sustituye al globo.
- **Historial (REV-03).** Ctrl+Z devuelve un cambio al texto, pero la decisión sigue en el historial. Cada texto guarda 1000 letras como máximo.
- **Notas al margen (UNI-04).** Quedan 27 herramientas. Una versión restaurada también convierte sus notas. No repite un comentario que ya existe.
- **Datos antiguos.** `ext.legado.revision` y `ext.legado.notas` los guardan hasta la 3.1.

Con 181 000 palabras y 805 diferencias en 60 capítulos, comparar tarda 1 s y aceptar todo tarda 0,4 s. F7 llega al cambio en 0,1 s.

**Avance del bloque 9.** Estas decisiones completan la especificación:

- **Sitio del código (ESC-03).** Las operaciones están en `src/estructura.ts`, no en `src/tree.ts`. `src/usePiezas.ts` las une al árbol, al editor y a la escaleta.
- **Dividir.** La segunda mitad de una escena es una escena nueva con el mismo punto de vista, lugar, personajes y fecha. Junto a un corte, el capítulo nuevo empieza con la escena que ya existe. Una tabla no se parte: va entera al capítulo nuevo.
- **Unir.** Solo une dos capítulos de la misma parte. El título y el resumen de cada uno bajan a su escena si solo tenía una.
- **Duplicar.** La copia lleva el texto final. Los cambios por revisar y los comentarios se quedan en el original.
- **Mover una escena.** Conserva su `id`, sus datos y sus comentarios. Un capítulo que se queda sin escenas conserva una vacía.
- **Deshacer en el texto.** Una operación de estructura cambia el texto de un capítulo abierto. Ctrl+Z en el editor no devuelve ese texto. Ctrl+Z en el árbol deshace la operación.
- **Escaleta (ESC-04).** Un capítulo con una sola escena usa el título, el resumen, el estado y la meta del capítulo. Los grupos no cambian mientras se edita una celda.
- **Ctrl+Intro** abre la escena desde la escaleta. Intro edita.
- **Estructura (UNI-07).** Sustituye a `borrador` con una página en Planificar: `src/esqueleto.ts` y `src/PanelEsqueleto.tsx`. Quedan 24 herramientas. El formato 3 describe la conversión.
- **Plan y texto (NAR-01).** Un nombre que comparten dos fichas no da aviso. Una escena sin texto solo avisa si una trama cuenta con ella. La meta de un capítulo con varias escenas se compara en su primera fila.
- **Punto de vista.** Hay dos avisos. El narrador cuenta lo que piensa otro personaje. El texto va en primera persona y nombra desde fuera a su punto de vista.
- **CON-010.** Pide un libro de seis escenas escritas como mínimo. Es informativo.
- **CON-011.** Entre dos lugares con un viaje conocido, sustituye a CON-003 y CON-005.

Con 400 escenas, la tabla sale en 0,2 s y «Plan y texto» en 0,9 s. La precisión de los avisos de NAR-01 en novelas reales no está medida.

**Avance del bloque 10.** Estas decisiones completan la especificación:

- **Sitio en la app.** Todo está en Planificar › Fuentes, con tres vistas: Fuentes, Notas y Control. Un proyecto con fuentes ve la página aunque su tipo de obra no la use.
- **Texto de la cita (INV-05).** El documento guarda la fuente y la página. El editor, la maqueta, la copia para lectores y cada exportación calculan las palabras con `resolverCitas` (`src/investigacion/citas.ts`).
- **Fuente borrada.** Su cita no se quita. Se ve como `[?]` y se puede cambiar por otra fuente.
- **Chicago.** Los dos estilos siguen la edición 18.
- **Orden de IEEE.** El número de una fuente depende de su primera cita en el libro. Con bibliografía por capítulo, cada capítulo empieza en 1.
- **Guion.** Un guion no lleva bibliografía.
- **PDF (INV-03).** El navegador abre la página de la nota. El visor del sistema no recibe la página: Shakes la dice en un mensaje. El permiso de escritorio solo abre archivos `.pdf`.
- **Guardar como.** El proyecto nuevo recibe su propia copia de los PDF. Borrar uno no afecta al otro.
- **Notas (INV-04).** Solo la cita textual lleva comillas. Pasa a bloque desde el límite de cada estilo.
- **Control (INV-06).** Una página web no necesita número de página. El control previo da un error por una fuente borrada y un aviso por las otras tres listas.

**Diferencia con la especificación.** Los casos de prueba siguen guías públicas de cada estilo, no el manual impreso. Quedan sin confirmar en una página oficial: las secciones en MLA, los libros traducidos en IEEE y los números de cláusula de ISO 690. La guía pide repasar la bibliografía.

Quedan fuera la cita narrativa («García (2020)»), los textos de cita en idiomas distintos de español e inglés y las iniciales que separan dos autores con el mismo apellido en APA.

**Avance del bloque 11.** Estas decisiones completan la especificación:

- **Un lector de bloques.** `src/leerHtml.ts` lee el texto para Word, EPUB, HTML, Markdown y PDF (EXP-01, EXP-02). LaTeX conserva el suyo, y no lleva subrayado, tachado ni enlaces.
- **Word (EXP-03, EXP-07).** `src/word.ts` escribe el archivo. Usa los ajustes de «Maquetar» solo si el usuario guardó un diseño. Un guion conserva su propio formato.
- **Notas.** El ajuste «Notas en Word» elige `footnotes.xml` o `endnotes.xml`. La importación lee los dos.
- **Revisiones al exportar (REV-04).** La app pregunta si el archivo lleva el texto final o los cambios con sus comentarios. Las demás salidas llevan siempre el texto final.
- **Autor.** Word necesita un autor en cada cambio. Un cambio sin nombre lleva el autor de la obra. Si la obra no lo tiene, lleva «Shakes», y al volver queda sin nombre.
- **Fecha.** Word no guarda los milisegundos.
- **Páginas de Shakes.** `docProps/custom.xml` dice a qué nivel están los capítulos. El estilo `ShakesPreliminar` marca las páginas que no son del texto. En HTML lo dice `data-capitulo`.
- **HTML (EXP-06).** `src/leerPagina.ts` usa la limpieza del pegado. El título del texto gana al de la página.
- **Fountain (EXP-06).** La función se llama `leerFountain` (`src/guion/leerFountain.ts`). Las notas y el texto omitido pasan a comentarios. Un libro no acepta un guion.
- **Idiomas (EXP-05).** También pasan por `i18n.ts` los mensajes de `historial.ts`, `fileio.ts`, `copiaCompleta.ts`, `locales.ts` y `update.ts`.
- **Ida y vuelta (EXP-08).** El script prueba 25 elementos de libro y 8 de guion. La tabla `PIERDE` declara 27 pérdidas, casi todas de Fountain.

**Comprobado en Word.** Word de escritorio abre cuatro archivos de prueba con la reparación desactivada. Rechaza un quinto archivo, dañado a propósito. Uno tiene siete cambios y tres comentarios, y Word muestra los mismos.

Quedan fuera los saltos de página (`===`) y los números de escena de Fountain. Una saga exportada vuelve con sus libros como partes. El PDF usa la Courier estándar para el código y no la incrusta.

**Avance del bloque 12.** Estas decisiones completan la especificación:

- **Motor de páginas.** `src/maqueta/componer.ts` compone por líneas de la rejilla (MAQ-01, 02, 03, 05, 12). Con dos columnas, una imagen del ancho de la caja va siempre arriba.
- **Maestras y secciones (MAQ-03).** Son solo del PDF. Word usa el diseño general. Un proyecto sin maestras ni secciones usa la maestra que sale de sus ajustes.
- **Resultado anterior.** La cabecera de una tabla ya no queda sola al final de una página. Es la única diferencia del PDF en las obras de `src/regresion.json`.
- **Rótulos (MAQ-04).** `src/maqueta/preliminares.ts` tiene seis idiomas. El usuario puede cambiar cada palabra.
- **Imágenes (MAQ-05).** El tope nuevo es de 300 ppp para el ancho de la página, no de la caja. Una imagen puede ocupar la página entera.
- **Fuentes (MAQ-06).** La fuente de reserva es EB Garamond si el usuario no elige otra. No tiene símbolos ni ideogramas, y el control previo lista lo que falta.
- **Imprenta (MAQ-07).** `src/maqueta/pdf.ts` escribe las cajas, las marcas y la intención de salida. El usuario añade el perfil. Shakes comprueba que sea de impresión.
- **Color.** El texto negro va en `DeviceGray`. Los demás colores y las imágenes llevan el perfil sRGB.
- **EPUB (MAQ-09).** Los títulos de escena entran en el índice solo si el usuario lo pide. Un título puede ser una nota privada.
- **Índice analítico (MAQ-10).** `src/indice.ts` propone los nombres de las fichas y los términos. Marca el primero de cada párrafo. El usuario elige cuáles.
- **Glosario (MAQ-10).** La definición es el campo `nota` de cada término de la hoja de estilo.
- **Control previo (MAQ-11).** Un error detiene el EPUB y el PDF con perfil. Los demás formatos pueden continuar. El control de las páginas sale antes de escribir el archivo.
- **Ida y vuelta (EXP-08).** El script prueba 31 elementos de libro y 8 de guion. La tabla `PIERDE` declara 43 pérdidas.
- **Celdas unidas.** Markdown y LaTeX no las unen. Cada celda queda en su primer sitio y las demás quedan vacías.

**Comprobado.** Pasan las pruebas, el corpus y los 58 recorridos en Edge. `pdfinfo -box` da el tamaño final del interior y de la cubierta. Word de escritorio abre dos archivos con todos los elementos y la reparación desactivada.

**EPUBCheck (MAQ-09).** La versión 5.4.0 da cero errores y cero avisos en los 27 EPUB del corpus y en 18 obras difíciles. Encontró un fallo: una obra sin título daba páginas con un `<title>` vacío. Está corregido, con su prueba en `src/epub.test.ts`.

**Sin comprobar.** Falta una parte de la aceptación: ningún control comercial revisó el PDF/X-4 (MAQ-07). No se anuncia como aceptado por una imprenta hasta tenerlo.

Quedan fuera el idioma de cada tramo al importar de Word y el salto de página en un guion. La revisión editorial también lee los tramos en otro idioma. El corrector ortográfico no los subraya.

**Avance del bloque 13.** Estas decisiones completan la especificación:

- **Margen del poema (FMT-02).** `src/versoEnTexto.ts` escribe en el margen, por ejemplo, «11 A». Un poema sin rima fija muestra solo el número. La cabecera del capítulo dice la forma, los versos, la medida y la rima.
- **Sinalefas (FMT-02).** La marca `data-hiato` va sobre el espacio que el usuario rompe. No se exporta ni entra en el registro de cambios.
- **Diéresis (FMT-02).** Una palabra como «ruido» tiene dos medidas en verso. Shakes usa la del habla. El usuario escribe «rüido» para la otra.
- **Dónde se ve (FMT-02).** La marca «Métrica de los versos» está en el menú «Resaltar». Está encendida al empezar, salvo en «Concentración».
- **Argumento (FMT-03).** Es una página de Planificar. `ext.argumento` guarda un argumento por ensayo o por artículo. El resumen del artículo es `summary` y la longitud es `goal`.
- **Lugar en el texto (FMT-03).** Es un capítulo, con una cita opcional de lo que el usuario seleccionó. Si la cita cambia, «Ir al texto» abre el capítulo.
- **Diario (FMT-04).** No tiene página propia: la cronología muestra las entradas y los días sin entrada. Un botón pasa a datos las fechas que solo están en los títulos.
- **Cartas (FMT-04).** `remite`, `destinatario` y `responde` son datos de la escena. El lugar y la fecha son los que ya existían.
- **Guion (FMT-05).** Las cuatro vistas están en la herramienta «Guion» 1.3.0, sobre la tabla de escenas. `src/guion/desglose.ts` hace las cuentas.
- **Reparto (FMT-05).** La descripción va en `meta.reparto`, por nombre. El PDF del guion añade esa lista después de la portada.
- **Avisos del cómic (FMT-05).** Son 35 palabras por viñeta y 210 por página. No son límites: Shakes no impide escribir más.
- **Duración del audio (FMT-05).** La voz cuenta 150 palabras por minuto. Un sonido suma solo si el texto dice cuánto dura: «Lluvia (10 s)».
- **Convocatoria (FMT-06).** Es una página de Planificar. Reparte las secciones por su nombre o por su lugar, y el usuario lo puede cambiar.
- **Pestañas.** «Argumento», «Correspondencia» y «Convocatoria» salen solo en su tipo de obra. «Ver todas» las muestra en los demás.

**Aceptación (FMT-02).** En los 100 versos de la prueba, Shakes acierta 97. En otros 88, elegidos después de escribir las reglas, acierta 83 (94 %). Todos están en `src/metrica.test.ts`. En portugués acierta 20 de 22 y en francés 28 de 28.

**Comprobado.** Pasan las pruebas, el corpus y los 63 recorridos en Edge. Una letra en un poema de 1000 versos ocupa 88 ms con la métrica y 46 sin ella.

**Sin comprobar.** Nadie probó este bloque en la ventana de escritorio ni con un lector de pantalla. Las palabras clave y el resumen de un artículo no salen en los archivos exportados.

**Avance del bloque 14.** Estas decisiones completan la especificación:

- **Barra sencilla (EDI-09).** Muestra el estado del guardado, las palabras del capítulo y las de hoy. El botón «Guardar en un archivo…» sigue ahí mientras el proyecto no tiene archivo. Una sesión en curso no sale en el modo sencillo: la termina el menú Vista.
- **Sesión (EDI-09).** Está en el menú Vista y en la paleta, en los dos modos.
- **Piezas comunes (INT-04).** `src/ui/States.tsx` tiene cuatro: `Empty`, `Loading`, `Progress` y `Failure`. `Progress` muestra la cuenta de capítulos en lugar de un porcentaje.
- **«Reintentar» (INT-04).** Está en los análisis, en la maqueta y en las herramientas. `useAnalisis` devuelve `reintentar`.
- **Preguntas (INT-04).** Una pregunta que borra nombra el elemento. Luego dice «Desde ahí puedes devolverlo» o «No se puede deshacer».
- **Contraste (INT-01).** `tokens.test.ts` revisa todos los temas en los dos modos, y también las palabras de los mapas. `scripts/screenshots.mjs` mide el contraste de cada texto con el fondo que tiene detrás.
- **Alto contraste (INT-01).** Los tokens toman los colores del sistema. `src/styles/system.css` añade los estados que solo eran un fondo.
- **Tamaño (INT-02).** El token `--target` vale 24 px, y 44 px con pantalla táctil. No sigue la escala de la interfaz. Un enlace dentro de una frase no tiene mínimo, como permite WCAG 2.2.
- **Dibujos (INT-03).** `src/ui/keyboard.ts` da teclado a los mapas y a las tramas. El tabulador entra una vez y las flechas recorren el dibujo.
- **Marcas (INT-03).** Una falta lleva `aria-invalid`. Las demás marcas llevan `role="mark"` y un título. Ese texto está solo en la pantalla: el archivo no lo guarda.
- **Sugerencias (INT-03).** Mayús+F10 o la tecla de menú abren el menú de la palabra subrayada.

**Comprobado.** Pasan las pruebas, el corpus y los 69 recorridos en Edge. La auditoría de 88 módulos y estados no encuentra fallos (`docs/ux/interface-audit.md`). El árbol de accesibilidad de Edge tiene el nombre de cada marca. Una letra ocupa 19 ms de mediana con 180 000 palabras.

**Sin comprobar.** Nadie hizo los 25 recorridos de `docs/prueba-accesibilidad.md` con NVDA ni con VoiceOver. Nadie probó este bloque en la ventana de escritorio ni con una pantalla táctil real: Edge la simula.

**Avance del bloque 15.** Estas decisiones completan la especificación:

- **Conexiones (PRI-01).** Ajustes › Privacidad muestra tres: actualizaciones, diccionarios y DOI. Cada una tiene su interruptor. El de las actualizaciones apaga solo la consulta al abrir la app.
- **Imágenes de fuera (PRI-01).** Shakes nunca descarga una imagen externa. La especificación permitía preguntar. La política no deja cargar imágenes de `https:`.
- **Borrar todo (PRI-01).** El botón ofrece antes una copia de todos los proyectos. No funciona si otra ventana tiene un proyecto abierto.
- **Política en la web (PRI-01).** La versión web lleva la misma política que el escritorio, en una etiqueta `meta`. La prueba en Edge falla si la política bloquea algo.
- **Límites (PRI-02).** `src/limites.ts` los reúne. Una copia completa de Shakes no usa el límite de 60 MB, porque sus PDF pueden pasarlo. Usa su propio tamaño más 500 MB.
- **Diccionarios (PRI-03).** `src/huellas.ts` guarda la versión y las dos huellas de los 90 idiomas. No van en `src/lenguas.ts`, porque la pantalla de inicio carga ese archivo. La copia que guardó una versión anterior se borra, porque nadie la comprobó.
- **Motor del corrector (PRI-03).** `nspell` escribe todas las formas de cada palabra antes de responder. Con el portugués no terminaba en 90 s. `src/hunspell.ts` conserva sus reglas y calcula cada forma cuando hace falta.
- **Sin conexión (NUC-06).** La versión web guarda la app y los diccionarios de español e inglés. Los otros tres se guardan la primera vez que se usan. Una versión nueva espera a que el usuario la acepte.
- **Velocidad (REN-08).** Las estadísticas van en el Worker. Un resultado largo se dibuja después de la respuesta a la tecla. `scripts/generar-estres.mjs` crea los tres libros.
- **EPUB (QA-05).** Un trabajo de CI pasa EPUBCheck 5.4.0 a cuatro EPUB. La publicación espera a ese trabajo. Las pruebas leen el PDF de imprenta del ejemplo desde sus bytes.
- **Escritorio (QA-04).** `docs/prueba-escritorio.md` tiene 15 rutas para Windows y macOS. Al escribirlas apareció una falla: en macOS, guardar podía sustituir un archivo de solo lectura. `atomico.rs` ya lo rechaza.
- **Documentos (NUC-05).** Una prueba comprueba que existe cada archivo que citan los documentos técnicos.

**Medidas del bloque 15.** Con 500 000 palabras, la espera de la tecla al cuadro es de 8 ms de mediana y 20 ms de percentil 95. Las metas son 33 y 50. Ningún análisis bloquea la ventana 50 ms. Buscar una palabra tarda 31 ms. `docs/architecture/performance-baseline.md` tiene la tabla completa.

El corrector nuevo abre el portugués en 1,7 s, el francés en 0,5 s y el español en 0,4 s. `nspell` tardaba 7 s con el francés y 2 s con el español. Las sugerencias tardan más: de 0,05 a 0,9 s, en el Worker. Un caso raro del francés tarda 4 s. Los dos motores dieron las mismas respuestas en 1,38 millones de comparaciones. La única diferencia son ocho formas alemanas con un guion en cada extremo, que el editor nunca consulta.

**Comprobado.** Pasan las pruebas, el corpus (474 controles) y los 75 recorridos en Edge. EPUBCheck no encuentra errores en los cuatro EPUB. Una prueba con un diccionario alterado confirma que Shakes lo descarta.

**Sin comprobar.** Nadie hizo las 15 rutas de escritorio. En este bloque, el código de Rust se probó sin Tauri, con `rustc --test`. Las pruebas completas corrieron después, con NUC-04. El trabajo `epub` no se ha ejecutado en GitHub. Falta que un control comercial o una imprenta acepte el PDF/X-4.

**Avance de NUC-04.** Se hizo después del bloque 15:

- **Actualizados.** TipTap 3.35.3, Vite 8.4.4, `@vitejs/plugin-react` 6.3.1, jsdom 31.3.0, `fflate` 0.8.4, `@types/react` 19.3.4 y las cinco fuentes 5.3.1.
- **Tauri.** La crate `tauri` está en 2.13.1 y `@tauri-apps/api` en 2.13.0. Los plugins de archivos (2.8.0) y de diálogos (2.9.0) tienen la misma versión en JavaScript y en Rust. `persisted-scope` está en 2.5.0.
- **Rust 1.94.** Los plugins nuevos no compilan con una versión anterior. El CI usa la última estable.
- **Edad mínima.** Solo entraron versiones con cinco días publicadas, en npm y en crates.io. Por eso Vite no está en la 8.4.6, que salió el mismo día. Dos crates indirectas, `cargo-platform` y `dom_query`, se quedaron en la versión anterior.
- **Arranque de la ventana (F66).** La ventana empieza oculta y toma el color del tema. `mostrarVentana` (`src/tauriFs.ts`) la abre con la primera pantalla lista. Si la página falla, `src-tauri/src/lib.rs` la abre a los cinco segundos. Medido con fotos de la ventana, con los dos temas.
- **Próxima actualización de Tauri.** Actualiza JavaScript y Rust a la vez: deben tener la misma versión menor. Después ejecuta `cargo test` y `npm run tauri build`. Solo la compilación detecta una diferencia.
- **`fflate` 0.8.4.** Rechaza un `.zip` que declara un tamaño imposible para sus bytes. El límite de Shakes sigue activo para los demás.
- **Integración continua.** El trabajo `auditoria` ejecuta `npm audit` y `cargo audit`. Falla con gravedad alta o crítica, y la publicación lo espera. Un aviso de Rust sin gravedad también falla.
- **Comprobado.** `npm audit` no encuentra vulnerabilidades. Pasan las pruebas, el corpus, los 75 recorridos y EPUBCheck. El tecleo mide igual que antes. Las 7 pruebas de Rust pasan con la app entera, antes y después de subir Tauri.
- **Ventana real.** Un guion abrió la app compilada en Windows 11, con otro identificador. Abrió un libro con el diálogo, escribió, guardó y cerró con cambios. El corrector marcó la falta en los cinco idiomas, también en inglés (F65). El archivo de solo lectura y el cambio externo dieron su aviso, y el archivo no cambió.
- **Primera ejecución de `cargo audit`.** Encontró cuatro vulnerabilidades conocidas: tres en `serde_json` 1.0.154 y una en `url` 2.5.8. Se subieron a 1.0.157 y 2.5.9. También se subieron `serde` y `pin-project-lite`, porque sus versiones estaban retiradas. Quedan cuatro avisos de crates sin mantenimiento, que no tienen sustituta.
- **Versión.** Los cinco manifiestos tienen la 3.0.0. La fusión de `feat/editor-3.0` en `develop` la publica. La 2.1.0 tiene etiqueta, pero no se publicó: GitHub no asignó un equipo de macOS.
- **Sin comprobar.** Nadie ha compilado la app para macOS con el Tauri nuevo. El CI compila el instalador de Windows.

**Por qué el formato va en el bloque 4.** Una sola versión permite una sola migración. Todas las marcas nuevas del texto entran a la vez. Los bloques siguientes las usan sin tocar el esquema.

**Precaución.** Una compilación de los bloques 4 a 15 escribe archivos que la 2.1 no abre. Prueba siempre con copias del manuscrito.

## 20. Riesgos

| Riesgo | Respuesta |
|---|---|
| La migración de `project` a `proj:<id>` falla a mitad. | La clave antigua se borra solo después de leer y comparar la nueva. |
| REN-03 deja una lectura con texto viejo. | Una sola función `actual()` lee el proyecto. Una prueba escribe y exporta sin esperar. |
| El conteo cambia y el usuario cree que perdió texto. | Las novedades lo explican. `log` conserva el pasado y ajusta `start` una vez. |
| Retirar una herramienta molesta a quien la usa. | Los datos se convierten. `ext.legado` los guarda hasta la 3.1. |
| Un identificador de escena se duplica o se pierde. | `appendTransaction` corrige los duplicados. QA-03 comprueba las referencias. |
| Todo sale a la vez y las fallas graves esperan. | F01, F02, F03 y F40 siguen en la 2.1.0 hasta la 3.0.0. El bloque 2 va antes que todo lo demás. El autor puede adelantarlo como 2.1.1. |
| La versión es muy grande y no termina. | Cada bloque deja `develop` en estado publicable. Los bloques 10, 13 y MAQ-10 se pueden aplazar sin romper los demás. |
| La gramática propia no llega a la meta. | LEN-04 lo mide antes de escribir reglas. Si falla, se vuelve a E4. |
| Registrar cambios rompe el deshacer o el pegado. | Pruebas con ediciones al azar: aceptar todo da el texto final y rechazar todo da el original. |
| Un estilo bibliográfico sale mal. | Cada caso de prueba cita la sección del manual. La guía recomienda revisar la bibliografía. |
| La imprenta rechaza el PDF/X-4. | Se prueba con un control real antes de anunciarlo. |
| El archivo de historial crece en la carpeta del usuario. | Va deduplicado y comprimido. Ajustes permite apagarlo. |

## 21. Lo que no se pudo comprobar

La sección 17 de `AUDITORIA_2_1_0.md` da la lista completa. Estos puntos afectan al diseño:

- La app de escritorio solo se abrió con un guion, en Windows 11. SEG-02, SEG-07, SEG-10 e INT-02 necesitan una persona en Windows y en macOS.
- No se probó con lector de pantalla.
- No se leyó el texto de ISO 15930-7. MAQ-07 usa fuentes secundarias.
- No se comprobó la licencia de ningún perfil ICC. La de los léxicos se comprobó en el bloque 7.
- El coeficiente 62,3 de Szigriszt-Pazos no se confirmó con su fuente. Las otras fórmulas de LEN-06 sí.
- Las metas de REN-08 se cumplen en Edge desde el bloque 15, con los tres tamaños. Nadie las midió en la ventana de escritorio ni en macOS. Las de LEN-04 se cumplen desde el bloque 7.
- Las fallas marcadas con **L** necesitan una prueba que falle antes de corregirlas.
