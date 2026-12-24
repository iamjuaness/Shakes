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

Las cuatro filas anteriores a las del bloque 4 son del 23 de diciembre de 2026, con las dos compilaciones una detrás de otra. Otras medidas del mismo día, con el equipo ocupado, dieron hasta 170 ms antes y 35 ms después.

El texto pasa al proyecto 400 ms después de la última letra, y como mucho 2 s después de la primera. Por eso solo algunas letras pagan ese trabajo: son las del percentil 95.

Las filas del bloque 4 son del mismo día. La de 501 000 palabras junta dos medidas.

Las filas del bloque 5 son del mismo día y juntan dos y siete medidas. Con 501 000 palabras, una sola letra de cada 40 sube de 78 a 97 ms. Las otras no pasan de 60 ms. La compilación del bloque 4, medida el mismo día y en el mismo equipo, dio máximos de 61, 70 y 94 ms. La causa de esa letra no está medida.

El bloque 5 carga cada herramienta solo si está encendida (PLU-01). `App-*.js` pasa de 1162 kB a 417 kB. Una parte de esa bajada solo cambia de archivo. Sin minificar, todo el código que se lee al abrir un proyecto pasa de 3313 kB a 2430 kB.

Con el registro de cambios activo (REV-01), una letra en un sitio nuevo ocupa como mucho 66 ms en el libro de 180 000 palabras. Antes de corregir `src/comun/decorar.ts` ocupaba de 223 a 428 ms. Un cambio que solo pone marcas revisaba el capítulo entero.

El autoguardado no depende del historial (REN-04). En el proyecto de 180 000 palabras cuesta 2,4 ms sin versiones y 1,8 ms con 20.

Las filas del bloque 1 son la referencia del bloque 3. Para medir una compilación ya hecha, indica su carpeta en la variable `DIST`.

## Pendiente

- Medir apertura en la interfaz (NFR-003).
- Medir en macOS.
- Medir el tamaño real de un proyecto con imágenes.
