//! Row-level security: which rows of a `public` table each connected identity may read.
//!
//! Needs `features = ["unstable"]` on the `spacetimedb` dependency in `Cargo.toml` — that is
//! what gates the `client_visibility_filter` attribute below. Do not remove it.
//!
//! ## Why these tables have rules and the world tables do not
//!
//! A table has to be `public` for a client to subscribe to it at all; SpacetimeDB refuses a
//! subscription against a `private` table outright. Before this module, "owner-scoped" meant
//! only that the honest client's own subscription happened to say `WHERE identity = <self>` —
//! nothing stopped a different client from sending `SELECT * FROM player_private` and reading
//! every account's energy, credits and CPU. This module is what actually enforces the scoping
//! the doc comments on those tables always described.
//!
//! The world tables (`planet`, `sun2`, `swarm`, `base`, `player`, `player_score`,
//! `player_tech`, `galaxy`, `black_hole`, `clan2`, `clan_member2`) get no rule here on
//! purpose: the game reads them for every player, not just the caller — the map, the
//! leaderboard, a combat preview against a rival. There is no per-caller predicate that would
//! not break the game, so nothing bounds what one client can pull from them except the
//! egress budget at the proxy (`client/src/socketIdentity.ts`).
//!
//! ## The alias problem, and why most tables here carry two rules
//!
//! A player may link a second device to their account (email verification); the linked
//! device keeps its own distinct identity, but every row it owns lives under the account's
//! PRIMARY identity (see `primary_identity` / `acting_identity` in `lib.rs`). The client
//! resolves this in two phases before it ever asks for owner-scoped data — see
//! `client/src/db.ts`'s phase 1 (`SELECT * FROM identity_link WHERE identity = <raw>`) — so a
//! bare `WHERE identity = :sender` rule would return nothing for a linked device and the
//! player's whole game would silently empty out. Every such table therefore carries a second
//! rule that reaches the same row through `identity_link`.
//!
//! Rules on one table are unioned (OR), never intersected: a rule can only widen what a
//! caller sees, never narrow it. That is why each of these is two (or more) small rules
//! rather than one clever one — there is no way to write "the direct owner OR the linked
//! owner" as a single predicate without the union SpacetimeDB already gives every table for
//! free.
//!
//! ## Verified against a live SpacetimeDB 2.8.3 instance before this file was written
//!
//! Not inferred from documentation, which is stale here (the bindings crate still carries
//! `// TODO: RLS filters are currently unimplemented, and are not enforced.`):
//! - A rule is genuinely enforced: an identity with no rule-matching row sees zero rows, and
//!   an identity with one sees exactly that one, not another account's.
//! - The database owner (the publisher / service identity) bypasses every rule here, for a
//!   raw `/sql` query AND for a live WebSocket subscription. This is load-bearing: Express's
//!   push-notification fan-out subscribes to `game_log2 JOIN push_subscription`, and the SSR
//!   leaderboard and the verification-email sweep read `player_private` and `game_log2`
//!   whole over `/sql`, all with the service token.
//! - A three-table self-join (a clanmate rule: `t JOIN clan_member2 AS mate ... JOIN
//!   clan_member2 AS me ...`) publishes and filters correctly OVER `/SQL`. It does NOT work
//!   as a live subscription: a client subscribing to the plain, ruleless-otherwise table
//!   fails at connect with `Invalid number of tables in subscription: 3`. `/sql` and
//!   subscriptions enforce RLS through different paths with different limits; a rule that
//!   passes one is not proven for the other. See the long comment where the automation
//!   tables' clanmate rule would otherwise sit, below, for what this cost.
//! - A linked device, queried with no special credentials, sees its primary's row through
//!   a TWO-table alias rule (the row's own table, joined once into `identity_link`) and
//!   nothing else.
//! - Publishing a fresh set of rules, and later republishing with an unrelated reducer added
//!   while the rules and real data are live, both succeed without `--delete-data`.
//! - A table that is both an RLS join TARGET (`identity_link`, joined into by every `_LINKED`
//!   rule below) and separately RLS-protected in its own right breaks every subscription
//!   against the tables that join into it — a real client subscription over a plain,
//!   non-joined, single-table query, not merely the rule's own SQL, which still succeeds
//!   over `/sql`. See the long comment where `identity_link`'s own rule would otherwise sit,
//!   below, for exactly what was tried and what it cost.

