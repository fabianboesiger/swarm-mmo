//! Game logs and chat: the per-player event log (`GameLog`), global chat, and
//! per-clan chat.
//!
//! Split out of lib.rs on the same `use crate::*` convention as `command` and
//! `clan_ops` — `insert_log` and `username_for_identity` in particular are called from
//! nearly every domain (combat, swarm arrival, clans, automation), so this module's
//! exports have to reach everywhere lib.rs's own items already did.
#[allow(unused_imports)]
use crate::*;

// ── Game Logs ─────────────────────────────────────────────────────────────────

/// Marks `GameLog::detail` as a structured payload rather than a finished sentence.
///
/// Rows written before this change carry no marker and hold English composed here. The
/// client renders those verbatim, which is what the player already saw, so there is no
/// migration: `MAX_LOGS_PER_PLAYER` pruning retires them. Parsing free-form English back
/// into arguments would be strictly worse than waiting.
pub(crate) const LOG_MARK: char = '\u{1}';

/// Separates the message key from its arguments.
///
/// A control character, not '|'. `set_username` validates length and nothing else, so a
/// player can put a pipe in their name, which already corrupted the clan logs that used
/// `format!("{}|{}", ..)` as an ad-hoc payload.
pub(crate) const LOG_SEP: char = '\u{1F}';

/// Build a `detail` payload.
///
/// `key` names an entry in the client's catalogue (client/src/i18n/en.ts, the `log.*`
/// keys); `args` are substituted positionally. The sentence is composed on the client, in
/// the reader's language, so nothing here is English any more.
pub(crate) fn log_detail(key: &str, args: &[&str]) -> String {
    let mut out = String::with_capacity(48);
    out.push(LOG_MARK);
    out.push_str(key);
    for arg in args {
        out.push(LOG_SEP);
        // Usernames and clan names are unvalidated beyond length. One control character
        // in a name would otherwise shift every argument after it.
        out.extend(arg.chars().filter(|c| !c.is_control()));
    }
    out
}

pub(crate) fn insert_log(
    ctx: &ReducerContext,
    player_id: Identity,
    log_type: &str,
    planet_x: i32,
    planet_y: i32,
    detail: String,
) {
    // Skip generation if the player has unsubscribed from this log type. The row
    // is never created, so it neither shows in the Logs panel nor pushes.
    if let Some(pref) = ctx.db.log_preference().identity().find(player_id) {
        if pref.disabled_types.split(',').any(|t| t == log_type) {
            return;
        }
    }

    ctx.db.game_log2().insert(GameLog {
        log_id: 0,
        player_id,
        log_type: log_type.to_string(),
        planet_x,
        planet_y,
        timestamp: ctx.timestamp,
        detail,
    });

    // Prune oldest logs beyond the cap
    let mut logs: Vec<u64> = ctx.db.game_log2().player_id().filter(player_id)
        .map(|l| l.log_id)
        .collect();
    if logs.len() > MAX_LOGS_PER_PLAYER {
        logs.sort_unstable();
        let to_remove = logs.len() - MAX_LOGS_PER_PLAYER;
        for &id in &logs[..to_remove] {
            ctx.db.game_log2().log_id().delete(id);
        }
    }
}

pub(crate) fn username_for_identity(ctx: &ReducerContext, identity: Identity) -> String {
    ctx.db.player().identity().find(identity)
        .map(|p| if p.username.is_empty() { "Guest".to_string() } else { p.username })
        .unwrap_or_else(|| "Unknown".to_string())
}

// ── Ownership-flip logs ──────────────────────────────────────────────────────
//
// Five combat sites (base, planet combat, planet arrival, sun, black hole) each write a
// pair of rows when a body changes hands: a "conquered" row to the new owner naming
// whoever it was taken from, and a "lost" row to the previous owner naming the attacker.
// Hand-writing that pairing five times let one site (sun combat) get it backwards, naming
// the attacker in both rows. Centralizing it here means there is exactly one place that
// decides which identity goes in which slot.

/// The log types and message keys one kind of body uses when it changes hands.
pub(crate) struct FlipLogKinds {
    pub conquered_type: &'static str,
    pub lost_type: &'static str,
    /// Names whoever the body was taken FROM.
    pub taken_from_key: &'static str,
    /// Replaces `taken_from_key` when the body was unowned; takes no name.
    pub neutral_key: &'static str,
    /// Names the ATTACKER.
    pub lost_key: &'static str,
}

pub(crate) const BASE_FLIP_LOGS: FlipLogKinds = FlipLogKinds {
    conquered_type: LOG_TYPE_CONQUERED,
    lost_type: LOG_TYPE_LOST,
    taken_from_key: "log.takenFrom",
    neutral_key: "log.capturedBase",
    lost_key: "log.lostTo",
};

