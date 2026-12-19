# Formato de proyecto 1.x (`.shks`)

Fuente: `src/tree.ts`. Commit `d6e79a3`.

El archivo es JSON sin envelope. No tiene `format` ni `schemaVersion`.

```ts
interface Project {
  book: Node;                       // raíz de la obra
  cards: Card[];                    // fichas, compartidas por todas las obras
  goal: number;                     // meta de palabras
  versions: Version[];              // copias completas
  log: Record<string, DayLog>;      // clave: día
  dailyGoal: number;
  ext?: Record<string, any>;        // datos de plugins por id
  lang?: string;                    // idioma de la obra
  last?: string;                    // última pieza abierta
}
```

## Node

| Campo | Tipo | Nota |
|---|---|---|
| `id` | string | Estable. |
| `kind` | `blank \| universe \| saga \| book \| script \| part \| act \| chapter \| scene` | Define el nivel. |
| `title` | string | — |
| `content` | string (HTML) | Solo `chapter` y `scene`. |
| `summary` | string | Sinopsis. |
| `goal` | number | Meta de palabras. |
| `meta` | `Meta` | Solo universo, saga, libro y guion. |
| `status` | `draft \| revised \| final` | — |
| `date` | string | Texto libre. Sin calendario. |
| `children` | `Node[]` | El orden del arreglo es el orden de la obra. |

Reglas de anidación (`ACEPTA`):

- `blank` admite `chapter`, `part`, `book`, `script`, `saga`, `universe`.
- `universe` admite `saga`, `book`, `script`.
- `saga` admite `book`.
- `book` admite `chapter`, `part`. `part` admite `chapter`.
- `script` admite `scene`, `act`. `act` admite `scene`.

`Meta`: `author`, `year`, `blurb`, `cover` (data URL), `cw`, `ch`, `formato`.

`formato` es uno de: `novel`, `short`, `poetry`, `essay`, `article`, `diary`, `letters`, `film`, `theatre`, `comic`, `audio`. Solo cambia etiquetas y comportamiento del editor.

## Card

`id`, `type` (`character \| place \| object \| faction`), `name`, `alias` (apodos separados por coma), `sex` (`f \| m`), `notes`, `links` (`{to, label}[]`), `x`, `y` (posición en el mapa).

Solo el tipo `character` usa estos campos: `age`, `job`, `origin`, `virtues`, `flaw`, `backstory`, `lie`, `arc`, `trait`.

Migraciones activas al leer:

- Tipos en español (`Personaje`, `Lugar`, `Objeto`, `Facción`) pasan a ids en inglés.
- Formato v0 (solo libro) pasa por `normalize`.

## Version

`id`, `at` (ISO), `label`, `auto`, `book` (árbol completo), `cards` (lista completa).

## Contenido HTML

El HTML lo produce TipTap. Etiquetas que el editor conserva:

- Bloques: `p`, `h1`–`h6`, `ul`, `ol`, `li`, `blockquote`, `hr`, `br`, `table`, `tr`, `td`, `th`, `img`.
- Marcas: `strong`, `em`, `s`, `u`, `code`, `a`.
- Atributos propios: `data-sp` en `p`; `span[data-pie]` para notas al pie; `img[data-w, data-h, data-ancho]` con `src` `data:image/jpeg`.

Ver `docs/architecture/spike-html-json.md`.

## Datos de plugins

`ext.<id>` es un objeto libre. Cada plugin define su forma. No existe esquema ni versión. Lista de claves en `current-state.md`.

## Lo que el formato no tiene

- Número de versión del esquema.
- Hash o número de revisión del archivo.
- Entidades fuera de las 4 fichas.
- Relaciones fuera de `Card.links`.
- Calendario narrativo.
- Referencias a fichas dentro del texto (las menciones se calculan por nombre).
