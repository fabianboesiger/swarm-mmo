// The HTML document every server-rendered page is wrapped in. One shell keeps the look
// consistent and the SEO tags correct in a single place.
//
// A page states which page it *is* (a PageId), not which URL it lives at: the canonical
// URL, the hreflang alternates and the language switcher are all derived from that one
// value through routes.ts, so they cannot disagree with each other.
//
// Attribute order in the head is deliberate and matches what the string templates emitted
// before the Preact port: Preact serialises attributes in JSX source order, and some of
// the SEO tests assert on rendered substrings.
import { render } from "preact-render-to-string";
import type { ComponentChildren } from "preact";

import { COMPONENT_STYLE, SITE_FONTS_CSS, SITE_STYLE } from "../styles.js";
import { ANALYTICS_INLINE } from "../analytics.js";
import { DISCORD_URL, OG_IMAGE, OG_IMAGE_ALT } from "../site.js";
import { MESSAGES } from "../i18n/messages.js";
import { LOCALES, LOCALE_NAME, htmlLang, ogLocale, type Locale } from "../i18n/locales.js";
import { alternatesFor, pathFor, urlFor, type PageId } from "../routes.js";
import { LOCALE_COOKIE } from "../i18n/negotiate.js";
import { SiteProvider, usePlayHref, useSite } from "./site-context.js";
import { MAP_BG } from "../../theme";

export interface DocumentProps {
  locale: Locale;
  /** Which page this is. Drives the canonical URL, the alternates and the switcher. */
  id: PageId;
  title: string;
  description: string;
  /** The invite code the visitor arrived with, for the Play links. */
  referral?: string;
  /** When false, emit noindex (used for the 404 page). Defaults to true. */
  index?: boolean;
  /** Extra head content, e.g. JSON-LD blocks. */
  head?: ComponentChildren;
  /** Extra CSS, appended after the shared stylesheet. */
  style?: string;
  /** Full-width content between the site header and <main>, e.g. a hero. */
  aboveMain?: ComponentChildren;
  /** Content before </body>, e.g. a deferred script tag. */
  bodyEnd?: ComponentChildren;
  /** The <main> body. */
  children?: ComponentChildren;
}

function SiteHeader({ id }: { id: PageId }) {
  const { locale, t } = useSite();
  return (
    <header class="site">
      <a class="brand" href={pathFor(locale, { kind: "landing" })}>
        SWARM MMO
      </a>
      <nav>
        <a href={pathFor(locale, { kind: "wiki-hub" })} aria-current={id.kind === "wiki-hub" || id.kind === "wiki-article" ? "page" : undefined}>{t.nav.wiki}</a>
        <a href={pathFor(locale, { kind: "leaderboard" })} aria-current={id.kind === "leaderboard" ? "page" : undefined}>{t.nav.leaderboard}</a>
        {/* Last and filled: the one primary action on every page, as in the game. */}
        <a href={usePlayHref()} data-placement="nav" class="nav-play">{t.nav.play}</a>
      </nav>
      <LanguageSwitcher id={id} />
    </header>
  );
}

/**
 * Navigates on change and records the choice.
 *
 * The cookie is what makes an explicit choice stick: without it the Accept-Language
 * redirect in mount.ts would send a reader with a German browser straight back to German
 * the moment they picked English. It is also how the choice reaches the game, which reads
 * the same cookie.
 *
 * Each option carries the destination URL, so the whole thing works from the markup: the
 * <noscript> list below is the same set of links, and the script only saves a click.
 */
const SWITCH_SCRIPT = `
document.addEventListener('change', function (e) {
  var el = e.target;
  if (!el || el.id !== 'lang-select') return;
  var opt = el.options[el.selectedIndex];
  // A year, so a returning reader is not re-negotiated. Lax: this is a navigation
  // preference, and it never needs to survive a cross-site POST.
  document.cookie = '${LOCALE_COOKIE}=' + encodeURIComponent(el.value) +
    ';path=/;max-age=31536000;samesite=lax';
  window.location.href = opt.getAttribute('data-href');
});`;

function LanguageSwitcher({ id }: { id: PageId }) {
  const { locale, t, referral } = useSite();
  const query = referral ? `?ref=${referral}` : "";
  return (
    <div class="lang">
      <label class="sr-only" for="lang-select">
        {t.nav.language}
      </label>
      {/* Labelled by the element above, not by aria-label: an aria-label would silently
          win over it, leaving the <label> as dead markup. */}
      {/* On a phone the select is drawn as this short code, with the select itself
          stretched invisibly over it so it still opens and is still what is announced. */}
      <span class="lang-code" aria-hidden="true">{locale.toUpperCase()}</span>
      <select id="lang-select">
        {LOCALES.map((l) => (
          <option value={l} data-href={pathFor(l, id) + query} selected={l === locale} lang={htmlLang(l)} key={l}>
            {LOCALE_NAME[l]}
          </option>
        ))}
      </select>
      <noscript>
        {/* The same destinations, for a reader whose browser will not run the script. */}
        {LOCALES.filter((l) => l !== locale).map((l) => (
          <a href={pathFor(l, id) + query} lang={htmlLang(l)} hreflang={htmlLang(l)} key={l}>
            {LOCALE_NAME[l]}
          </a>
        ))}
      </noscript>
    </div>
  );
}

