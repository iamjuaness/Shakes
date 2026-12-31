# Recuperación, migración y solución de problemas

Esta guía ayuda a recuperar un proyecto y a resolver los problemas más comunes. Antes de cada paso, haz una copia del archivo `.shks`.

## Abrir un proyecto de una versión anterior

**Precaución:** Una versión anterior de Shakes no abre un archivo que la 3.0 guardó. Actualiza Shakes en todos tus equipos antes de guardar.

1. Abre el archivo con **Abrir**. Shakes reconoce su versión.
2. Lee el aviso, si aparece. Muestra las fechas que Shakes no pudo ordenar. Esas fechas están en las notas de su escena.
3. Guarda el proyecto. Shakes guarda antes una copia del original.

En el escritorio, la copia está junto al archivo: `<nombre>.shks.1.x.bak` o `<nombre>.shks.2.x.bak`. En todos los equipos está en Ajustes › Recuperación, en «Copias apartadas».

Para volver a Shakes 2.1:

1. Cambia el nombre de la copia para que termine en `.shks`.
2. Abre esa copia con la 2.1. No contiene lo que escribiste después de la conversión.

## El archivo no se abre

| Mensaje | Causa | Qué hacer |
|---|---|---|
| «El archivo no es JSON válido.» | El archivo está cortado o dañado. | Elige «Rescatar lo legible» o «La última copia». Shakes no modifica el archivo dañado. |
| «Ha cambiado fuera de Shakes o está dañado» | El libro no coincide con la suma del archivo. | Compara el archivo con la última copia. Ábrelo tal como está si el cambio es tuyo. |
| «Not a project» | El archivo no es un proyecto de Shakes. | Comprueba que abres el archivo correcto. |
| Versión demasiado nueva | El archivo viene de una versión de Shakes más nueva. | Actualiza Shakes. No edites el archivo a mano. |

## El archivo cambió fuera de Shakes

Shakes no escribe en ese archivo hasta que eliges una de estas acciones:

- «Cargar el del disco» abre el proyecto del archivo.
- «Guardar el mío» escribe tu proyecto en el archivo.

El proyecto que no eliges queda en **Versiones**. Una copia completa, con sus ideas y su papelera, queda en Ajustes › Recuperación, en «Copias apartadas».

Si el archivo está cortado, elige «Guardar el mío». Shakes aparta antes el contenido del archivo.

## Recuperar texto

**Algo que acabas de borrar o mover**

1. Haz clic fuera del texto.
2. Pulsa Ctrl+Z. Shakes deshace la última operación del árbol y conserva el texto escrito después.

**Algo que borraste hace tiempo**

1. Abre la **Papelera**, al final del árbol.
2. Pulsa «Restaurar» en el capítulo, la parte o la ficha.

**Un texto anterior**

1. Abre la pestaña **Versiones**. Shakes guarda copias automáticas y manuales.
2. Pulsa «Comparar» y abre un capítulo. Shakes marca cada palabra que cambió.
3. Restaura ese capítulo, solo las fichas o la versión completa.

Shakes crea una versión antes de cada restauración. Las versiones manuales no se podan nunca.

## Copias diarias

**Precaución:** Shakes borra las copias que sobran. Conserva las de los últimos 30 días y una por mes de las anteriores. Solo borra copias que creó él y de este proyecto.

Para guardarlas todas, activa «Conservar todas las copias» en Ajustes › Copias de seguridad.

## Cambiar de equipo

1. Abre el menú **Archivo** y pulsa «Exportar copia completa».
2. Lleva el `.zip` al otro equipo.
3. Pulsa «Abrir» y elige el `.zip`. Shakes recupera el proyecto, su historial y tu diccionario.
4. Guarda el proyecto en un archivo.

En el escritorio también puedes copiar el `.shks` y el `.shks-historial` juntos.

## Proyecto dañado en el navegador

Shakes no sustituye un proyecto que no puede leer. Muestra una pantalla con cuatro acciones: reintentar, descargar los datos, abrir una copia e ir al inicio.

Si Shakes no puede leer las versiones, abre el proyecto sin ellas y muestra un aviso. El historial dañado va a «Copias apartadas».

Los originales que Shakes apartó están en Ajustes › Recuperación, en «Copias apartadas». Esas copias no se borran solas.

## La exportación falla

1. Lee el aviso. Dice qué comprobación falló.
2. Corrige el problema que indica el control previo (por ejemplo, un capítulo vacío).
3. Exporta de nuevo. Una exportación fallida no escribe ningún archivo y no cambia el proyecto.

## Datos locales

**Advertencia:** Tus datos y tus copias no están cifrados. Quien use tu cuenta del equipo, o abra una copia, puede leerlos.

- Shakes guarda el proyecto en el almacenamiento de la app. En la web, es el almacenamiento del navegador para esa página.
- Si borras los datos del navegador, borras los proyectos que no tienen archivo. Guarda cada proyecto en un `.shks`.
- El `.shks`, el `.shks-historial` y las copias diarias están en las carpetas que tú eliges.
- «Borrar todos los datos de este equipo», en Ajustes › Privacidad, ofrece antes una copia de todo. No borra tus archivos `.shks` ni tus copias.
- Shakes funciona sin conexión. Solo usa la red para buscar actualizaciones, descargar el diccionario de otro idioma y consultar un DOI cuando lo pides.
- Los PDF de tus fuentes no van en el `.shks`. Van en la copia completa.
- Tu texto vive en tu equipo. Puedes exportarlo a Markdown, Word, EPUB, PDF, HTML, LaTeX o Fountain en cualquier momento.
