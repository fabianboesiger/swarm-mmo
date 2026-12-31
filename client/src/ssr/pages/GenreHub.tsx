// The genre hub: what browser space strategy games are, and the comparisons under it.
//
// It is the category page as well as the index, which is why it carries prose of its own
// rather than only a card grid. A hub that were just links would be the thin half of a
// doorway set.
import { renderDocument } from "../components/Document.js";
import { JsonLd } from "../components/JsonLd.js";
import { CardGrid, FaqList, MapShot, PlayLink } from "../components/blocks.js";
import { Raw } from "../components/Raw.js";
import { CONTENT } from "../content/index.js";
import { breadcrumbJsonLd, faqPageJsonLd } from "../structuredData.js";
import type { Locale } from "../i18n/locales.js";
import type { Card } from "../types.js";

export function renderGenreHub(locale: Locale, comparisons: Card[], wikiCards: Card[]): string {
  const c = CONTENT[locale].genreHub;
  return renderDocument({
    locale,
    id: { kind: "genre-hub" },
    title: c.title,
    description: c.description,
    head: (
      <>
        <JsonLd
          data={breadcrumbJsonLd(locale, [{ name: c.heading, id: { kind: "genre-hub" } }])}
        />
        <JsonLd data={faqPageJsonLd(c.faq)} />
      </>
    ),
    children: (
      <>
        <h1>{c.heading}</h1>
        <p class="lead">{c.lead}</p>
        <p>
          <PlayLink variant="cta" placement="hub-top" />
        </p>
        <MapShot />
        <Raw class="prose" html={c.introHtml} />
        <h2>{c.comparisonsHeading}</h2>
        <CardGrid cards={comparisons} />
        <h2>{c.questionsHeading}</h2>
        <FaqList items={c.faq} />
        <h2>{c.guidesHeading}</h2>
        <Raw as="p" html={c.guidesLeadHtml} />
        <CardGrid cards={wikiCards} />
        <p>
          <PlayLink variant="cta" placement="hub" />
        </p>
      </>
    ),
  });
}
