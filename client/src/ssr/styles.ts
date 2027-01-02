// The stylesheet for every server-rendered page, kept as one module so the three blocks
// that used to live next to the code they styled (layout.ts, components.ts, landing.ts)
// are in one place.
//
// Inlined into a single <style> in the document head rather than served as a file: the
// whole thing is a few kilobytes, and these are crawlable marketing pages where the first
// visit is the one that matters, so a render-blocking round trip costs more than the bytes.
// A file under public/ would also not be content-hashed, inheriting the same manual ?v=
// cache-busting chore that OG_IMAGE already carries.
//
// These are emitted with dangerouslySetInnerHTML, never as JSX text children: as a child,
// Preact escapes quotes, and `content:" \2212"` in the FAQ marker would silently turn into
// `content:&quot; \2212&quot;` and stop applying.

import {
  ACCENT, ACCENT_HOVER, ACCENT_INK, FONT_DISPLAY, FONT_FAMILY, FS, MAP_BG, PANEL_BG, PANEL_BORDER,
  PANEL_INPUT_BORDER, RADIUS, RAISED_BG, TEXT_COLOR, TEXT_DIM, TEXT_FAINT, TEXT_GHOST, TEXT_MUTED, TEXT_STRONG,
  TOUCH_TARGET, withAlpha,
} from "../theme";

/** Where the client build publishes the @font-face rules for Inter and Space Grotesk. */
export const SITE_FONTS_CSS = "/fonts/site-fonts.css";

// The same look as the game: the theme's colours, the Inter and Space Grotesk faces (served
// from /fonts by the client build, see `siteFonts` in vite.config.ts), the same radii, and
// the same rules on decoration: no glow, no accent bar on one side, no small uppercase
// labels. Headings are in the display face and white; the accent is kept for links and the
// one primary action on a page.