use spacetimedb::{client_visibility_filter, Filter};

// ── Direct-owner tables: self, and the same row through a linked device ──────────────────

#[client_visibility_filter]
const PLAYER_PRIVATE_OWN: Filter = Filter::Sql(
    "SELECT * FROM player_private WHERE identity = :sender"
);
#[client_visibility_filter]
const PLAYER_PRIVATE_LINKED: Filter = Filter::Sql(
    "SELECT player_private.* FROM player_private \
     JOIN identity_link ON player_private.identity = identity_link.primary_identity \
     WHERE identity_link.identity = :sender"
);

#[client_visibility_filter]
const PLAYER_ACTION_METER_OWN: Filter = Filter::Sql(
    "SELECT * FROM player_action_meter WHERE identity = :sender"
);
#[client_visibility_filter]
const PLAYER_ACTION_METER_LINKED: Filter = Filter::Sql(
    "SELECT player_action_meter.* FROM player_action_meter \
     JOIN identity_link ON player_action_meter.identity = identity_link.primary_identity \
     WHERE identity_link.identity = :sender"
);

#[client_visibility_filter]
const PLAYER_RATE_METER_OWN: Filter = Filter::Sql(
    "SELECT * FROM player_rate_meter WHERE identity = :sender"
);
#[client_visibility_filter]
const PLAYER_RATE_METER_LINKED: Filter = Filter::Sql(
    "SELECT player_rate_meter.* FROM player_rate_meter \
     JOIN identity_link ON player_rate_meter.identity = identity_link.primary_identity \
     WHERE identity_link.identity = :sender"
);

#[client_visibility_filter]
const GAME_LOG_OWN: Filter = Filter::Sql(
    "SELECT * FROM game_log2 WHERE player_id = :sender"
);
#[client_visibility_filter]
const GAME_LOG_LINKED: Filter = Filter::Sql(
    "SELECT game_log2.* FROM game_log2 \
     JOIN identity_link ON game_log2.player_id = identity_link.primary_identity \
     WHERE identity_link.identity = :sender"
);

#[client_visibility_filter]
const LOG_PREFERENCE_OWN: Filter = Filter::Sql(
    "SELECT * FROM log_preference WHERE identity = :sender"
);
#[client_visibility_filter]
const LOG_PREFERENCE_LINKED: Filter = Filter::Sql(
    "SELECT log_preference.* FROM log_preference \
     JOIN identity_link ON log_preference.identity = identity_link.primary_identity \
     WHERE identity_link.identity = :sender"
);

#[client_visibility_filter]
const PLAYER_UNLOCK_OWN: Filter = Filter::Sql(
    "SELECT * FROM player_unlock WHERE player_id = :sender"
);
#[client_visibility_filter]
const PLAYER_UNLOCK_LINKED: Filter = Filter::Sql(
    "SELECT player_unlock.* FROM player_unlock \
     JOIN identity_link ON player_unlock.player_id = identity_link.primary_identity \
     WHERE identity_link.identity = :sender"
);

#[client_visibility_filter]
const PLAYER_QUEST_OWN: Filter = Filter::Sql(
    "SELECT * FROM player_quest2 WHERE player_id = :sender"
);
#[client_visibility_filter]
const PLAYER_QUEST_LINKED: Filter = Filter::Sql(
    "SELECT player_quest2.* FROM player_quest2 \
     JOIN identity_link ON player_quest2.player_id = identity_link.primary_identity \
     WHERE identity_link.identity = :sender"
);

// Reports: the reporter sees their own. Moderators read their copies in
// `mod_report_inbox`; see that table for why there is no "moderators see all" rule here.
#[client_visibility_filter]
const MOD_REPORT_OWN: Filter = Filter::Sql(
    "SELECT * FROM mod_report WHERE reporter = :sender"
);
#[client_visibility_filter]
const MOD_REPORT_LINKED: Filter = Filter::Sql(
    "SELECT mod_report.* FROM mod_report \
     JOIN identity_link ON mod_report.reporter = identity_link.primary_identity \
     WHERE identity_link.identity = :sender"
);
#[client_visibility_filter]
const MOD_REPORT_INBOX_OWN: Filter = Filter::Sql(
    "SELECT * FROM mod_report_inbox WHERE moderator = :sender"
);
#[client_visibility_filter]
const MOD_REPORT_INBOX_LINKED: Filter = Filter::Sql(
    "SELECT mod_report_inbox.* FROM mod_report_inbox \
     JOIN identity_link ON mod_report_inbox.moderator = identity_link.primary_identity \
     WHERE identity_link.identity = :sender"
);

