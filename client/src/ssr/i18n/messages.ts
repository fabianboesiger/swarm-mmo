// The chrome-string catalogues, keyed by locale.
import { messages as de } from "../content/de/messages.js";
import { messages as es } from "../content/es/messages.js";
import { messages as fr } from "../content/fr/messages.js";
import { messages as tr } from "../content/tr/messages.js";
import { messages as zh } from "../content/zh/messages.js";
import { messages as ru } from "../content/ru/messages.js";
import { messages as en } from "../content/en/messages.js";
import type { Locale } from "./locales.js";

/**
 * The shape every locale's catalogue must have, taken from the English one.
 *
 * Deliberately not `as const` on the English object: TypeScript widens object-literal
 * properties to `string`, which makes this a *shape*. With `as const` every property would
 * be a literal type and a German catalogue would be required to contain the English words.
 * `as const` looks like an obvious improvement here; it is not.
 */
export type Messages = typeof en;

/**
 * Adding a locale to LOCALES makes this Record stop compiling until the locale has a
 * catalogue, and typing that catalogue as `Messages` reports every key it is missing and
 * every key it invented.
 */
export const MESSAGES: Record<Locale, Messages> = { en, de, es, fr, tr, zh, ru };
