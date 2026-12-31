// The Google Analytics (GA4) tag, in one place for both halves of the site: the SSR
// document shell (components/Document.tsx) and the SPA shell (index.html, which gets it
// injected by the plugin in vite.config.ts).
//
// The snippet loads gtag.js only on the production hostnames. Everything else -- the Vite
// dev server, the Express server on localhost, the Playwright suite, a preview deploy on
// another domain -- defines `gtag` as a no-op that pushes to dataLayer and stops there. A
// full e2e run walks the whole site and would otherwise report a few hundred pageviews and
// several sessions into the live property, which is what made the numbers useless.
//
// The host check runs in the browser rather than at build time on purpose: Express serves
// the same production build locally and in CI, so a build-time flag would not tell the two
// apart.
//
// The snippet also reports `play_click`, the first step of the funnel: a click on any link
// into the game, tagged with the link's `data-placement` (hero, closer, nav, footer, ...).
// It is wired before the host gate so the event reaches `dataLayer` everywhere, which is
// what lets the e2e suite assert on it; off production nothing reads `dataLayer`, so it
// still goes nowhere. The later funnel steps are sent by the game client (src/track.ts).

export const GA_MEASUREMENT_ID = "G-7LT5628ZMH";

/** Apex plus any subdomain. Also matches www, which is where the canonical points. */
export const ANALYTICS_HOST_PATTERN = String.raw`/(^|\.)swarm-mmo\.com$/`;

/** Inline script, no <script> wrapper. Injected verbatim into both shells. */
export const ANALYTICS_INLINE = `
(function () {
  window.dataLayer = window.dataLayer || [];
  function gtag() { dataLayer.push(arguments); }
  window.gtag = gtag;
  document.addEventListener('click', function (e) {
    var a = e.target && e.target.closest && e.target.closest('a[href^="/play"]');
    if (!a) return;
    gtag('event', 'play_click', {
      placement: a.getAttribute('data-placement') || 'other',
      page_path: location.pathname,
      locale: document.documentElement.lang || 'en'
    });
  }, true);
  if (!${ANALYTICS_HOST_PATTERN}.test(location.hostname)) return;
  gtag('js', new Date());
  // Stripe's checkout sends the buyer back to /play. Counted as a referrer, it starts a new
  // session and takes the credit from wherever the player really came from.
  var fromCheckout = /^https:\\/\\/checkout\\.stripe\\.com(\\/|$)/.test(document.referrer || '');
  gtag('config', '${GA_MEASUREMENT_ID}', fromCheckout ? { ignore_referrer: 'true' } : {});
  var loader = document.createElement('script');
  loader.async = true;
  loader.src = 'https://www.googletagmanager.com/gtag/js?id=${GA_MEASUREMENT_ID}';
  document.head.appendChild(loader);
})();
`;
