# MedMap

Use **Anatomy** to open a map. Drag another illustration onto it or tap the **+** next to a search result or map. The first addition creates an independent copy under **Multiselect**. The original map stays intact. Use **New card** to start blank.

- **Save card** focuses the card name. Enter a name and press Enter. Changes are saved in the current browser. Use the menu under the title to arrange the figures or save a separate copy.
- Drag a figure to move it, use the corner handle to resize, or use the round handle to rotate. Shift-click to select several. Figures persist through all steps. A pin or marking placed on a figure moves with it. Deleting a figure leaves the notes and markings available.
- Select **Text** and tap the page. Enter finishes, Shift + Enter adds a line, and Escape cancels. Double-click or double-tap to edit. Use **Add pathology** to name a finding, then tap the page for the pin.
- **Export → Copy page as PNG** or **Ctrl + Shift + C** copies the full visible contents of the current step, including offscreen figures. Selection handles and controls are omitted. Hidden layers and hidden labels stay hidden. The image includes the card title and illustration credits. JPEG copy appears where the browser supports it. PNG and JPEG downloads are always available.
- Use JSON backup and restore to move your notebook between browsers or devices. Cards and imported images are included. Restoring replaces the current notebook.

## Build

Run `node build.mjs` with Node 20 or newer. The generated `dist/index.html` is self-contained and works offline in a current browser. Vercel runs the same build. The app uses the same path-based storage key as the previous version.

Edit the files in `src/`. The original HTML in `artwork/medmap-v1.html` is a read-only source for the embedded illustrations, their attribution metadata and the Inter font. The build parses only those sections and verifies the catalog and output script. The previous application logic is not included in the generated file.

With Playwright and Chrome available, run `node tests/cards.cjs` after the build for the desktop and touch smoke tests. The browser tests use temporary profiles and intercept clipboard writes.
