# Qué piden los escritores y qué le falta a Shakes

Búsqueda web del 4 de diciembre de 2026.

**Fiabilidad.** La evidencia es débil. No aparecieron hilos de Reddit ni foros en español útiles. Casi todo son blogs, reseñas y páginas de competidores, leídos como resúmenes del buscador. Sirve para generar ideas, no para medir demanda. Los huecos de Shakes se comprobaron con el README, el CHANGELOG y búsquedas por palabra en el código, sin probar la app.

## Quejas repetidas

| Queja | Shakes hoy |
|---|---|
| Curva de aprendizaje y exceso de funciones ([reseña](https://kimaireviews.com/reviews/scrivener-review), [foro](https://www.writingforums.com/threads/writing-software.116159/)) | Parcial: modos, guía y recorrido. Riesgo real al añadir más |
| Sincronización con el móvil y pérdida de texto ([reseña](https://traksource.com/scrivener-review/), [iA Writer](https://play.google.com/store/apps/details?id=net.ia.iawriter.x)) | Copias diarias y aviso de cambio externo. Sin app móvil |
| Exportar y compilar es confuso ([reseña](https://kimaireviews.com/reviews/scrivener-review)) | Maquetar con vista previa |
| Wiki del mundo integrada e historial de versiones ([foro](https://forum.wackywriters.com/t/features-you-wish-writing-tools-apps-had/16045)) | Fichas y versiones |
| Querer garantías de que no hay IA ([comparativa](https://www.bookishelf.com/best-novel-writing-software/)) | Cumple, pero se puede destacar más |
| No poder demostrar que el texto es propio ([FAQ de Jane Friedman](https://janefriedman.com/ai-and-publishing-faq-for-writers/)) | Falta |
| Constancia, bloqueo, TDAH ([ADHD Novelist](https://adhdnovelist.com/), [WritingHabit](https://writinghabit.app/)) | Metas, pomodoro y sprints. Sin rachas |
| Dislexia y dictado ([StimuWrite](https://indieauthormagazine.com/stay-focused-keep-writing-how-stimuwrite-helps-neurodivergent-authors-beat-distraction/)) | Sin fuente para dislexia ni dictado |
| Comentarios de lectores beta dispersos ([BetaShelf](https://www.betashelf.com/)) | Pestaña Cambios: un lector cada vez |
| Seguimiento de envíos a agentes y revistas ([QueryTracker](https://writeseen.com/blog/querytracker), [Writing Submitter](https://writingsubmitter.com/)) | Kit de publicación sin registro de envíos |
| Programar muchos capítulos de novela web de golpe ([Royal Road](https://www.royalroad.com/forums/thread/123608)) | Falta |

## Propuestas, en orden

Tamaño: S = días, M = una o dos semanas, L = más. Son estimaciones.

| # | Propuesta | Forma | Tamaño | Por qué |
|---|---|---|---|---|
| 1 | **Rachas y calendario de palabras**, con fecha límite que calcula la cuota diaria y días libres sin romper la racha | Plugin | S | Reutiliza el progreso diario |
| 2 | **Registro de envíos**: a quién, fecha, estado, plazo y respuesta | Plugin (o dentro de `kit-publicacion`) | S | Hueco claro |
| 3 | **Accesibilidad de lectura**: fuente OpenDyslexic, interlineado, resaltar párrafo o frase actual | Plugin | S | Barato |
| 4 | **Publicación serial**: copiar capítulo limpio para Wattpad, AO3 o Royal Road, y calendario de capítulos en reserva | Plugin | M | Público poco atendido |
| 5 | **Certificado de proceso**: registro local de sesiones, tecleado frente a pegado, informe exportable | Plugin + núcleo | M | Diferenciador. Demuestra el proceso, no la autoría: no prometer más |
| 6 | **Lectores beta**: exportar un HTML autónomo para comentar por capítulo y fusionar varias respuestas | Núcleo | M | Amplía Cambios sin servidor |
| 7 | **Móvil**: primero la web instalable y sin conexión (PWA), con guardado en carpeta sincronizada del usuario | Núcleo | M a L | La queja más fuerte; Android o iOS nativo es L |
| 8 | Modo «solo avanzar» (sin borrar) para vencer al crítico interno | Plugin | S | Idea propia, no salió en la búsqueda |

**Estado (1.2.0):** las ocho están hechas. Rachas, lectura cómoda, lectores beta y la web sin conexión van en el núcleo; envíos, entregas, registro del proceso y solo avanzar son plugins. Además, interfaz sencilla por defecto para quien empieza. La app móvil nativa no se hizo: la web instalable cubre el móvil.

Ya en la lista de [MEJORAS.md](MEJORAS.md) y coherente con esto: sugerencias en vivo y Word con control de cambios.

**Dictado:** probar antes el del sistema (Win+H en Windows). Hacer uno propio sin conexión es caro.

## Pendiente de investigar

- Reddit directo (r/writing, r/Scrivener) y foros en español.
- Poesía, cómic y teatro: no salió nada específico.
- Lectores de ARC y regalías en autopublicación: sin resultados.