#[client_visibility_filter]
const MOD_WARNING_OWN: Filter = Filter::Sql(
    "SELECT * FROM mod_warning WHERE target = :sender"
);
#[client_visibility_filter]
const MOD_WARNING_LINKED: Filter = Filter::Sql(
    "SELECT mod_warning.* FROM mod_warning \
     JOIN identity_link ON mod_warning.target = identity_link.primary_identity \
     WHERE identity_link.identity = :sender"
);

#[client_visibility_filter]
const FEATURE_SUBSCRIPTION_OWN: Filter = Filter::Sql(
    "SELECT * FROM feature_subscription WHERE player_id = :sender"
);
#[client_visibility_filter]
const FEATURE_SUBSCRIPTION_LINKED: Filter = Filter::Sql(
    "SELECT feature_subscription.* FROM feature_subscription \
     JOIN identity_link ON feature_subscription.player_id = identity_link.primary_identity \
     WHERE identity_link.identity = :sender"
);

#[client_visibility_filter]
const PLAYER_BOOST_OWN: Filter = Filter::Sql(
    "SELECT * FROM player_boost WHERE player_id = :sender"
);
#[client_visibility_filter]
const PLAYER_BOOST_LINKED: Filter = Filter::Sql(
    "SELECT player_boost.* FROM player_boost \
     JOIN identity_link ON player_boost.player_id = identity_link.primary_identity \
     WHERE identity_link.identity = :sender"
);

#[client_visibility_filter]
const COMMAND_PRESET_OWN: Filter = Filter::Sql(
    "SELECT * FROM command_preset WHERE owner_id = :sender"
);
#[client_visibility_filter]
const COMMAND_PRESET_LINKED: Filter = Filter::Sql(
    "SELECT command_preset.* FROM command_preset \
     JOIN identity_link ON command_preset.owner_id = identity_link.primary_identity \
     WHERE identity_link.identity = :sender"
);

#[client_visibility_filter]
const RESEARCH_QUEUE_OWN: Filter = Filter::Sql(
    "SELECT * FROM research_queue WHERE player_id = :sender"
);
#[client_visibility_filter]
const RESEARCH_QUEUE_LINKED: Filter = Filter::Sql(
    "SELECT research_queue.* FROM research_queue \
     JOIN identity_link ON research_queue.player_id = identity_link.primary_identity \
     WHERE identity_link.identity = :sender"
);

#[client_visibility_filter]
const BODY_STAR_OWN: Filter = Filter::Sql(
    "SELECT * FROM body_star WHERE owner_id = :sender"
);
#[client_visibility_filter]
const BODY_STAR_LINKED: Filter = Filter::Sql(
    "SELECT body_star.* FROM body_star \
     JOIN identity_link ON body_star.owner_id = identity_link.primary_identity \
     WHERE identity_link.identity = :sender"
);

#[client_visibility_filter]
const UPGRADE_AUTOMATION_OWN: Filter = Filter::Sql(
    "SELECT * FROM upgrade_automation WHERE owner_id = :sender"
);
#[client_visibility_filter]
const UPGRADE_AUTOMATION_LINKED: Filter = Filter::Sql(
    "SELECT upgrade_automation.* FROM upgrade_automation \
     JOIN identity_link ON upgrade_automation.owner_id = identity_link.primary_identity \
     WHERE identity_link.identity = :sender"
);

