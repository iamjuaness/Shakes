# Interface audit before the 3.0 redesign

Date: 2026-12-21. Build: branch `feat/base-3.0`, before the redesign.
Method: `node scripts/screenshots.mjs <folder>` captured the start screen, the settings and each of the 38 modules at 1400 × 900.
The source files under `src/` and `plugins/herramientas/` confirmed each finding.

## Findings

| No. | Finding | Where | Rule it breaks |
|---|---|---|---|
| A1 | The text starts 380 px below the top of the window. Six rows come first: modes, tabs, ribbon, title, mentions, format. | Manuscript | The editor is the protagonist |
| A2 | The ribbon and the icon bar copy Word and VS Code. The interface looks like an office program. | All modules | Visual identity |
| A3 | Five filled violet elements compete on one screen: File, workspace, Tree, primary button, active tab. | All modules | Visual hierarchy |
| A4 | The header shows the name of the open chapter in modules that do not work on that chapter. | Guide, Corkboard, Timeline, Statistics, Changes, Versions, Story, Plugins, Settings | Standard headers |
| A5 | The header is empty when no card is open. | Cards | Standard headers |
| A6 | Fields keep the grey style of the browser. The stylesheet names each field group and misses some. | Story, Plugins, Publishing kit, Draft, both generators, Workshop, Interview, World timeline, Changes, status bar | Shared components |
| A7 | A tool opens under the last mode that was used. Family tree shows the tabs of Publish. | 21 tools | Consistent navigation |
| A8 | The icon bar has 21 icons without a name. | All modules in full mode | Navigation, accessibility |
| A9 | The timer and «Only forward» cover the status bar and the last line of text. | Manuscript | The editor is the protagonist |
| A10 | The status bar holds 14 controls and uses two rows. | All modules | Visual hierarchy |
| A11 | The search panel stays open next to modules it cannot search. | All modules | Consistent navigation |
| A12 | The name of the selected category is white on white. | Plugins | Contrast |
| A13 | Empty states use a fixed margin of 30 % of the window. A section with no data pushes the next one off the screen. | Story and 9 tools | Complete interface states |
| A14 | The calendar is wider than its panel, and a chip with two lines becomes a circle. | Calendar | Adaptable design |
| A15 | «Not saved» is red when the text is safe on this computer. | Status bar | Interface states |
| A16 | Colour emoji work as icons next to line icons. | Command palette, start screen, status bar, format bar, Side notes, Timer | Visual identity |
| A17 | There are 24 literal colours, 8 radii, 14 font sizes and 8 stacking levels in the stylesheet. | `src/App.css` | Central design system |
| A18 | 21 of the 38 combinations of theme and mode have text below 4.5:1. | Themes | Accessibility |
| A19 | A second dialog replaces the first one, and the first one never answers. Focus can leave a dialog. | `src/dialog.tsx` | Accessibility |
| A20 | Below 700 px the tree takes a quarter of the window, above the text. | Manuscript | Adaptable design |
| A21 | The start screen uses a violet and coral gradient that no other screen uses. | Start screen | One product |

## Decisions

1. One bar on top: the File, Project and View menus, the four modes, the Tools menu, the command palette and the settings.
2. Each tool belongs to a mode. The Tools menu lists all of them by purpose, with an icon and a name.
3. Each module has the same header: path, title, description and actions. The manuscript has its title on the page, above the text.
4. One accent colour. It marks the current place and the one main action. It never fills a menu or a toggle.
5. The interface uses a sans-serif face. Titles use EB Garamond. The manuscript uses the face that the writer selects.
6. All values come from `src/styles/tokens.css`. `src/styles/tokens.test.ts` refuses a literal colour in another stylesheet.

## Final audit

Date: 2026-12-21. The new build has captures of all the modules at 1400 × 900, and of 16 states: menus, dialogs, tour, density and views.
Part of the modules also has captures in the dark theme and at 1024, 820 and 375 px.

| Findings | Result |
|---|---|
| A1, A9, A10 | Three fixed rows stay above the text and take 116 px. Before, six rows took 380 px. The title scrolls away with the text. The strips of the tools never cover it. |
| A2, A3, A16, A21 | The ribbon, the icon bar, the gradient and the emoji icons do not exist. |
| A4, A5, A7, A8, A11 | All the modules use `PageHeader`. Each tool opens in its mode. The search panel opens only in the manuscript. |
| A6, A12, A13, A14, A15, A17 | All the modules use the shared components and the tokens. |
| A18 | All the themes reach 4.5:1 in the two modes. Six theme plugins changed the lightness of some colours, not their hue. |
| A19 | Dialogs wait in a queue. A native `<dialog>` keeps the focus. |
| A20 | The tree is a drawer below 760 px. |

The second pass also corrected these faults:

- The title of a chapter did not show the keyboard focus.
- The continuous view left half a window of empty space between two chapters.
- The page was wider than the window between 760 and 1000 px.

## Second audit

Date: 2026-12-24. Build: branch `feat/editor-3.0`, block 14 of the specification. This audit covers the panels that blocks 6 to 13 added.
`scripts/screenshots.mjs` opened 88 modules and states, plus the pages of ten types of work. It ran in these conditions:

| Condition | Coverage |
|---|---|
| Light, 1400 × 900 | All the modules and states |
| Dark, 375 × 812, touch | All the modules and states |
| Interface at 80 %, 1400 × 900 | All the modules |
| Interface at 150 %, 375 × 812 | All the modules, and the main states |
| High contrast | 17 modules and states |

The first run found these faults. The last run finds none of them.

| No. | Finding | Correction |
|---|---|---|
| B1 | Links, checkboxes, sliders and the arrows of the tree were 14 to 22 px high. On a touch screen, many controls were below 44 px. | `--target` |
| B2 | The nodes of three maps and of the plots answered only to the mouse. | `src/ui/keyboard.ts` |
| B3 | In high contrast, the switches, the bars and the calendar of the days showed no state. | `src/styles/system.css` |
| B4 | The names of the plots and of the links had less than 4.5:1 in the light themes. | `tinta` |
| B5 | The page was 411 px wide in a window of 375 px, with the interface at 125 %. | The format bar can use two lines |
| B6 | Eight tools, the layout and the analyses drew their own empty, loading and error texts. | `Empty`, `Progress`, `Failure` |
| B7 | More than 20 questions before a loss of data did not name the thing, did not say how to get it back, or had the button «Accept». | The texts and `confirmAsk` |
| B8 | The focus went to the top of the page after a side panel or a menu closed. | `useFocusBack`, `Menu` |

The start screen is higher than a small window, and it scrolls. That is not a fault.

## Limits

- WebKit does not know `calc-size()`. On Linux and macOS with a touch screen, a button with one or two letters can be narrower than 44 px.
- Nobody has tested the redesign with a screen reader. [prueba-accesibilidad.md](../prueba-accesibilidad.md) has the routes.
- Nobody has tested the redesign in the desktop window or on macOS. The captures come from Edge.
- The images in `docs/screenshots/` show the interface of version 2.1.
