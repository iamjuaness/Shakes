# Spike: HTML a JSON de ProseMirror (ADR-004)

- **Script:** `node scripts/spike-html-json.mjs`.
- **Esquema usado:** el real del editor (`StarterKit`, `SpAttr`, `EXTRAS`).
- **Casos:** 26 (19 escritos a mano y 7 plantillas de escena de la app).

## Método

1. Parsear el HTML con `DOMParser` de ProseMirror.
2. Serializar el documento a JSON.
3. Reconstruir el documento desde el JSON y serializarlo a HTML.
4. Comparar el HTML de los pasos 1 y 3.
5. Comparar texto y conteo de etiquetas entre el HTML original y el del paso 1.

## Resultado

| Medida | Resultado |
|---|---|
| El JSON reproduce el mismo HTML que el parseo directo | 26 de 26 |
| El texto se conserva (sin contar espacios) | 25 de 26 |
| Casos con etiquetas que no sobreviven | 4 |

Etiquetas que no sobreviven:

- `img` con `src` remoto. Es intencional: `Imagen` solo acepta `data:image/jpeg`.
- `div` y `span` sueltos. El texto se conserva sin la etiqueta.
- `span` con `style` (color). El color se pierde.
- `script`. El texto del script se elimina. Es lo deseado.

## Conclusión

El paso de HTML a JSON no pierde nada que el editor conserve hoy. El editor ya normaliza el HTML al abrir una pieza, así que el JSON no añade pérdida nueva.

## Límites del spike

- No se probaron proyectos reales de usuarios. Falta el corpus anonimizado (S0-05).
- No se probó undo/redo ni edición posterior.
- No se probó el HTML que producen las extensiones de plugins de terceros.
- Los exportadores (`export.ts`, `maqueta/`) leen HTML. Deben pasar a leer JSON o a serializarlo antes de exportar.

## Decisión propuesta

Aceptar ADR-004 con esta condición: el migrador conserva el HTML original en `extensions.legacyHtml` del nodo hasta el cierre de 2.0.
