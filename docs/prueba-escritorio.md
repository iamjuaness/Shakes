# Desktop test

The tests in Edge (`node scripts/e2e.mjs`) use the web version. They do not open the window of the desktop, its dialogs or its files.
A person must do the tests on this page on Windows and on macOS before a release.

Status on 2026-12-24: nobody has done these tests for version 3.0.
On that date, a script did parts of routes 1, 2, 3, 6, 8, 10 and 15 on Windows 11, and they passed. It used a build with a test identifier.
On that computer another program takes the place of the Windows file dialog. The dialog of Windows itself has no test.

## Preparation

**Warning:** Do these tests with a copy of a project. Do not use your only copy of a book.

1. Install the build of the version that you test.
2. Copy `ejemplos/La_ultima_farola.shks` to a new folder. The routes call this folder «the test folder».
3. Prepare a small disk of 5 to 20 MB for route 12:
   - Windows: open Disk Management, choose Action › Create VHD, and format the new disk.
   - macOS: open Disk Utility, choose File › New Image › Blank Image.
4. Write the system, its version and the result of each route in the table at the end.

## Routes

| No. | Route | Correct result |
|---|---|---|
| 1 | Open: press «Abrir» and choose the project. | The dialog is in front of the window. The book opens. The status bar has the name of the file. |
| 2 | Open: close Shakes, open it again, and choose the project in the list of recent projects. | The book opens at the same place. The system does not ask for a permission. |
| 3 | Save: write a sentence and wait 5 seconds. | The status bar says «Guardado» and the time. The date of the file changes. No file ends in `.tmp`. |
| 4 | Save as: choose a new name in the test folder. Write a sentence. | The new file has the sentence. The first file does not have it. |
| 5 | Export: make a PDF, an EPUB and a Word file in the test folder. | Each file opens in another program. |
| 6 | Close with changes: write a sentence and close the window immediately. Open Shakes again. | The window closes in 5 seconds or less. The sentence is in the book and in the file. |
| 7 | Close with changes and no file: create a project, write a sentence, and close the window immediately. Open Shakes again. | The project is in the start screen, in «Sin archivo», or it opens with the sentence. |
| 8 | Conflict: with the book open, put another version of the file in its place from another program. Write a sentence. | Shakes says that the file changed outside. It does not write on the file. |
| 9 | Conflict: press «Cargar el del disco». Repeat route 8 and press «Guardar el mío». | The version that you did not choose is in «Versiones», in the two cases. |
| 10 | Read-only file: close the book and make the file read-only. Open it and write a sentence. | Shakes says that it could not write the file. The file does not change. The sentence is in Shakes after you open it again. |
| 11 | Read-only file: press «Guardar como…» and choose a new name. | The new file has the sentence. The message goes away. |
| 12 | Full disk: save a copy of the project on the small disk. Fill the disk with other files. Write a sentence. | Shakes says that it could not write the file. The file of the small disk opens and has its earlier text. |
| 13 | Full disk: delete the other files. Write one more word. | Shakes saves the file, and the message goes away. |
| 14 | Disk that goes away: take out the small disk while the book is open. Write a sentence and close the window. | Shakes says that it could not write the file. After you open it again, the sentence is in «Sin archivo». |
| 15 | No connection: turn off the network. Open Shakes and write in Spanish, English, Portuguese, French and German. | The app opens. It marks the spelling mistakes in the five languages. |

To make a file read-only:

- Windows: open Properties of the file and choose «Read-only».
- macOS: press Cmd+I on the file and choose «Locked». Repeat the route with `chmod 444`, because the two protections are different.

## Results

| Date | System and version | Version of Shakes | Routes that pass | Routes that fail |
|---|---|---|---|---|
| | | | | |
