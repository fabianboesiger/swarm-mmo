// A single genre article: the comparison pages under the hub.
//
// Same shape as a wiki article, plus its own FAQ and a link list into the wiki. The FAQ is
// per page rather than shared with the hub: two pages carrying the same FAQPage rich result
// would be two pages saying the same thing, which is the doorway smell these pages have to
// avoid.
import { renderDocument } from "../components/Document.js";
import { JsonLd } from "../components/JsonLd.js";
import { FaqList, MapShot, PlayLink, ReadNext } from "../components/blocks.js";
import { Raw } from "../components/Raw.js";
import { useSite } from "../components/site-context.js";
import { CONTENT } from "../content/index.js";
import { breadcrumbJsonLd, faqPageJsonLd } from "../structuredData.js";
import { pathFor } from "../routes.js";
import type { Locale } from "../i18n/locales.js";
import type { GenrePage, WikiPage } from "../types.js";

function WikiLinks({ pages }: { pages: WikiPage[] }) {
  const { locale, t } = useSite();
  if (pages.length === 0) return null;
  return (
    <ReadNext
      label={t.genre.readMore}
      links={pages.map((p) => ({
        href: pathFor(locale, { kind: "wiki-article", page: p.page }),
        label: p.nav,
      }))}
    />
  );
}

function Siblings({ pages }: { pages: GenrePage[] }) {
  const { locale, t } = useSite();
  return (
    <ReadNext
      label={t.genre.readNext}
      links={[
        ...pages.map((p) => ({
          href: pathFor(locale, { kind: "genre-article", page: p.page }),
          label: p.nav,
        })),
        { href: pathFor(locale, { kind: "genre-hub" }), label: t.genre.allPages },
      ]}
    />
  );
}

export function renderGenreArticle(
  locale: Locale,
  page: GenrePage,
  siblings: GenrePage[],
): string {
  const hub = CONTENT[locale].genreHub;
  const wikiPages = page.wikiLinks
    .map((id) => CONTENT[locale].wiki.find((p) => p.page === id))
    .filter((p): p is WikiPage => Boolean(p));
  return renderDocument({
    locale,
    id: { kind: "genre-article", page: page.page },
    title: page.title,
    description: page.description,
    head: (
      <>
        <JsonLd
          data={breadcrumbJsonLd(locale, [
            { name: hub.heading, id: { kind: "genre-hub" } },
            { name: page.heading, id: { kind: "genre-article", page: page.page } },
          ])}
        />
        <JsonLd data={faqPageJsonLd(page.faq)} />
      </>
    ),
    children: (
      <>
        <h1>{page.heading}</h1>
        <p class="lead">{page.lead}</p>
        <p>
          <PlayLink variant="cta" placement="article-top" />
        </p>
        <MapShot />
        <Raw class="prose" html={page.body} />
        <h2>{page.questionsHeading}</h2>
        <FaqList items={page.faq} />
        <p>
          <PlayLink variant="cta" placement="article" />
        </p>
        <WikiLinks pages={wikiPages} />
        <Siblings pages={siblings} />
      </>
    ),
  });
}