function SiteFooter() {
  const { locale, t } = useSite();
  return (
    <footer class="site">
      <a href={usePlayHref()} data-placement="footer">{t.footer.play}</a> &middot;{" "}
      <a href={pathFor(locale, { kind: "wiki-hub" })}>{t.footer.wiki}</a> &middot;{" "}
      <a href={pathFor(locale, { kind: "leaderboard" })}>{t.footer.leaderboard}</a> &middot;{" "}
      <a href={pathFor(locale, { kind: "patch-notes" })}>{t.footer.patchNotes}</a> &middot;{" "}
      {/* Site-wide, so the genre hub is linked from every page including "/", and it passes
          that on to its articles. One link rather than four keeps the footer readable. */}
      <a href={pathFor(locale, { kind: "genre-hub" })}>{t.genre.hub}</a> &middot;{" "}
      <a href={DISCORD_URL} rel="noopener">
        {t.footer.discord}
      </a>
    </footer>
  );
}

function Document({
  locale,
  id,
  title,
  description,
  referral,
  index = true,
  head,
  style = "",
  aboveMain,
  bodyEnd,
  children,
}: DocumentProps) {
  const url = urlFor(locale, id);
  // max-image-preview:large lets a result carry a full-size picture instead of a thumbnail.
  const robots = index ? "index, follow, max-image-preview:large" : "noindex, follow";
  return (
    <SiteProvider value={{ locale, t: MESSAGES[locale], referral }}>
      <html lang={htmlLang(locale)}>
        <head>
          <meta charset="utf-8" />
          <meta name="viewport" content="width=device-width, initial-scale=1" />
          <title>{title}</title>
          <meta name="description" content={description} />
          <meta name="robots" content={robots} />
          <meta name="theme-color" content={MAP_BG} />
          <link rel="canonical" href={url} />
          {/* One per published locale plus x-default. Emitted even with a single locale,
              so the day a second one lands the tags are already correct. */}
          {alternatesFor(id).map((alt) => (
            <link rel="alternate" hreflang={alt.hreflang} href={alt.href} key={alt.hreflang} />
          ))}
          <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
          <meta property="og:type" content="website" />
          <meta property="og:title" content={title} />
          <meta property="og:description" content={description} />
          <meta property="og:url" content={url} />
          <meta property="og:image" content={OG_IMAGE} />
          <meta property="og:image:secure_url" content={OG_IMAGE} />
          <meta property="og:image:type" content="image/jpeg" />
          <meta property="og:image:width" content="1200" />
          <meta property="og:image:height" content="630" />
          <meta property="og:image:alt" content={OG_IMAGE_ALT} />
          <meta property="og:site_name" content="Swarm MMO" />
          <meta property="og:locale" content={ogLocale(locale)} />
          <meta name="twitter:card" content="summary_large_image" />
          <meta name="twitter:title" content={title} />
          <meta name="twitter:description" content={description} />
          <meta name="twitter:image" content={OG_IMAGE} />
          <meta name="twitter:image:alt" content={OG_IMAGE_ALT} />
          {/* Not a text child: Preact escapes quotes in children, which would turn
              `content:" \2212"` into `content:&quot; \2212&quot;` and silently drop it. */}
          {/* The game's faces, published by the client build (siteFonts in vite.config.ts).
              A missing file only falls back to the system face in FONT_FAMILY. */}
          <link rel="stylesheet" href={SITE_FONTS_CSS} />
          <style dangerouslySetInnerHTML={{ __html: SITE_STYLE + COMPONENT_STYLE + style }} />
          {head}
          {/* Loads gtag.js itself, and only on the production hostnames. See analytics.ts. */}
          <script dangerouslySetInnerHTML={{ __html: ANALYTICS_INLINE }} />
          <script dangerouslySetInnerHTML={{ __html: SWITCH_SCRIPT }} />
        </head>
        <body>
          <SiteHeader id={id} />
          {aboveMain}
          <main>{children}</main>
          <SiteFooter />
          {bodyEnd}
        </body>
      </html>
    </SiteProvider>
  );
}

/** Render a full HTML document. The doctype is prepended; Preact renders from <html> down. */
export function renderDocument(props: DocumentProps): string {
  return `<!doctype html>${render(<Document {...props} />)}`;
}