/** Document chrome: typography, header, footer, tables, cards. */
export const SITE_STYLE = `
  *{margin:0;padding:0;box-sizing:border-box}
  html{color-scheme:dark}
  body{background:${MAP_BG};color:${TEXT_COLOR};font-family:${FONT_FAMILY};font-size:16px;line-height:1.65;-webkit-font-smoothing:antialiased}
  a{color:${ACCENT};text-decoration:none}
  a:hover{text-decoration:underline}
  :focus-visible{outline:2px solid ${ACCENT};outline-offset:2px;border-radius:4px}
  header.site{position:sticky;top:0;z-index:10;display:flex;gap:16px;align-items:center;padding:10px 20px;min-height:60px;background:${withAlpha(PANEL_BG, 0.94)};backdrop-filter:blur(6px);border-bottom:1px solid ${PANEL_BORDER};font-size:${FS.md}px}
  header.site .brand{font-family:${FONT_DISPLAY};font-weight:700;font-size:${FS.lg}px;letter-spacing:.04em;color:${TEXT_STRONG}}
  header.site nav{display:flex;gap:4px;margin-left:auto;align-items:center}
  header.site nav a{color:${TEXT_MUTED};padding:8px 12px;border-radius:${RADIUS.sm}px;min-height:${TOUCH_TARGET - 4}px;display:inline-flex;align-items:center}
  header.site nav a:hover{color:${TEXT_STRONG};background:${RAISED_BG};text-decoration:none}
  header.site nav a[aria-current="page"]{color:${TEXT_STRONG};background:${RAISED_BG}}
  header.site nav a.nav-play{color:${ACCENT_INK};background:${ACCENT};font-weight:600;margin-left:4px}
  header.site nav a.nav-play:hover{background:${ACCENT_HOVER};color:${ACCENT_INK}}
  header.site .lang{margin-left:12px;padding-left:12px;border-left:1px solid ${PANEL_BORDER};display:flex;align-items:center;gap:10px}
  header.site .lang select{background:${MAP_BG};color:${TEXT_COLOR};border:1px solid ${PANEL_INPUT_BORDER};border-radius:${RADIUS.sm}px;padding:8px 10px;font:inherit;font-size:${FS.sm}px;cursor:pointer}
  header.site .lang select:hover,header.site .lang select:focus-visible{border-color:${ACCENT}}
  /* The picker sits on a dark surface, so its own popup has to be told the same, or the
     options render as black text on black in a dark-scheme browser. */
  header.site .lang .lang-code{display:none}
  header.site .lang option{background:${MAP_BG};color:${TEXT_COLOR}}
  header.site .lang noscript{display:flex;gap:10px}
  /* Visible to a screen reader, not on screen: the select has a visible label only in the
     sense that its current value names the language. */
  .sr-only{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}
  main{max-width:760px;margin:0 auto;padding:40px 20px 72px}
  h1,h2,h3{font-family:${FONT_DISPLAY};color:${TEXT_STRONG};text-wrap:balance}
  h1{font-size:${FS.xxl + 6}px;font-weight:600;line-height:1.2;margin-bottom:10px}
  h2{font-size:${FS.xl}px;font-weight:600;line-height:1.3;margin:40px 0 12px}
  h3{font-size:${FS.lg}px;font-weight:600;margin:24px 0 8px}
  h1+p.lead{color:${TEXT_MUTED};font-size:${FS.lg}px;margin-bottom:12px}
  p{margin:0 0 14px}
  ul,ol{margin:0 0 14px 22px}
  li{margin:6px 0}
  b,strong{color:${TEXT_STRONG};font-weight:600}
  code,kbd{font-family:inherit;font-size:${FS.sm}px;padding:1px 6px;border:1px solid ${PANEL_INPUT_BORDER};border-radius:6px;background:${RAISED_BG};color:${TEXT_STRONG}}
  table{width:100%;border-collapse:separate;border-spacing:0;margin:12px 0 24px;font-size:${FS.md}px;background:${PANEL_BG};border:1px solid ${PANEL_BORDER};border-radius:${RADIUS.md}px;overflow:hidden}
  th,td{text-align:left;padding:10px 12px;border-bottom:1px solid ${PANEL_BORDER}}
  tr:last-child td{border-bottom:0}
  th{color:${TEXT_MUTED};font-weight:600;font-size:${FS.sm}px;background:${RAISED_BG}}
  td.num,th.num{text-align:right;font-variant-numeric:tabular-nums}
  td.rank{color:${TEXT_GHOST};text-align:right;width:44px}
  .cta{display:inline-flex;align-items:center;min-height:${TOUCH_TARGET}px;margin:8px 0 4px;padding:0 24px;border:1px solid ${PANEL_INPUT_BORDER};border-radius:${RADIUS.sm}px;color:${TEXT_STRONG};font-weight:600}
  .cta:hover{background:${RAISED_BG};text-decoration:none}
  .cards{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:12px;margin:16px 0 24px}
  .card{display:block;padding:16px;background:${PANEL_BG};border:1px solid ${PANEL_BORDER};border-radius:${RADIUS.md}px}
  .card:hover{border-color:${PANEL_INPUT_BORDER};background:${RAISED_BG};text-decoration:none}
  .card .t{font-family:${FONT_DISPLAY};color:${TEXT_STRONG};font-weight:600;margin-bottom:4px}
  .card .d{color:${TEXT_MUTED};font-size:${FS.sm}px;line-height:1.5}
  .muted{color:${TEXT_FAINT};font-size:${FS.sm}px}
  .siblings{margin-top:40px;padding-top:16px;border-top:1px solid ${PANEL_BORDER};font-size:${FS.md}px}
  footer.site{max-width:760px;margin:0 auto;padding:24px 20px 48px;border-top:1px solid ${PANEL_BORDER};color:${TEXT_GHOST};font-size:${FS.sm}px}
  footer.site a{color:${TEXT_MUTED}}
  @media(max-width:600px){header.site{gap:8px;padding:8px 12px;flex-wrap:wrap}header.site nav{gap:0}header.site .brand{font-size:${FS.md}px}header.site nav a{padding:8px 4px}header.site nav a.nav-play{padding:8px 8px}header.site{gap:4px;padding:8px 10px}header.site .lang{margin-left:0;padding-left:0;border-left:0;position:relative}header.site .lang .lang-code{display:inline-flex;align-items:center;justify-content:center;min-width:${TOUCH_TARGET}px;min-height:${TOUCH_TARGET - 4}px;padding:0 8px;border:1px solid ${PANEL_INPUT_BORDER};border-radius:${RADIUS.sm}px;color:${TEXT_COLOR};font-size:${FS.sm}px;font-weight:600}header.site .lang select{position:absolute;inset:0;width:100%;height:100%;opacity:0}header.site .lang:focus-within .lang-code,header.site .lang:hover .lang-code{border-color:${ACCENT}}main{padding:28px 16px 56px}h1{font-size:${FS.xxl}px}}
`;

