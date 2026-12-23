# Flujos de interfaz actuales (S0-09)

> Este documento describe la interfaz de la 1.x. La interfaz de la 3.0 está en [interface-audit.md](interface-audit.md).

Commit `d6e79a3`. Fuente: `src/Root.tsx`, `src/Welcome.tsx`, `src/Ribbon.tsx`, `src/App.tsx`, `src/Paleta.tsx`.

## Flujo de arranque

```mermaid
flowchart TD
  A[Abrir Shakes] --> B{Hay proyecto reciente guardado?}
  B -- Sí --> C[App con ese proyecto]
  B -- No --> D[Welcome: pantalla de inicio]
  D --> E[Crear al momento]
  D --> F[Abrir archivo o carpeta]
  D --> G[Elegir un reciente]
  E --> C
  F --> C
  G --> C
  C -->|Nuevo| H[Welcome sobre la App oculta]
  H -->|Cancelar| C
  C -->|Cerrar proyecto| D
```

- `Root.tsx` decide entre `Welcome` y `App`.
- Con "Nuevo", la App queda montada y oculta. Al cancelar, vuelve igual.
- "Cerrar proyecto" borra las claves `project` y `handle` de IndexedDB.

## Estructura de la pantalla de trabajo

| Zona | Contenido | Fuente |
|---|---|---|
| Cinta superior | Menú Archivo, buscador `Ctrl+K`, pestañas de la interfaz sencilla | `Ribbon.tsx` |
| Pestañas fijas | `guide`, `book`, `layout`, `cork`, `cards`, `timeline`, `map`, `style`, `search`, `review`, `versions` | `App.tsx:44` |
| Árbol | Navegación del manuscrito, accesible por teclado | `TreeView.tsx` |
| Editor | Una escena o capítulo. Vistas continua y dividida. | `App.tsx`, `VistasEscritura.tsx` |
| Barra derecha | Herramientas de plugins con panel | `ToolBar.tsx` |
| Paneles | Ajustes, Plugins, Buscar, Revisión, Maqueta | `SettingsPanel`, `PluginsPanel`, `Buscar`, `PanelRevision`, `Maqueta` |

## Atajos verificados

| Atajo | Acción |
|---|---|
| `Ctrl+N` / `Ctrl+O` | Nuevo / Abrir |
| `Ctrl+S` / `Ctrl+Shift+S` | Guardar / Guardar como |
| `Ctrl+K` | Paleta de acciones |
| `Ctrl+,` | Ajustes |
| `Esc` | Salir del modo concentración |
| `Ctrl+F` / `Ctrl+H` | Buscar / Buscar y reemplazar |
| `Ctrl+Shift+I` | Capturar una idea (bandeja de ideas) |
| `Tab` desde el inicio | Primer enlace: «Saltar al texto» lleva el foco al editor |
| `Alt+↑` / `Alt+↓` | Mover el elemento del árbol |
| `F2` / `Supr` | Renombrar / eliminar el elemento del árbol |

Los espacios (Concentración, Borrador, Consulta y Revisión), las sesiones y la captura de ideas también están en `Ctrl+K`.

## Flujo de guardado

```mermaid
flowchart TD
  A[Cambio en el editor] --> B[setProject]
  B --> C[Espera 600 ms sin cambios]
  C --> E[IndexedDB: project, siempre]
  C --> D{Hay archivo vinculado?}
  D -- No --> K[Fin]
  D -- Sí --> F[guardador.guardar]
  F --> G{lastModified cambió fuera?}
  G -- No --> H[Escribir archivo completo]
  G -- Sí --> I[Devuelve false: aviso al usuario]
  H --> J[Copia diaria en carpeta de copias]
```

Fuente: `src/App.tsx:214-224`. El debounce es de 600 ms y se reinicia con cada cambio. No hay tiempo máximo sin guardar: si el escritor teclea sin pausa, no se guarda. La spec 11.2 pide un máximo de 3 s.

Los fallos de IndexedDB y de archivo muestran un aviso (`w.idb`, `w.file`). El aviso se borra con el siguiente guardado correcto de IndexedDB.

## Puntos de fricción detectados (hipótesis)

Estas son hipótesis a validar con escritores (S0-10). No son hallazgos de uso real.

1. Hay 11 pestañas fijas más herramientas de plugins. La cinta sencilla oculta parte, pero el resto exige `Ctrl+K`.
2. No hay layouts guardables (Focus, Draft, Research, Review).
3. No hay captura rápida de ideas desde cualquier pestaña.
4. En móvil, la cinta, el árbol y la barra derecha no se adaptan igual que las vistas auxiliares.
5. El estado de guardado no distingue "guardado en navegador" de "guardado en archivo" de forma persistente (existe el aviso `w.saveNeeded`).
