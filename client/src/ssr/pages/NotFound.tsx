// Branded 404 page. Served with an HTTP 404 status so crawlers treat unknown paths
// correctly instead of the previous soft-404 (index.html returned with 200 for every path).
import { renderDocument } from "../components/Document.js";
import { PlayLink } from "../components/blocks.js";
import { Raw } from "../components/Raw.js";
import { CONTENT } from "../content/index.js";
import { DEFAULT_LOCALE, type Locale } from "../i18n/locales.js";

export function render404(locale: Locale = DEFAULT_LOCALE): string {
  const c = CONTENT[locale].notFound;
  return renderDocument({
    locale,
    id: { kind: "not-found" },
    title: c.title,
    description: c.description,
    index: false,
    children: (
      <>
        <h1>{c.heading}</h1>
        <p class="lead">{c.lead}</p>
        <p>
          <PlayLink label={c.back} variant="cta" placement="not-found" />
        </p>
        <Raw as="p" class="muted" html={c.outroHtml} />
      </>
    ),
  });
}
