# Accessibility test

`node scripts/e2e.mjs INT` checks the keyboard, the focus, the reduced motion, the touch screen and the names that Edge gives to a screen reader.
`src/styles/tokens.test.ts` checks the contrast.
A person must do the tests on this page, because a machine cannot judge what a screen reader says.

Status on 2026-12-24: nobody has done these tests for version 3.0.

## Preparation

1. Windows: install NVDA and open Shakes on the desktop.
2. macOS: press Cmd+F5 to start VoiceOver, and open Shakes.
3. Create a project with two chapters and one character.
4. Do not use the mouse.

## Routes

| No. | Route | Correct result |
|---|---|---|
| 1 | Press Tab from the top of the window. | The first stop is «Skip to the text». Each mode, menu and button says its name. |
| 2 | Open the File menu with the down arrow. Go through it. Press Escape. | The reader says «expanded» and each command. The focus goes back to the menu. |
| 3 | Go to the modes. Press the right arrow. | The reader says the name of the mode, «selected» and its position. |
| 4 | Go to the tree. Use the arrows, F2, Delete and Ctrl+Z. | The reader says the level and the title. It says where the deleted chapter goes. |
| 5 | Press Ctrl+K. Write «cards». Press Enter. | The reader says the number of results and the selected command. The focus goes to the new page. |
| 6 | Write a sentence with a spelling mistake. | The reader says the text while you write. It says «spelling error» on the word. |
| 7 | Press Ctrl+S. | The reader says that the file is saved. |
| 8 | Empty the trash. | The reader says the question. The focus is on «Cancel». |
| 9 | Open Settings. Change the density and the size of the interface. | The reader says the option and its state. |
| 10 | Turn on the high contrast of Windows. Repeat routes 1 and 5. | You can see the focus, the selected tab and the borders of the buttons. |
| 11 | Record a change in the text. Press F7. Press «Accept» in the bar of the review. | The reader says the author, the date and the text of the change: «Adds “calm”». |
| 12 | Open Plan, Outline, Table. Go through the cells with the arrows. Press Enter, change the text, and press Escape. | The reader says the column and the text of the cell. After Escape, the cell has its old text and the focus. |
| 13 | In the tree, press Shift+down arrow and Alt+up arrow. | The reader says that two items are selected. The focus stays on the item that moved. |
| 14 | In the text, press Ctrl+Alt+F. Write the name of an author, choose the source with the arrows, and press Enter. | The reader says the name of the window, each source and the words that the text will have. The focus goes back to the text. |
| 15 | Open Plan, Sources. Open a source with Enter. Go to Control and open a row. | The reader says that the row is expanded. The row of Control goes to its place in the text. |
| 16 | Open Publish, Layout. Go to «Master pages and sections». Press «New master» and write in the fields. | The reader says the page (left or right), the band (top or bottom) and the place of each field. |
| 17 | Export an EPUB with an image that has no description. | The reader says «Error» or «Warning» before each line. Enter on a line closes the window and goes to the image. |
| 18 | Open a poem. Go to a verse with the arrows. Open «More» and choose «Break or join the synalepha». | The reader says the text of the verse without the numbers. The menu closes and the focus goes back to the text. |
| 19 | In an essay, open Plan, Argument. Add a claim, an evidence and its source. | The reader says the warnings when they change. Each field says its name. |
| 20 | Put the cursor in a word with a spelling mistake. Press Shift+F10. Go through the menu with the arrows. Press Enter. | The reader says each suggestion. After Enter, the focus goes back to the text. |
| 21 | Go through a paragraph with a comment, an insertion, a deletion and a change of format. | The reader says the start of each mark, and the text of the comment. |
| 22 | Open Plan, Connections. Press Tab until the map. Use the arrows and Enter. Press Shift and an arrow. | The reader says the card and its links. Enter opens the card. Shift and an arrow move the card. |
| 23 | Open Plan, Story. Go to the plots. Use the arrows and Space. | The reader says the plot, the chapter and if the plot is in it. |
| 24 | Open the search with Ctrl+F. Press Escape. Open the context panel, go into it, and press Escape. | The focus goes back to the text, and then to the button of the context panel. |
| 25 | Export a PDF of a long book. | The reader says the steps and the end of the export. |

## Known limits

- The numbers in the margin of a poem are visual. The head of the chapter says the form, the verses, the measure and the rhyme as text.
- Each reader decides if it says the marks of the text. In NVDA, look at the options of «Document formatting».
- The names of the marks are only on the screen. The files do not have them.
- The small window of a change opens with a click. With the keyboard, use F7 and the bar of the review.
