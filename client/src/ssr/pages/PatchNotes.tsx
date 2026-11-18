// The patch notes page: one dated list of every player-visible change, newest first.
//
// Unlike a wiki article this carries no articleJsonLd — it is a list that keeps growing, not
// a single piece of writing — but it does get a breadcrumb, like every other page.
import { renderDocument } from "../components/Document.js";
import { JsonLd } from "../components/JsonLd.js";
import { PlayLink } from "../components/blocks.js";
import { Raw } from "../components/Raw.js";
import { CONTENT } from "../content/index.js";
import { patchNotesBody } from "../content/patchNotes.js";
import { breadcrumbJsonLd } from "../structuredData.js";
import type { Locale } from "../i18n/locales.js";

export function renderPatchNotes(locale: Locale): string {
  const page = CONTENT[locale].patchNotes;
  return renderDocument({
    locale,
    id: { kind: "patch-notes" },
    title: page.title,
    description: page.description,
    head: (
      <JsonLd
        data={breadcrumbJsonLd(locale, [{ name: page.heading, id: { kind: "patch-notes" } }])}
      />
    ),
    children: (
      <>
        <h1>{page.heading}</h1>
        <p class="lead">{page.lead}</p>
        <p>
          <PlayLink variant="cta" placement="patch-notes" />
        </p>
        <Raw class="prose" html={patchNotesBody(locale)} />
      </>
    ),
  });
}