pub(crate) const PLANET_FLIP_LOGS: FlipLogKinds = FlipLogKinds {
    conquered_type: LOG_TYPE_CONQUERED,
    lost_type: LOG_TYPE_LOST,
    taken_from_key: "log.takenFrom",
    neutral_key: "log.capturedNeutralPlanet",
    lost_key: "log.lostTo",
};

pub(crate) const SUN_FLIP_LOGS: FlipLogKinds = FlipLogKinds {
    conquered_type: LOG_TYPE_SUN_CONQUERED,
    lost_type: LOG_TYPE_SUN_LOST,
    taken_from_key: "log.sunConqueredFrom",
    neutral_key: "log.capturedNeutralSun",
    lost_key: "log.sunLostTo",
};

pub(crate) const BLACK_HOLE_FLIP_LOGS: FlipLogKinds = FlipLogKinds {
    conquered_type: LOG_TYPE_BH_CONQUERED,
    lost_type: LOG_TYPE_BH_LOST,
    taken_from_key: "log.takenFrom",
    neutral_key: "log.capturedNeutralBlackHole",
    lost_key: "log.lostTo",
};

/// The two payloads an ownership flip writes, from the two names involved.
///
/// Pure, because the pairing is the part that has been wrong: the conquered row names
/// whoever the body was taken from, the lost row names the attacker. A sun capture named
/// the attacker in both, which reads as "taken from yourself" to the winner.
pub(crate) fn flip_log_details(
    kinds: &FlipLogKinds,
    taken_from_name: Option<&str>,
    attacker_name: &str,
) -> (String, String) {
    let conquered = match taken_from_name {
        Some(name) => log_detail(kinds.taken_from_key, &[name]),
        None => log_detail(kinds.neutral_key, &[]),
    };
    let lost = log_detail(kinds.lost_key, &[attacker_name]);
    (conquered, lost)
}

/// Writes both rows for an ownership flip: the conquered row to `new_owner`, the lost row
/// to `previous_owner`. Only meaningful when ownership actually changed; callers already
/// guard the call with that check, so this only asserts it in debug builds.
pub(crate) fn log_ownership_flip(
    ctx: &ReducerContext,
    kinds: &FlipLogKinds,
    previous_owner: Option<Identity>,
    new_owner: Option<Identity>,
    attacker: Identity,
    x: i32,
    y: i32,
) {
    debug_assert_ne!(new_owner, previous_owner, "log_ownership_flip called without a flip");

    let attacker_name = username_for_identity(ctx, attacker);
    let taken_from_name = previous_owner.map(|prev| username_for_identity(ctx, prev));
    let (conquered_detail, lost_detail) =
        flip_log_details(kinds, taken_from_name.as_deref(), &attacker_name);

    if let Some(new_id) = new_owner {
        insert_log(ctx, new_id, kinds.conquered_type, x, y, conquered_detail);
    }
    if let Some(prev_id) = previous_owner {
        insert_log(ctx, prev_id, kinds.lost_type, x, y, lost_detail);
    }
}

#[reducer]
pub fn mark_logs_seen(ctx: &ReducerContext) -> Result<(), String> {
    let sender = acting_identity(ctx);
    if ctx.db.player().identity().find(sender).is_none() {
        return Err("Player not found".to_string());
    }

    // Find the highest log_id for this player
    let max_log_id = ctx.db.game_log2().player_id().filter(sender)
        .map(|l| l.log_id)
        .max()
        .unwrap_or(0);

    update_private(ctx, sender, |pp| pp.last_seen_log_id = max_log_id);
    Ok(())
}

/// Set the caller's log subscription preferences.
///
/// `disabled_types` is a comma-separated list of `log_type` values to unsubscribe
/// from. Pass an empty string to subscribe to everything.
#[reducer]
pub fn set_log_preferences(ctx: &ReducerContext, disabled_types: String) -> Result<(), String> {
    let id = acting_identity(ctx);
    if let Some(existing) = ctx.db.log_preference().identity().find(id) {
        ctx.db.log_preference().identity().update(LogPreference {
            disabled_types,
            ..existing
        });
    } else {
        ctx.db.log_preference().insert(LogPreference {
            identity: id,
            disabled_types,
        });
    }
    Ok(())
}

/// Trim and validate a chat message, then mask profanity with asterisks. The length limit
/// applies to what the player typed, so masking never turns an accepted message into a
/// refused one or the other way round.
pub(crate) fn clean_chat_content(content: &str) -> Result<String, String> {
    let trimmed = content.trim();
    if trimmed.is_empty() {
        return Err("Message cannot be empty".to_string());
    }
    if trimmed.len() > MAX_CHAT_MESSAGE_LENGTH {
        return Err(format!("Message too long (max {} characters)", MAX_CHAT_MESSAGE_LENGTH));
    }
    Ok(censor_chat(trimmed))
}