// ── identity_link itself: NO rule, and this is a deliberate, verified exception ───────────
//
// Every `_LINKED` rule above and below joins INTO `identity_link` to reach a row owned by a
// caller's primary identity. Giving `identity_link` an RLS rule of its own broke every one
// of those — not just its own table. Verified against a live SpacetimeDB 2.8.3 instance:
// `SELECT * FROM player_private WHERE identity = :sender` (a plain, non-joined, single-table
// client query) subscribes and applies fine by itself; add `PLAYER_PRIVATE_LINKED` (which
// joins into `identity_link`) and it still applies fine; add a THIRD rule that is
// `identity_link`'s own — `SELECT * FROM identity_link WHERE identity = :sender` — and the
// exact same `player_private` subscription then fails at CONNECT time with `Subscriptions
// require indexes on join columns`, even though every join column involved is indexed and
// the identical SQL succeeds over `/sql`. The failure is specific to a table being both an
// RLS join TARGET and separately RLS-protected; it is not about this SQL, this join shape,
// or index coverage. A cyclic dependency was the failure this file's design worried about;
// this one was not anticipated and is not documented anywhere the RLS macro's own docs cover.
//
// The trade this leaves: `identity_link` stays exactly as exposed as it always was —
// `primary_identity` is a `public` btree column, so a client can still enumerate which
// device identities share a human by reading the whole table. That leak predates this file
// and is not made any worse by leaving it open; it is the price of the ten tables below
// staying correctly scoped for a LINKED SECOND DEVICE, which is the one risk worth paying
// it for. `client/src/db.ts`'s phase-1 bootstrap (`SELECT * FROM identity_link WHERE
// identity = <raw>`) needed no rule to work correctly in the first place — it already only
// asks for its own row — so this costs it nothing.

// ── clan_chat_message and clan_invite2: NO rule on either, and neither could be saved ──────
//
// `client/src/db.ts` reads both of these with a query that is ITSELF a join —
// `clan_chat_message`/`clan_invite2` JOIN `clan_member2` — because clan membership, not an
// owner column, is what scopes them. That is exactly the shape that breaks under this host's
// subscription-time RLS: not a table-count or a distinct-table budget (both stayed disproven
// by later tests; see below), but that a JOIN-shaped RLS rule composed with an
// ALREADY-JOIN-SHAPED client query fails at connect with `Invalid number of tables in
// subscription: 3`. Confirmed down to the narrowest case: `clan_chat_message` with exactly
// ONE rule, textually the SAME query the client itself already sends, still fails — so this
// is not about redundant rules, extra tables, or `identity_link` specifically. Every rule
// combination tried for either table (a self rule, a linked rule, both together) failed the
// same way. The nine direct-owner tables above are unaffected because the CLIENT's query for
// every one of them is a plain, single-table `SELECT * FROM t WHERE id = x'...'` — the join
// only ever comes from the RLS rule itself, which this host handles fine.
//
// Both tables are left with no rule, which is exactly today's production behaviour: a real
// leak (any client can read every clan's chat history and every invite in the game), but not
// a regression this file introduces, and not worth papering over with a rule that — per
// every configuration actually tried — breaks the table outright for every player rather
// than narrowing who can read it.

// ── Automation tables: NO rule, deliberately, and a different reason than identity_link ────
//
// `client/src/db.ts`'s `updateClanAutomationSubscription` reads clanmates' relay
// configuration by explicitly OR-listing every clanmate's identity
// (`WHERE owner_id = x'A' OR owner_id = x'B' OR ...`, resolved client-side from the fully
// public `clan_member2`). No owner-scoped rule — self, or self-via-identity_link — can grant
// that: the caller is reading rows THEY DO NOT OWN, on purpose, and only a rule that
// reaches "my clanmate's row" can cover it.
//
// That rule was written — a clanmate self-join, `attack_automation JOIN clan_member2 AS mate
// ... JOIN clan_member2 AS me ...` — and it does not work: a live subscription against a
// table carrying it fails at connect time with `Invalid number of tables in subscription: 3`,
// for a bare `SELECT * FROM attack_automation` with NO other rule on the table and nothing
// else in the subscription set. Not a composition problem with the self/linked rules (they
// were dropped too, to test this in isolation) and not something `/sql` shares: the exact
// same rule filters correctly there (verified: a clanmate saw another clanmate's row, an
// unrelated player saw nothing). Subscriptions apparently cap the total table count a rule
// may introduce lower than `/sql` does, and three — even for a self-join, two distinct
// tables referenced twice — is over it.
//
// So these two tables ship with no RLS rule at all, exactly as they were before this file:
// public, scoped only by whatever WHERE the client happens to send. The alternative — self
// and linked only, no clanmate — was considered and rejected: it would make
// `updateClanAutomationSubscription`'s query return nothing for every player, not just a
// linked second device, silently breaking clanmates' relay lines on the map for everyone.
// Leaving both rules off is the only option that changes nothing about what already works.
