# Recuperación, migración y solución de problemas

Esta guía ayuda a recuperar un proyecto y a resolver los problemas más comunes. Antes de cada paso, haz una copia del archivo `.shks`.

## Abrir un proyecto de Shakes 1.x

1. Abre el archivo con **Abrir**. Shakes lo reconoce como 1.x.
2. Shakes guarda una copia del original antes de reescribirlo.
3. Guarda el proyecto. A partir de ahí, el archivo está en formato 2.x.

No uses Shakes 1.x para abrir un archivo 2.x. Shakes 1.x no lo entiende.

## El archivo no se abre

| Mensaje | Causa | Qué hacer |
|---|---|---|
| «El archivo no es JSON válido.» | El archivo está cortado o dañado. | Abre la copia diaria o la copia de rescate. |
| «Not a project» | El archivo no es un proyecto de Shakes. | Comprueba que abres el archivo correcto. |
| Versión demasiado nueva | El archivo viene de una versión de Shakes más nueva. | Actualiza Shakes. No edites el archivo a mano. |

## Recuperar texto

1. Abre la pestaña **Versiones**. Shakes guarda copias automáticas y manuales.
2. Elige una versión y compárala con el texto actual.
3. Restaura la versión completa o copia solo el fragmento que necesitas.

Shakes crea una versión antes de cada borrado y de cada restauración. Las versiones manuales no se podan nunca.

## Proyecto dañado en el navegador

Si Shakes encuentra un proyecto dañado en la memoria del navegador, copia el contenido a una clave `rescate:<fecha>` antes de reemplazarlo. Esa copia no se borra sola.

## La exportación falla

1. Lee el aviso. Dice qué comprobación falló.
2. Corrige el problema que indica el control previo (por ejemplo, un capítulo vacío).
3. Exporta de nuevo. Una exportación fallida no escribe ningún archivo y no cambia el proyecto.

## Datos locales

- Shakes funciona sin conexión. Solo usa la red para buscar actualizaciones y para instalar plugins que tú eliges.
- Tu texto vive en tu equipo. Puedes exportarlo a Markdown, Word, EPUB, PDF, HTML, LaTeX o Fountain en cualquier momento.
