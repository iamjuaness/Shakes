# Línea base de rendimiento (S0-08)

- **Script:** `node scripts/bench-proyecto.mjs`.
- **Equipo:** Intel Core i7-8665U, 16 GB, Windows 11, Node v24.4.1.
- **Datos:** proyecto sintético con 500 fichas. Cada fila es la mediana de 5 ejecuciones.
- **Alcance:** mide solo serializar, leer y exportar a Markdown. No mide la interfaz ni el editor.

| Caso | Tamaño (MB) | `JSON.stringify` (ms) | `JSON.parse` (ms) | `toMarkdown` (ms) |
|---|---|---|---|---|
| 20 000 palabras, sin versiones | 0,29 | 1,3 | 1,2 | 1,2 |
| 100 000 palabras, sin versiones | 0,68 | 2,1 | 3,3 | 5,9 |
| 100 000 palabras, 20 versiones | 14,31 | 45,4 | 41,5 | 6,8 |
| 100 000 palabras, 100 versiones | 68,81 | 203 | 219 | 6,1 |
| 1 000 000 palabras (saga), sin versiones | 5,07 | 12,2 | 7,2 | 62,5 |

## Lectura

`snapshot` poda las copias automáticas a 20 (`MAX_AUTO`, `src/tree.ts:236`). Las copias manuales no tienen tope. La fila de 100 versiones es el caso de un escritor con muchas copias manuales.

- Sin versiones, una novela de 100 000 palabras pesa 0,68 MB. Serializarla cuesta 2 ms.
- Las versiones dominan el tamaño. 20 versiones multiplican el archivo por 21.
- Cada guardado reescribe el archivo entero. Con 100 versiones son 69 MB por guardado.
- Esto confirma la decisión D3: mover las versiones a un almacén aparte.

## Los tres tamaños de la 3.0 (REN-08)

- **Datos:** `node scripts/generar-estres.mjs` crea los libros en `corpus/estres/`.
- **Archivo:** `node scripts/bench-proyecto.mjs`. Mide el formato 3, en milisegundos. Cada dato es una mediana.
- **Ventana:** `node scripts/bench-tecleo.mjs 100000 300000 500000`, en Edge sin ventana.
- **Fecha:** 24 de diciembre de 2026, en el mismo equipo.

| Palabras | Tamaño (MB) | Guardar | Leer | Buscar | Buscar sin resultados | `toMarkdown` |
|---|---|---|---|---|---|---|
| 100 000 | 0,51 | 10,5 | 13,9 | 14,8 | 13,4 | 67,3 |
| 300 000 | 1,55 | 29,9 | 40,2 | 38,4 | 36,1 | 165,5 |
| 500 000 | 2,59 | 50,7 | 63,4 | 59,3 | 51,2 | 261,1 |

Con 20 versiones, los datos son casi los mismos: el historial no va en el guardado.

| Medida en la ventana | 100 000 | 300 000 | 500 000 | Meta |
|---|---|---|---|---|
| De la tecla al siguiente cuadro, mediana (ms) | 8 | 8 | 8 | 33 |
| De la tecla al siguiente cuadro, percentil 95 (ms) | 20 | 22 | 20 | 50 |
| De la tecla al siguiente cuadro, máximo (ms) | 26 | 26 | 29 | |
| Buscar una palabra (ms) | 24 | 25 | 31 | 100 |
| Bloqueo por buscar, por las estadísticas o por la revisión (ms) | < 50 | < 50 | < 50 | 50 |
| Estadísticas, total en el Worker (ms) | 318 | 619 | 917 | |
| Revisión, primera vez (ms) | 2969 | 8615 | 13 967 | |
| Revisión, otra vez (ms) | 128 | 184 | 250 | |
| Abrir el proyecto (ms) | 1279 | 1763 | 1874 | |
| Memoria al abrir (MB) | 8 | 10 | 12 | |
| Memoria al final (MB) | 18 | 35 | 52 | |

La memoria es la de JavaScript de la página, sin los Workers. Esta medida es su primera referencia.

**Precaución.** Mide con el equipo sin otra carga. El mismo día, con otros programas en uso, la mediana del hilo subió de 20 a 53 ms con la misma compilación. El percentil 95 del cuadro llegó a 87 ms.

## Corrector ortográfico (PRI-03)

`src/hunspell.ts` calcula cada forma cuando hace falta. `nspell` las escribe todas antes de responder.

| Diccionario | Abrir con `nspell` | Abrir ahora | Sugerencias con `nspell` | Sugerencias ahora |
|---|---|---|---|---|
| Inglés | 0,3 s | 0,3 s | 6 ms | 17 ms |
| Español | 2,0 s | 0,4 s | 8 ms | 55 ms |
| Alemán | 2,0 s | 0,4 s | 10 ms | 62 ms |
| Francés | 7,3 s | 0,5 s | 149 ms | 884 ms |
| Portugués | No termina en 90 s | 1,7 s | | 45 a 85 ms |

