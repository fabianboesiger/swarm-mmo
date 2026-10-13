// The /wiki landing page: what the game is, and the grid of guides.
import { renderDocument } from "../components/Document.js";
import { JsonLd } from "../components/JsonLd.js";
import { CardGrid, PlayLink } from "../components/blocks.js";
import { Raw } from "../components/Raw.js";
import { CONTENT } from "../content/index.js";
import { breadcrumbJsonLd } from "../structuredData.js";
import type { Locale } from "../i18n/locales.js";
import type { Card } from "../types.js";

export function renderWikiHub(locale: Locale, cards: Card[]): string {
  const c = CONTENT[locale].wikiHub;
  return renderDocument({
    locale,
    id: { kind: "wiki-hub" },
    title: c.title,
    description: c.description,
    head: (
      <JsonLd data={breadcrumbJsonLd(locale, [{ name: c.heading, id: { kind: "wiki-hub" } }])} />
    ),
    children: (
      <>
        <h1>{c.heading}</h1>
        <p class="lead">{c.lead}</p>
        <Raw class="prose" html={c.introHtml} />
        <p>
          <PlayLink variant="cta" placement="wiki" />
        </p>
        <h2>{c.guidesHeading}</h2>
        <CardGrid cards={cards} />
        <Raw as="p" class="muted" html={c.outroHtml} />
      </>
    ),
  });
}
