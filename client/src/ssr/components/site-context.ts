// The locale a page is being rendered in, and its chrome strings.
//
// Provided once by <Document> and read by the leaf components (the play button, the nav,
// the wiki cross-links) so a page does not have to drill `locale` into every one of them.
//
// There is no default value on purpose: useSite() throws rather than quietly falling back
// to English, so a component rendered outside the provider fails loudly during a test run
// instead of shipping an untranslated string to a reader.
import { createContext } from "preact";
import { useContext } from "preact/hooks";

import type { Messages } from "../i18n/messages.js";
import type { Locale } from "../i18n/locales.js";
import { playHref } from "../routes.js";

export interface SiteContext {
  locale: Locale;
  t: Messages;
  /** The invite code this visitor arrived with, if any. See `usePlayHref`. */
  referral?: string;
}

const Ctx = createContext<SiteContext | null>(null);

export const SiteProvider = Ctx.Provider;

export function useSite(): SiteContext {
  const value = useContext(Ctx);
  if (!value) {
    throw new Error(
      "useSite() outside <Document>: the component tree has no locale, so any string it " +
        "renders would silently be the wrong language.",
    );
  }
  return value;
}

/**
 * The link into the game for the page being rendered: the reader's language, and the invite
 * code they arrived with. Every Play link goes through here, so an invite pays out whichever
 * of them is clicked.
 */
export function usePlayHref(): string {
  const { locale, referral } = useSite();
  return playHref(locale, referral ? { ref: referral } : {});
}