/** The shared blocks: play buttons, fact strip, scene tiles, FAQ rows. */
export const COMPONENT_STYLE = `
  /* Play buttons. .cta is the secondary one; .play is the filled primary the landing page
     leads with, the same as the game's primary button at a larger size. */
  .play{display:inline-flex;align-items:center;gap:12px;margin:8px 0 4px;padding:16px 40px;border:1px solid ${ACCENT};border-radius:${RADIUS.md}px;background:${ACCENT};color:${ACCENT_INK};font-family:${FONT_DISPLAY};font-size:clamp(1.25rem,3.2vw,1.6rem);font-weight:700;letter-spacing:.08em}
  .play:hover,.play:focus-visible{background:${ACCENT_HOVER};text-decoration:none}
  .play .tri{width:0;height:0;border-left:14px solid ${ACCENT_INK};border-top:9px solid transparent;border-bottom:9px solid transparent}
  /* Facts row under a hero, as one card split into cells. */
  .facts{display:grid;grid-template-columns:repeat(4,1fr);max-width:720px;width:calc(100% - 40px);margin:24px auto 0;background:${PANEL_BG};border:1px solid ${PANEL_BORDER};border-radius:${RADIUS.md}px;overflow:hidden}
  .facts>div{padding:14px 18px}
  .facts>div+div{border-left:1px solid ${PANEL_BORDER}}
  .facts dt{color:${TEXT_MUTED};font-size:${FS.sm}px}
  .facts dd{font-family:${FONT_DISPLAY};color:${TEXT_STRONG};font-weight:600;margin-top:2px;font-size:${FS.lg}px}
  /* Live scene tiles, framed like .card. */
  .tiles{display:grid;grid-template-columns:repeat(3,1fr);gap:12px;margin:16px 0 24px}
  .tile{background:${PANEL_BG};border:1px solid ${PANEL_BORDER};border-radius:${RADIUS.md}px;overflow:hidden}
  .tile canvas{display:block;width:100%;height:150px;border-bottom:1px solid ${PANEL_BORDER}}
  .tile .t{font-family:${FONT_DISPLAY};color:${TEXT_STRONG};font-weight:600;padding:12px 14px 0}
  .tile .d{color:${TEXT_MUTED};font-size:${FS.sm}px;padding:2px 14px 14px}
  /* A still of the map with its caption, framed like .card. */
  .shot{margin:16px 0 24px;background:${PANEL_BG};border:1px solid ${PANEL_BORDER};border-radius:${RADIUS.md}px;overflow:hidden}
  .shot img{display:block;width:100%;height:auto}
  .shot figcaption{color:${TEXT_MUTED};font-size:${FS.sm}px;padding:10px 14px;border-top:1px solid ${PANEL_BORDER}}
  /* FAQ rows. */
  details{background:${PANEL_BG};border:1px solid ${PANEL_BORDER};border-radius:${RADIUS.md}px;padding:14px 16px;margin:0 0 8px}
  summary{cursor:pointer;color:${TEXT_STRONG};font-weight:600;list-style:none;display:flex;justify-content:space-between;gap:12px}
  summary::-webkit-details-marker{display:none}
  summary::after{content:" +";color:${ACCENT};font-weight:700}
  details[open] summary::after{content:" \\2212"}
  details p{margin:10px 0 0;color:${TEXT_MUTED}}
  @media(max-width:640px){
    .facts{grid-template-columns:1fr 1fr;width:calc(100% - 32px)}
    .facts>div+div{border-left:0}
    .facts>div:nth-child(even){border-left:1px solid ${PANEL_BORDER}}
    .facts>div:nth-child(n+3){border-top:1px solid ${PANEL_BORDER}}
    .tiles{grid-template-columns:1fr}
    .tile canvas{height:190px}
  }
`;

/** Hero band above the prose column: the live battle, a wordmark, the play button. */
export const LANDING_STYLE = `
  .hero{position:relative;overflow:hidden;border-bottom:1px solid ${PANEL_BORDER};background:${MAP_BG}}
  /* The scene spans the whole band and runs behind the text, which gets a halo in the map
     colour so a route passing under it does not cut through the letters. The text shares the
     left edge of the column below (main, .facts). */
  .hero canvas{position:absolute;inset:0;width:100%;height:100%;display:block}
  .hero .inner{position:relative;z-index:2;max-width:760px;margin:0 auto;padding:clamp(56px,11vh,104px) 20px clamp(40px,8vh,72px);text-align:left}
  .hero .inner>*{max-width:440px}
  .hero h1,.hero .sub,.hero .play-note{text-shadow:0 0 4px ${MAP_BG},0 0 12px ${MAP_BG},0 0 24px ${MAP_BG}}
  .hero h1{font-family:${FONT_DISPLAY};font-size:clamp(2.6rem,7vw,4.6rem);font-weight:700;letter-spacing:.1em;color:${TEXT_STRONG};margin-bottom:10px}
  .hero .sub{margin-top:.34em;font-size:clamp(1rem,2.4vw,1.2rem);font-weight:500;color:${TEXT_COLOR}}
  .hero .sub b{color:${TEXT_STRONG};font-weight:600}
  /* On a narrow screen the scene is a band above the text instead. */
  @media(max-width:699px){
    .hero canvas{position:relative;height:260px}
    .hero .inner{padding:20px 16px 32px}
    .hero .inner>*{max-width:none}
  }
  .play-note{color:${TEXT_DIM};font-size:${FS.sm}px}
  .play-note a{color:${TEXT_MUTED}}
  .closer{text-align:center;margin-top:48px;padding:32px 20px;background:${PANEL_BG};border:1px solid ${PANEL_BORDER};border-radius:${RADIUS.lg}px}
  .closer h2{margin-top:0}
`;

