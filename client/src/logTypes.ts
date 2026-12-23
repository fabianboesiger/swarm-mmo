// The log types the subscription list offers, grouped the way it shows them.
//
// Data, not a component: the catalogue coverage test enumerates these to prove every one
// has a title, and importing a .tsx panel to get at a list of constants would drag React
// into a test that has no use for it.
import {
  LOG_TYPE_ATTACKED,
  LOG_TYPE_CONQUERED,
  LOG_TYPE_LOST,
  LOG_TYPE_SUPPORTED,
  LOG_TYPE_INCOMING,
  LOG_TYPE_SUN_ATTACKED,
  LOG_TYPE_SUN_CONQUERED,
  LOG_TYPE_SUN_LOST,
  LOG_TYPE_SUN_SUPPORTED,
  LOG_TYPE_SUN_INCOMING,
  LOG_TYPE_BH_ATTACKED,
  LOG_TYPE_BH_CONQUERED,
  LOG_TYPE_BH_LOST,
  LOG_TYPE_BH_SUPPORTED,
  LOG_TYPE_BH_INCOMING,
  LOG_TYPE_BASE_LOST,
  LOG_TYPE_BASE_RAISED,
  LOG_TYPE_BASE_EXPIRED,
  LOG_TYPE_BASE_MODULE,
  LOG_TYPE_METEORITE,
  LOG_TYPE_REFERRAL,
  LOG_TYPE_COMMAND,
  LOG_TYPE_CLAN_INVITE,
  LOG_TYPE_CLAN_JOINED,
  LOG_TYPE_CLAN_KICKED,
  LOG_TYPE_CLAN_MARKER,
  LOG_TYPE_CLAN_NAP,
  LOG_TYPE_GAVE,
  LOG_TYPE_RECEIVED,
  LOG_TYPE_TECH_REFUND,
  LOG_TYPE_WATCH,
} from "./constants";
import type { Key } from "./i18n/types";

const GROUP_KEY_PREFIX = "logs.group.";

export interface LogGroup {
  /**
   * The group heading, as a catalogue entry.
   *
   * Typed as the `logs.group.*` slice of the catalogue rather than a bare string, so a
   * group whose heading nobody wrote fails to compile instead of rendering a key. It is
   * also the group's identity: `groupId` reads the name back off it, which is one fewer
   * field to keep in step than an `id` next to a key that repeats it.
   */
  titleKey: Key & `${typeof GROUP_KEY_PREFIX}${string}`;
  types: string[];
}

/** The group's name, for test ids and anything else that needs to say which group. */
export function groupId(group: LogGroup): string {
  return group.titleKey.slice(GROUP_KEY_PREFIX.length);
}

/**
 * The subscription list, in the order the panel shows it.
 *
 * Twenty-one switches in one column was a list nobody could find "Sun Lost" in. The first
 * three groups are the same five events over the three body types, which is why the flat
 * list read as repetition: the structure was already there.
 */
export const LOG_GROUPS: LogGroup[] = [
  {
    titleKey: "logs.group.planets",
    types: [
      LOG_TYPE_ATTACKED,
      LOG_TYPE_CONQUERED,
      LOG_TYPE_LOST,
      LOG_TYPE_SUPPORTED,
      LOG_TYPE_INCOMING,
    ],
  },
  {
    titleKey: "logs.group.suns",
    types: [
      LOG_TYPE_SUN_ATTACKED,
      LOG_TYPE_SUN_CONQUERED,
      LOG_TYPE_SUN_LOST,
      LOG_TYPE_SUN_SUPPORTED,
      LOG_TYPE_SUN_INCOMING,
    ],
  },
  {
    // A base is its own body, not a planet, so its events get their own group rather than
    // being folded into the planet one: a player who wants base alerts and nothing else
    // should be able to say so.
    titleKey: "logs.group.bases",
    types: [LOG_TYPE_BASE_RAISED, LOG_TYPE_BASE_LOST, LOG_TYPE_BASE_EXPIRED, LOG_TYPE_BASE_MODULE],
  },
  {
    titleKey: "logs.group.blackHoles",
    types: [
      LOG_TYPE_BH_ATTACKED,
      LOG_TYPE_BH_CONQUERED,
      LOG_TYPE_BH_LOST,
      LOG_TYPE_BH_SUPPORTED,
      LOG_TYPE_BH_INCOMING,
    ],
  },
  {
    // Giving a body away belongs here rather than under the body's own type: only a
    // clanmate can be on the other end of one, so a player who turns clan events off has
    // no use for these either.
    titleKey: "logs.group.clan",
    types: [
      LOG_TYPE_CLAN_INVITE,
      LOG_TYPE_CLAN_JOINED,
      LOG_TYPE_CLAN_KICKED,
      LOG_TYPE_CLAN_MARKER,
      LOG_TYPE_CLAN_NAP,
      LOG_TYPE_GAVE,
      LOG_TYPE_RECEIVED,
    ],
  },
  {
    // No shared theme, and naming one would be a stretch: a meteorite paying out, an
    // invite paying out, a Command Center run, and a tech refund.
    titleKey: "logs.group.other",
    types: [LOG_TYPE_METEORITE, LOG_TYPE_REFERRAL, LOG_TYPE_COMMAND, LOG_TYPE_WATCH, LOG_TYPE_TECH_REFUND],
  },
];

/**
 * Derived, not written twice: a log type cannot be in the panel without a group, and a
 * group cannot hold one the panel does not offer.
 */
export const ALL_LOG_TYPES: string[] = LOG_GROUPS.flatMap((g) => g.types);
