# Mapa de módulos y dominio de Shakes 3.0.0

Fecha: 2026-12-24. El primer mapa (1.4.0) está en el historial de git de este archivo.

## Reglas

1. `src/` no importa de `plugins/`, salvo el catálogo `plugins/index.ts`. `src/arquitectura.test.ts` lo comprueba.
2. Una herramienta importa del núcleo lo que da `plugins/herramientas/types.ts` y las piezas de `src/comun/`.
3. Un módulo `.ts` del dominio no usa la página. Así, Node y un Worker lo pueden ejecutar.
4. Una operación sobre el libro da un libro nuevo. Los capítulos sin cambios son los mismos objetos.
5. `src/export.ts`, `src/word.ts` y `src/maqueta/` se cargan solo al exportar o maquetar.

## Manuscrito

| Parte | Módulo |
|---|---|
| Libro, partes, capítulos, fichas y proyecto | `src/tree.ts` |
| Escenas dentro de un capítulo y sus datos | `src/tramos.ts`, `src/escena.ts` |
| Partir, unir y mover capítulos y escenas | `src/estructura.ts` |
| Texto plano, bloques y ediciones que conservan las etiquetas | `src/texto.ts`, `src/bloques.ts` |
| Operaciones sobre la selección o todo el libro | `src/operaciones.ts` |
| Papelera y deshacer | `src/papelera.ts`, `src/deshacer.ts` |

## Mundo e historia

| Parte | Módulo |
|---|---|
| Tipos de ficha propios y su búsqueda | `src/fichas.ts` |
| Relaciones y su mapa | `src/relations.ts`, `src/mapLayout.ts` |
| Menciones en el texto | `src/menciones.ts` |
| Fechas y cronología | `src/fecha.ts`, `src/cronologia.ts` |
| Tramas, acontecimientos y conocimiento | `src/relato.ts` |
| Premisa y puntos de la estructura | `src/esqueleto.ts` |
| Escaleta y comparación del plan con el texto | `src/escaleta.ts`, `src/contraste.ts` |
| Continuidad | `src/reglas.ts` |

## Lengua y revisión

| Parte | Módulo |
|---|---|
| Motor de reglas, y las reglas y el léxico de cada idioma | `src/lengua/motor.ts`, `src/lengua/idiomas.ts` |
| Corrector ortográfico y palabras propias | `src/spell.ts`, `src/diccionario.ts` |
| Revisión editorial, plan y hoja de estilo | `src/pasadas.ts`, `src/plan.ts`, `src/estilo.ts` |
| Tipografía de cada idioma | `src/tipografia.ts` |
| Comentarios | `src/anclas.ts` |
| Cambios registrados y decisiones | `src/registro.ts`, `src/cambios.ts`, `src/decisiones.ts` |
| Comparación de versiones | `src/revision.ts` |
| Lectores beta | `src/beta.ts` |

## Investigación

| Parte | Módulo |
|---|---|
| Fuentes y notas | `src/investigacion/fuentes.ts` |
| Citas y estilos de cita | `src/investigacion/citas.ts`, `src/investigacion/estilos.ts` |
| BibTeX, RIS, CSL-JSON y Crossref | `src/investigacion/intercambio.ts` |
| Control de las citas | `src/investigacion/control.ts` |

## Formas de obra

| Parte | Módulo |
|---|---|
| Páginas de cada tipo de obra | `src/formas/paginas.ts` |
| Ensayo, cartas, diario y cuento | `src/formas/argumento.ts`, `src/formas/cartas.ts`, `src/formas/diario.ts`, `src/formas/cuento.ts` |
| Guion | `src/guion/guion.ts`, `src/guion/desglose.ts` |
| Métrica de un poema | `src/metrica.ts` |

## Archivos

| Parte | Módulo |
|---|---|
| Leer y escribir el formato 3 | `src/core/format/archivo.ts` |
| Migrar y reparar un archivo | `src/core/format/migrar.ts` |
| Rescatar un archivo dañado | `src/core/format/rescate.ts` |
| Historial sin texto repetido | `src/core/format/historial.ts` |
| Proyectos en este equipo | `src/store.ts`, `src/locales.ts` |
| Archivo en el disco | `src/fileio.ts`, `src/guardado.ts`, `src/tauriFs.ts` |
| Copia completa y borrado de todo | `src/copiaCompleta.ts`, `src/datosEquipo.ts` |
| Importar | `src/importar.ts`, `src/leerWord.ts`, `src/leerPagina.ts`, `src/leerMarkdown.ts`, `src/guion/leerFountain.ts` |
| Límites al importar | `src/limites.ts` |
| Exportar | `src/export.ts`, `src/word.ts`, `src/markdown.ts`, `src/latex.ts`, `src/formatos.ts` |
| Maquetar y escribir el PDF | `src/maqueta/componer.ts`, `src/maqueta/pdf.ts` |
| Control antes de publicar | `src/publicacion.ts`, `src/validar.ts` |

## Interfaz

| Parte | Módulo |
|---|---|
| Arranque, inicio y ventana de un proyecto | `src/Root.tsx`, `src/Welcome.tsx`, `src/App.tsx` |
| Estado de un proyecto abierto | `src/useApp.ts`. Une los módulos `use` de `src/`. |
| Página de la pestaña abierta | `src/Paginas.tsx` |
| Editor | `src/SceneEditor.tsx`, `src/ordenes.ts` |
| Teclas y paleta | `src/atajos.ts`, `src/acciones.ts` |
| Piezas comunes | `src/ui/` |
| Colores, tamaños y estilos | `src/styles/tokens.css` |
| Textos en español e inglés | `src/i18n.ts` |

## Deuda conocida

- `src/tree.ts` tiene el modelo, las plantillas y la búsqueda. Usa `src/i18n.ts` para dar nombre a las piezas nuevas.
- `src/maqueta/componer.ts` es el módulo más largo de la lógica.
