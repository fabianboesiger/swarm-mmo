// A single wiki sub-page. The body is hand-authored HTML (intentional <b>/<table>) and is
// injected raw; everything around it is components.
//
// The <Raw> wrapper adds a <div class="prose"> the string version did not have. That is
// safe here: no stylesheet rule selects a direct child of <main>, the h1 and lead stay
// outside the wrapper so `h1+p.lead` still matches, and .siblings' top margin collapses
// through a wrapper that has no border or padding.
import { renderDocument } from "../components/Document.js";
import { JsonLd } from "../components/JsonLd.js";
import { PlayLink, ReadNext } from "../components/blocks.js";
import { Raw } from "../components/Raw.js";
import { useSite } from "../components/site-context.js";
import { CONTENT } from "../content/index.js";
import { pathFor } from "../routes.js";
import { articleJsonLd, breadcrumbJsonLd } from "../structuredData.js";
import type { Locale } from "../i18n/locales.js";
import type { WikiPage } from "../types.js";

function Siblings({ pages }: { pages: WikiPage[] }) {
  const { locale, t } = useSite();
  return (
    <ReadNext
      label={t.wiki.readNext}
      links={[
        ...pages.map((p) => ({
          href: pathFor(locale, { kind: "wiki-article", page: p.page }),
          label: p.nav,
        })),
        { href: pathFor(locale, { kind: "wiki-hub" }), label: t.wiki.allTopics },
        { href: pathFor(locale, { kind: "genre-hub" }), label: CONTENT[locale].genreHub.heading },
      ]}
    />
  );
}

export function renderWikiArticle(
  locale: Locale,
  page: WikiPage,
  related: WikiPage[],
): string {
  const hub = CONTENT[locale].wikiHub;
  return renderDocument({
    locale,
    id: { kind: "wiki-article", page: page.page },
    title: page.title,
    description: page.description,
    head: (
      <>
        <JsonLd
          data={breadcrumbJsonLd(locale, [
            { name: hub.heading, id: { kind: "wiki-hub" } },
            { name: page.heading, id: { kind: "wiki-article", page: page.page } },
          ])}
        />
        <JsonLd data={articleJsonLd(locale, { kind: "wiki-article", page: page.page }, page)} />
      </>
    ),
    children: (
      <>
        <h1>{page.heading}</h1>
        {page.lead ? <Raw as="p" class="lead" html={page.lead} /> : null}
        <p>
          <PlayLink variant="cta" placement="wiki-top" />
        </p>
        <Raw class="prose" html={page.body} />
        <p>
          <PlayLink variant="cta" placement="wiki" />
        </p>
        <Siblings pages={related} />
      </>
    ),
  });
}
