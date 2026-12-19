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

## Pendiente

- Medir apertura en la interfaz (NFR-003) y latencia de escritura (NFR-001).
- Medir en macOS.
- Medir el tamaño real de un proyecto con imágenes.