Las sugerencias son la media de 60 palabras. Se calculan en el Worker y no paran la ventana. El peor caso conocido es «aujourdhui» en francés: 4 s.

## Tecleo (REN-06)

- **Script:** `node scripts/bench-tecleo.mjs <palabras>`. Compila la app y la abre en Edge sin ventana.
- **Medida:** tiempo ocupado del hilo principal por letra, en 40 letras. No es la espera hasta ver la letra.
- **Datos:** libro sintético con capítulos de 3000 palabras y 50 fichas. Una ejecución por fila, 21 de diciembre de 2026.

| Versión | Palabras | Mediana (ms) | Percentil 95 (ms) | Máximo (ms) |
|---|---|---|---|---|
| 2.1.0 | 180 000 | 127 | 165 | 195 |
| 2.1.0 | 501 000 | 265 | 396 | 416 |
| 3.0.0, bloque 1 | 180 000 | 118 | 132 | 155 |
| 3.0.0, bloque 2 | 180 000 | 114 | 166 | 168 |
| 3.0.0, bloque 1 | 501 000 | 230 | 268 | 272 |
| 3.0.0, antes del bloque 3 | 180 000 | 117 | 168 | 202 |
| 3.0.0, bloque 3 | 180 000 | 24 | 36 | 39 |
| 3.0.0, antes del bloque 3 | 501 000 | 234 | 326 | 340 |
| 3.0.0, bloque 3 | 501 000 | 23 | 54 | 58 |
| 3.0.0, bloque 4 | 180 000 | 20 | 37 | 59 |
| 3.0.0, bloque 4 | 501 000 | 23 a 27 | 54 a 65 | 55 a 77 |
| 3.0.0, bloque 5 | 180 000 | 20 | 34 a 38 | 40 a 43 |
| 3.0.0, bloque 5 | 501 000 | 19 a 22 | 53 a 60 | 78 a 97 |
| 3.0.0, bloque 6 | 180 000 | 19 a 22 | 34 a 45 | 35 a 59 |
| 3.0.0, bloque 6 | 501 000 | 20 a 24 | 54 a 58 | 56 a 92 |
| 3.0.0, bloque 7 | 180 000 | 17 a 20 | 33 a 45 | 46 a 49 |
| 3.0.0, bloque 7 | 501 000 | 18 a 20 | 55 a 56 | 69 a 72 |
| 3.0.0, bloque 8 | 180 000 | 16 a 24 | 35 a 41 | 37 a 55 |
| 3.0.0, bloque 8 | 501 000 | 20 a 21 | 60 | 76 a 79 |
| 3.0.0, bloque 9 | 180 000 | 17 | 32 | 44 |
| 3.0.0, bloque 9 | 501 000 | 21 | 56 | 76 |
| 3.0.0, bloque 10 | 180 000 | 17 a 23 | 35 a 54 | 47 a 59 |
| 3.0.0, bloque 10 | 501 000 | 20 | 59 | 77 |
| 3.0.0, bloque 11 | 180 000 | 19 a 23 | 35 a 41 | 50 a 58 |
| 3.0.0, bloque 11 | 501 000 | 22 | 60 | 70 |
| 3.0.0, bloque 12 (equipo con carga) | 180 000 | 20 a 42 | 50 a 103 | 80 a 166 |
| 3.0.0, bloque 12 (equipo con carga) | 501 000 | 45 | 126 | 192 |
| 3.0.0, bloque 13 | 180 000 | 21 a 23 | 44 a 50 | 46 a 76 |
| 3.0.0, bloque 14 | 180 000 | 19 | 32 | 49 |
| 3.0.0, bloque 15 | 180 000 | 20 a 24 | 32 a 54 | 68 a 85 |

Las cuatro filas anteriores a las del bloque 4 son del 23 de diciembre de 2026, con las dos compilaciones una detrás de otra. Otras medidas del mismo día, con el equipo ocupado, dieron hasta 170 ms antes y 35 ms después.

El texto pasa al proyecto 400 ms después de la última letra, y como mucho 2 s después de la primera. Por eso solo algunas letras pagan ese trabajo: son las del percentil 95.

Las filas del bloque 4 son del mismo día. La de 501 000 palabras junta dos medidas.

Las filas del bloque 5 son del mismo día y juntan dos y siete medidas. Con 501 000 palabras, una sola letra de cada 40 sube de 78 a 97 ms. Las otras no pasan de 60 ms. La compilación del bloque 4, medida el mismo día y en el mismo equipo, dio máximos de 61, 70 y 94 ms. La causa de esa letra no está medida.

