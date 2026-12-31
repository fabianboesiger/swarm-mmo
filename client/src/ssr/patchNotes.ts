// Express router for the patch notes page. The history lives in content/patchNotes.ts; this
// module maps a URL onto it and renders. Imported only by the Express server, never bundled
// into the client.
import express from "express";
import { renderPatchNotes } from "./pages/PatchNotes.js";
import type { Locale } from "./i18n/locales.js";
import { sendHtml } from "./http.js";
import { createRenderCache } from "./renderCache.js";

/** Express router serving the patch notes page for one locale. */
export function createPatchNotesRouter(locale: Locale): express.Router {
  const router = express.Router();
  // The longest render on the site: every entry ever written, laid out on one page.
  const cached = createRenderCache();

  router.get("/patch-notes", (_req, res) => {
    sendHtml(res, cached("patch-notes", () => renderPatchNotes(locale)));
  });

  return router;
}
