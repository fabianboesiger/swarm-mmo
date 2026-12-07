// Bundled, so the CSP keeps font-src to 'self' and the first frame does not wait on a CDN.
import "@fontsource-variable/inter/index.css";
import "@fontsource-variable/space-grotesk/index.css";
import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import { getLocale, initLocale, isRenderableLocale, loadCatalog, registerRenderableLocales } from "./i18n";
import { colourVision } from "./colourVision";
import { applyPaletteToDocument } from "./palette";
import { isTouchDevice } from "./useViewport";

// Before the first render: resolves ?lang= / stored preference / browser preference, and
// sets <html lang>. The website links into the game with ?lang= for a non-English page, so
// a reader who came from a translated wiki lands in the game in the same language.
registerRenderableLocales(isRenderableLocale);
initLocale();

// The stored Colour vision mode's CSS variables, also before the first render, so no panel
// paints in Default's colours first.
applyPaletteToDocument(colourVision());

// Touch-sized controls: the `touch-ui` rules in index.html raise every panel control to a
// 44 px target on a touchscreen. A class rather than a flag threaded through every inline
// style, and set once: touch capability does not change for the life of the page.
document.body.classList.toggle("touch-ui", isTouchDevice());

// Then fetch that language's catalogue, which is its own chunk so the other four are not
// downloaded to be ignored. Rendering before it lands would paint the whole UI in English
// and swap it a moment later, so the first render waits — one same-origin request for a
// file the module preload scanner has already started on.
//
// A failure here is not worth blocking the game for: `makeT` falls back to English key by
// key, so a player gets a readable UI in the wrong language rather than a blank page.
loadCatalog(getLocale())
  .catch(() => {})
  .then(() => {
    ReactDOM.createRoot(document.getElementById("root")!).render(
      <React.StrictMode>
        <App />
      </React.StrictMode>
    );
  });