/// Replace swear words and slurs with asterisks (milder words keep their first letter). A clean message is
/// returned as typed: rustrict's output drops every accent, which would turn "Grüezi" into
/// "Gruezi" for no reason.
pub(crate) fn censor_chat(text: &str) -> String {
    let (censored, analysis) = rustrict::Censor::from_str(text)
        .with_censor_threshold(rustrict::Type::INAPPROPRIATE)
        .censor_and_analyze();
    if analysis.is(rustrict::Type::INAPPROPRIATE) { censored } else { text.to_string() }
}

#[reducer]
pub fn send_chat_message(ctx: &ReducerContext, content: String) -> Result<(), String> {
    let sender = acting_identity(ctx);
    if !allow_player_action(ctx, sender)? { return Ok(()); }
    let player = ctx.db.player().identity().find(sender)
        .ok_or("Player not found")?;
    if player.eliminated {
        return Err("Eliminated players cannot chat".to_string());
    }

    let content = clean_chat_content(&content)?;

    let sender_name = if player.username.is_empty() { "Guest".to_string() } else { player.username.clone() };

    let inserted = ctx.db.chat_message().insert(ChatMessage {
        message_id: 0,
        sender_identity: sender,
        sender_name,
        content,
        timestamp: ctx.timestamp,
    });

    // Track the newest message for the unread dot, so clients need not hold the backlog.
    // Only the insert updates this: the prune below removes the OLDEST rows, which can
    // never be the newest one.
    let head = ChatHead {
        id: CHAT_HEAD_ID,
        latest_message_id: inserted.message_id,
        latest_sender: sender,
    };
    if ctx.db.chat_head().id().find(CHAT_HEAD_ID).is_some() {
        ctx.db.chat_head().id().update(head);
    } else {
        ctx.db.chat_head().insert(head);
    }

    // Prune oldest messages beyond the cap
    let mut ids: Vec<u64> = ctx.db.chat_message().iter()
        .map(|m| m.message_id)
        .collect();
    if ids.len() > MAX_CHAT_MESSAGES {
        ids.sort_unstable();
        let to_remove = ids.len() - MAX_CHAT_MESSAGES;
        for &id in &ids[..to_remove] {
            ctx.db.chat_message().message_id().delete(id);
        }
    }

    Ok(())
}

#[reducer]
pub fn mark_chat_seen(ctx: &ReducerContext) -> Result<(), String> {
    let sender = acting_identity(ctx);
    if ctx.db.player().identity().find(sender).is_none() {
        return Err("Player not found".to_string());
    }

    // The head is the newest id already (backfilled by `migrate_backfill_chat_head`), so
    // this needs no scan of the backlog.
    let max_message_id = ctx.db.chat_head().id().find(CHAT_HEAD_ID)
        .map_or(0, |h| h.latest_message_id);

    update_private(ctx, sender, |pp| pp.last_seen_chat_id = max_message_id);
    Ok(())
}

#[reducer]
pub fn send_clan_chat_message(ctx: &ReducerContext, content: String) -> Result<(), String> {
    let sender = acting_identity(ctx);
    if !allow_player_action(ctx, sender)? { return Ok(()); }
    let player = ctx.db.player().identity().find(sender)
        .ok_or("Player not found")?;
    if player.eliminated {
        return Err("Eliminated players cannot chat".to_string());
    }

    let membership = ctx.db.clan_member2().player_id().filter(sender).next()
        .ok_or("You are not in a clan")?;
    let clan_id = membership.clan_id;

    let content = clean_chat_content(&content)?;

    let sender_name = if player.username.is_empty() { "Guest".to_string() } else { player.username.clone() };

    ctx.db.clan_chat_message().insert(ClanChatMessage {
        message_id: 0,
        clan_id,
        sender_identity: sender,
        sender_name,
        content,
        timestamp: ctx.timestamp,
    });

    // Prune oldest clan messages beyond the cap
    let mut ids: Vec<u64> = ctx.db.clan_chat_message().clan_id().filter(clan_id)
        .map(|m| m.message_id)
        .collect();
    if ids.len() > MAX_CLAN_CHAT_MESSAGES {
        ids.sort_unstable();
        let to_remove = ids.len() - MAX_CLAN_CHAT_MESSAGES;
        for &id in &ids[..to_remove] {
            ctx.db.clan_chat_message().message_id().delete(id);
        }
    }

    Ok(())
}

#[reducer]
pub fn mark_clan_chat_seen(ctx: &ReducerContext) -> Result<(), String> {
    let sender = acting_identity(ctx);
    if ctx.db.player().identity().find(sender).is_none() {
        return Err("Player not found".to_string());
    }

    let membership = ctx.db.clan_member2().player_id().filter(sender).next();
    let max_message_id = match membership {
        Some(m) => ctx.db.clan_chat_message().clan_id().filter(m.clan_id)
            .map(|msg| msg.message_id)
            .max()
            .unwrap_or(0),
        None => 0,
    };

    update_private(ctx, sender, |pp| pp.last_seen_clan_chat_id = max_message_id);
    Ok(())
}
