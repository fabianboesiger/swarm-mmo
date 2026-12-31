// Reusable blocks for the server-rendered pages. Every page that needs a Play button, a
// card grid, a live scene or an FAQ builds it from here rather than hand-writing markup,
// so the look and the hrefs stay in one place.
//
// Their CSS lives in styles.ts (COMPONENT_STYLE), which Document always includes, so these
// are available to any page without it shipping CSS of its own.
import { playHref } from "../routes.js";
import { MAP_SHOT } from "../site.js";
import { useSite } from "./site-context.js";
import type { Card, Fact, QuestionAnswer, SceneTile } from "../types.js";

/** Loads the landing-page canvas scenes. Deferred, and it attaches itself. */
export function SceneScript() {
  return <script src="/scene.js" defer></script>;
}

/**
 * A link into the game, carrying the reader's language across the hop into the SPA.
 *
 * `variant: "big"` is the filled hero button, `"cta"` the outlined inline one the wiki and
 * leaderboard use. `referral` is a referral code, the one param that has to survive the hop
 * into the SPA. It is not called `ref`: that name is reserved by the JSX runtime, which
 * swallows it instead of passing it to the component, and the link silently loses the code.
 *
 * `placement` names where on the page the link sits; the analytics snippet reports it with
 * every click (`play_click`, see analytics.ts), so the funnel shows which button people use.
 *
 * Attribute order matters: the SEO tests assert on `class="play" href="/play"`, and Preact
 * serialises attributes in source order.
 */
export function PlayLink({
  label,
  variant = "big",
  referral,
  placement,
}: {
  label?: string;
  variant?: "big" | "cta";
  referral?: string;
  placement: string;
}) {
  const { locale, t } = useSite();
  const href = playHref(locale, referral ? { ref: referral } : {});
  if (variant === "cta") {
    return (
      <a class="cta" href={href} data-placement={placement}>
        {label ?? t.play.now}
      </a>
    );
  }
  return (
    <a class="play" href={href} data-placement={placement}>
      <span class="tri" aria-hidden="true"></span>
      {label ?? t.play.label}
    </a>
  );
}

/** The four-up strip of plain facts (price, platform, account, world). */
export function FactStrip({ facts }: { facts: Fact[] }) {
  return (
    <dl class="facts">
      {facts.map((f) => (
        <div key={f.label}>
          <dt>{f.label}</dt>
          <dd>{f.value}</dd>
        </div>
      ))}
    </dl>
  );
}

/**
 * A canvas driven by public/scene.js. `preset` is one of its scenes (frontline, expand,
 * sun, blackhole, clan, meteorite); `label` describes what it shows for anyone who cannot
 * see it. Decorative canvases pass no label. `leftText` keeps that share of a wide canvas
 * clear of bodies, for text laid over it; "auto" measures the text in the sibling `.inner`.
 */
export function SceneCanvas({ preset, label, leftText }: { preset: string; label?: string; leftText?: number | "auto" }) {
  return label ? (
    <canvas data-scene={preset} data-left-text={leftText} aria-label={label}></canvas>
  ) : (
    <canvas data-scene={preset} data-left-text={leftText} aria-hidden="true"></canvas>
  );
}

/** A row of live scenes with a caption each. */
export function SceneTiles({ tiles }: { tiles: SceneTile[] }) {
  return (
    <div class="tiles">
      {tiles.map((t) => (
        <div class="tile" key={t.preset}>
          <SceneCanvas preset={t.preset} label={t.label} />
          <div class="t">{t.title}</div>
          <div class="d">{t.description}</div>
        </div>
      ))}
    </div>
  );
}

/** The auto-filling grid of links used by the wiki hub and the landing page. */
export function CardGrid({ cards }: { cards: Card[] }) {
  return (
    <div class="cards">
      {cards.map((c) => (
        <a class="card" href={c.href} key={c.href}>
          <div class="t">{c.title}</div>
          <div class="d">{c.description}</div>
        </a>
      ))}
    </div>
  );
}

/**
 * The rule-off list of links at the foot of an article.
 *
 * Takes hrefs rather than page ids: the wiki links to wiki pages, a genre article links to
 * both its siblings and into the wiki, and a caller that has already resolved its paths
 * through pathFor() can express either.
 */
export function ReadNext({
  label,
  links,
}: {
  label: string;
  links: Array<{ href: string; label: string }>;
}) {
  return (
    <div class="siblings">
      <b>{label}</b>{" "}
      {links.map((l, i) => (
        <>
          {i > 0 ? " · " : ""}
          <a href={l.href} key={l.href}>
            {l.label}
          </a>
        </>
      ))}
    </div>
  );
}

/**
 * Collapsible FAQ rows. Pair with faqPageJsonLd() over the same array.
 *
 * Answers carry <a> tags, so they are injected raw. The questions are ordinary children
 * and are escaped.
 */
export function FaqList({ items }: { items: QuestionAnswer[] }) {
  return (
    <>
      {items.map((qa, i) => (
        <details open={i === 0} key={qa.question}>
          <summary>{qa.question}</summary>
          <p dangerouslySetInnerHTML={{ __html: qa.answer }} />
        </details>
      ))}
    </>
  );
}

/** A still of the map, for pages that describe the game without a live scene on them. */
export function MapShot() {
  const { t } = useSite();
  return (
    <figure class="shot">
      <img src={MAP_SHOT.path} alt={t.genre.mapAlt} width={MAP_SHOT.width} height={MAP_SHOT.height} />
      <figcaption>{t.genre.mapCaption}</figcaption>
    </figure>
  );
}
