# MedMap

## Anatomy and pathology

Open **Anatomy** to choose an illustration. Drag another illustration onto it or tap **+** to combine figures. This creates an independent Multiselect screen and keeps the original anatomy map intact. Use **New card** for a blank screen.

Select **Save pathology**, enter a name and choose the main system. For a screen covering several systems you can choose **Multisystem**. The **Pathology** tab lists saved screens directly under each system. The pencil renames a screen or changes its system. A pin created on a standalone anatomy map also appears here until its screen is filed.

To save a separate copy of an existing pathology, enter the new name and select **Save as a new pathology**. Changes to the open screen autosave in the current browser.

## Text boxes and recall

- Select **Text** and tap the canvas. Type directly in the rectangle. Enter finishes, Shift + Enter adds a line, and Escape cancels. Double-click or double-tap to edit.
- The right toolbar controls font, size, alignment, width, colors, opacity and borders. On small screens tap **Text box** on the right to open the controls.
- **Link to anatomy** sets a point on a figure. Drag the text box freely. Moving, rotating or resizing its figure carries the point along. Use **Change anchor** to pick another point or the × beside it to remove the link.
- Under **Pathology**, turn on **Hide notes** to cover the text boxes and pin labels. Tap each […] to check the answer, then tap it again to cover it. Turn off Hide notes to resume editing.
- **Export → Copy page as PNG** or **Ctrl + Shift + C** copies the whole screen, including offscreen figures. Hidden answers remain covered. PNG and JPEG downloads are available.

## Notebook compatibility

Use JSON backup and restore when changing browsers or devices. Restoring replaces the current notebook. The first time you open a notebook with the earlier step bar, MedMap keeps the selected populated drawing and preserves other distinct, populated drawings as numbered versions in Pathology. Previously saved custom maps remain available there. New screens have a single canvas.

## Build

Run `node build.mjs` with Node 20 or newer. The generated `dist/index.html` is self-contained and works offline in a current browser. Vercel runs the same build. The app uses the same path-based storage key as the previous version.

Edit the files in `src/`. The original HTML in `artwork/medmap-v1.html` is a read-only source for the embedded illustrations, their attribution metadata and the Inter font. The build parses only those sections and verifies the catalog and output script. The previous application logic is not included in the generated file.

With Playwright and Chrome available, run `node tests/cards.cjs` after the build for the desktop and touch smoke tests. The browser tests use temporary profiles and intercept clipboard writes.