Las filas del bloque 6 juntan tres medidas cada una. La compilación del bloque 5, medida el mismo día y en el mismo equipo, dio medianas de 20 y 23 ms con 180 000 palabras. Con 501 000 dio 22 y 25 ms.

Las filas del bloque 7 juntan tres medidas con 180 000 palabras y dos con 501 000.

Las filas del bloque 8 juntan cuatro medidas con 180 000 palabras y dos con 501 000. Con 501 000, el percentil 95 y el máximo suben cerca de un 10 % sobre el bloque 7. Siguen dentro del margen de los bloques 4 a 6.

Las filas del bloque 9 son de una medida cada una.

Las filas del bloque 10 juntan cinco medidas con 180 000 palabras y una con 501 000. La compilación del bloque 9, medida otra vez el mismo día y en el mismo equipo, dio medianas de 17 a 20 ms, percentiles 95 de 33 a 38 ms y máximos de 52 a 53 ms. La diferencia está dentro de la variación entre medidas.

Las filas del bloque 11 juntan tres medidas con 180 000 palabras y una con 501 000.

**Precaución.** No compares las filas del bloque 12 con las anteriores. Ese día, el procesador del equipo tenía una carga cercana al 70 %. La compilación del bloque 11, alternada con la del 12, dio medianas de 23 a 37 ms, percentiles 95 de 41 a 95 ms y máximos de 74 a 166 ms. Las dos versiones dan lo mismo. Falta repetir la medida con el equipo libre.

La fila del bloque 15 junta cuatro medidas con el equipo sin mucha carga. El corrector nuevo no cambia el tecleo: la misma compilación con `nspell`, medida a continuación, dio 25, 54 y 82 ms. La primera medida del día, con percentil 95 de 32 a 34 ms, cumple el límite del 10 % sobre el bloque 14. Las últimas no lo cumplen, con ninguno de los dos correctores.

La fila del bloque 14 es de una medida. La fila del bloque 13 junta dos medidas. En un poema de 1000 versos en un solo capítulo, una letra ocupa 88 ms de mediana con la métrica y 46 ms sin ella (FMT-02). En uno de 200 versos ocupa 38 y 32 ms. La medida empieza 150 ms después de la última letra, así que no frena la escritura seguida.

La escaleta se mide con 400 escenas en 100 capítulos (ESC-04). Las tarjetas tardan 0,4 s y la tabla tarda 0,2 s. Una letra en una celda ocupa 37 ms de mediana. «Plan y texto» tarda 0,9 s en dar los avisos, en el Worker (NAR-01).

La revisión editorial va en un Worker (REN-07). `bench-tecleo` también la mide:

| Palabras | Primera vez | Tras cambiar un capítulo |
|---|---|---|
| 180 000 | 6,0 s | 0,15 s |
| 501 000 | 16,9 s | 0,20 s |

La primera fila de la tabla del informe sale a los 0,35 s con 181 000 palabras. La revisión no para la ventana más de 0,2 s. Hasta el bloque 14, abrir «Estadísticas» sí la paraba: 0,6 s con 180 000 palabras y 1,7 s con 501 000.

En un libro de 444 000 palabras, una búsqueda sin resultados tarda 64 ms (EDI-03). Una operación en todo el libro tarda de 0,04 a 1,7 s, y ocupa el hilo principal (EDI-14).

El bloque 5 carga cada herramienta solo si está encendida (PLU-01). `App-*.js` pasa de 1162 kB a 417 kB. Una parte de esa bajada solo cambia de archivo. Sin minificar, todo el código que se lee al abrir un proyecto pasa de 3313 kB a 2430 kB.

Con el registro de cambios activo (REV-01), una letra en un sitio nuevo ocupa como mucho 66 ms en el libro de 180 000 palabras. Antes de corregir `src/comun/decorar.ts` ocupaba de 223 a 428 ms. Un cambio que solo pone marcas revisaba el capítulo entero.

Comparar el libro de 181 000 palabras con una versión que tiene 805 diferencias en 60 capítulos tarda 1 s (REV-05). Esa medida ocupa el hilo principal 0,6 s. Rechazar un cambio en la página tarda 0,3 s. Aceptarlos todos tarda 0,4 s. F7 tarda 0,1 s (REV-02).

El autoguardado no depende del historial (REN-04). En el proyecto de 180 000 palabras cuesta 2,4 ms sin versiones y 1,8 ms con 20.

Las filas del bloque 1 son la referencia del bloque 3. Para medir una compilación ya hecha, indica su carpeta en la variable `DIST`.

## Pendiente

- Medir en macOS.
- Medir el tamaño real de un proyecto con imágenes.
