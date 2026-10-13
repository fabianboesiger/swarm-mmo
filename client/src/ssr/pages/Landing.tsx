// Server-rendered landing page at "/". The game moved to PLAY_PATH so this URL can be
// crawlable HTML: the SPA rendered nothing a crawler could read, which left the site's
// most-linked page with no content on it.
//
// It is a pitch, not a reference. The mechanics live on the wiki.
import { renderDocument } from "../components/Document.js";
import { JsonLd } from "../components/JsonLd.js";
import {
  CardGrid,
  FactStrip,
  FaqList,
  PlayLink,
  ReadNext,
  SceneCanvas,
  SceneScript,
  SceneTiles,
} from "../components/blocks.js";
import { Raw } from "../components/Raw.js";
import { useSite } from "../components/site-context.js";
import { CONTENT } from "../content/index.js";
import { LANDING_STYLE } from "../styles.js";
import { faqPageJsonLd, organizationJsonLd, videoGameJsonLd, webSiteJsonLd } from "../structuredData.js";
import type { Locale } from "../i18n/locales.js";
import type { Card } from "../types.js";

/** Every genre page, so the site's most-linked page passes links straight to each one. */
function GenreLinks({ cards }: { cards: Card[] }) {
  const { t } = useSite();
  return (
    <ReadNext
      label={t.genre.landingLinks}
      links={cards.map((c) => ({ href: c.href, label: c.title }))}
    />
  );
}

export function renderLanding(
  locale: Locale,
  wikiCards: Card[],
  genreCards: Card[],
  referral?: string,
): string {
  const c = CONTENT[locale].landing;
  return renderDocument({
    locale,
    id: { kind: "landing" },
    title: c.title,
    description: c.description,
    style: LANDING_STYLE,
    head: (
      <>
        <JsonLd data={videoGameJsonLd(locale, c.description)} />
        <JsonLd data={webSiteJsonLd(locale)} />
        <JsonLd data={organizationJsonLd()} />
        <JsonLd data={faqPageJsonLd(c.faq)} />
      </>
    ),
    bodyEnd: <SceneScript />,
    aboveMain: (
      <>
        <div class="hero">
          <SceneCanvas preset="frontline" />
          <div class="vignette"></div>
          <div class="scrim"></div>
          <div class="inner">
            <h1>SWARM</h1>
            <Raw as="p" class="sub" html={c.heroLeadHtml} />
            <p>
              <PlayLink referral={referral} placement="hero" />
            </p>
            <Raw as="p" class="play-note" html={c.playNoteHtml} />
          </div>
        </div>
        <FactStrip facts={c.facts} />
      </>
    ),
    children: (
      <>
        <h2>{c.aboutHeading}</h2>
        <Raw class="prose" html={c.aboutHtml} />
        <SceneTiles tiles={c.tiles} />
        <h2>{c.questionsHeading}</h2>
        <FaqList items={c.faq} />
        <h2>{c.guidesHeading}</h2>
        <Raw as="p" html={c.guidesLeadHtml} />
        <CardGrid cards={wikiCards} />
        <GenreLinks cards={genreCards} />
        <div class="closer">
          <h2>{c.closerHeading}</h2>
          <p>
            <PlayLink referral={referral} placement="closer" />
          </p>
          <Raw as="p" class="muted" html={c.closerHtml} />
        </div>
      </>
    ),
  });
}
