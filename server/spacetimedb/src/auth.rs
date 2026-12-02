//! Server-facing auth plumbing: the trusted service identity, admin credit grants,
//! Turnstile attestation records, email verification codes, and web push
//! subscriptions. Every reducer here is called from client/server.ts (the Express
//! backend or its browser client), never from another reducer in this crate — unlike
//! `command`/`clan_ops`/`chat`, nothing else in the module reaches into this one.
//!
//! Split out of lib.rs on the same `use crate::*` convention as the others.
#[allow(unused_imports)]
use crate::*;

/// Confirms the caller is the service identity `init` recorded (the database's publisher).
/// It never registers anyone: Express calls it on connect so a token that is not the
/// publisher's fails loudly at startup instead of on the first webhook.
#[reducer]
pub fn register_service(ctx: &ReducerContext) -> Result<(), String> {
    require_service(ctx).map(|_| ())
}

/// Service-only reducer: grant premium currency to a player. Called by the
/// Stripe webhook (client/server.ts) after a one-time pack purchase completes.
/// `session_id` is the Stripe checkout session id and makes the grant idempotent:
/// a redelivered webhook (Stripe guarantees at-least-once) grants exactly once.
#[reducer]
pub fn grant_credits(
    ctx: &ReducerContext,
    identity_hex: String,
    amount: u64,
    session_id: String,
) -> Result<(), String> {
    require_service(ctx)?;
    // Idempotency: if this checkout session was already granted, no-op so a webhook
    // redelivery can't double-credit.
    if !session_id.is_empty() && ctx.db.processed_purchase().session_id().find(&session_id).is_some() {
        return Ok(());
    }
    // The checkout carries the *device* identity. For a user who logged in on a
    // second device that identity is an alias whose own player row was discarded,
    // so credit the account's primary identity — otherwise the purchase is lost.
    let device_identity = parse_identity(&identity_hex)?;
    let target_identity = primary_identity(ctx, device_identity);
    // A PURCHASE only ever lands on a verified account: a guest has no way to prove the
    // identity is theirs on the next device, so paying into one would strand the money.
    // (The in-world payouts do reach guests — see `process_meteorite_expiry` — because
    // they are earned in-world, not paid for.)
    require_verified_player(ctx, target_identity)?;
    // Record the session in the same (transactional) reducer as the grant, so the
    // two can never diverge — if the grant rolls back, so does the record.
    if !session_id.is_empty() {
        ctx.db.processed_purchase().insert(ProcessedPurchase {
            session_id,
            timestamp: ctx.timestamp,
        });
    }
    add_credits(ctx, target_identity, amount);
    Ok(())
}

/// Service-only reducer: record that an account passed a Cloudflare Turnstile check.
///
/// Called by `POST /api/attest` in the Express server once siteverify has accepted the
/// token. Verification cannot happen here: reducers may not make network calls, and the
/// Turnstile secret has no business inside the WASM module.
///
/// Takes the DEVICE identity and resolves it through `primary_identity`, like
/// `grant_credits` and `register_push_subscription` — the attestation belongs to the
/// account, not the browser that happened to solve the challenge.
///
/// Deliberately does NOT require a player row to exist: the first attestation happens
/// before `play_as_guest`, which is the whole point of gating account creation.
///
/// Legacy: kept at its exact arity so an Express that predates the per-address guest cap
/// keeps working while the module is published ahead of it. It records no address, so the
/// attestation admits every action except creating a guest (see `charge_guest_creation`).
#[reducer]
pub fn record_attestation(
    ctx: &ReducerContext,
    identity_hex: String,
    ttl_ms: u64,
) -> Result<(), String> {
    require_service(ctx)?;
    upsert_attestation(ctx, &identity_hex, ttl_ms, String::new())
}

/// Service-only reducer: `record_attestation` plus the opaque key of the client address
/// that solved the check, which `play_as_guest` charges against
/// GUEST_CREATIONS_PER_IP_PER_DAY. Express derives the key (see client/src/ipQuotaKey.ts);
/// the module only compares it, so it never sees an address.
#[reducer]
pub fn record_attestation_from(
    ctx: &ReducerContext,
    identity_hex: String,
    ttl_ms: u64,
    ip_key: String,
) -> Result<(), String> {
    require_service(ctx)?;
    if ip_key.is_empty() || ip_key.len() > MAX_IP_KEY_LEN {
        return Err("Invalid address key".to_string());
    }
    upsert_attestation(ctx, &identity_hex, ttl_ms, ip_key)
}

/// Longest address key accepted. Express sends 32 hex characters; this only bounds the row.
const MAX_IP_KEY_LEN: usize = 64;

fn upsert_attestation(
    ctx: &ReducerContext,
    identity_hex: &str,
    ttl_ms: u64,
    ip_key: String,
) -> Result<(), String> {
    let target = primary_identity(ctx, parse_identity(identity_hex)?);
    let ttl = clamp_attestation_ttl(ttl_ms);
    let expires_at = ctx.timestamp + std::time::Duration::from_millis(ttl);

    let row = HumanAttestation {
        identity: target,
        expires_at,
        ip_key,
    };
    if ctx.db.human_attestation2().identity().find(target).is_some() {
        ctx.db.human_attestation2().identity().update(row);
    } else {
        ctx.db.human_attestation2().insert(row);
    }
    Ok(())
}

/// Service-only reducer: switch the browser check on or off.
///
/// Pushed by Express on every service connect from whether `TURNSTILE_SECRET_KEY` is
/// configured, so enforcement follows deployment configuration without a republish. See
/// `AttestationConfig` for why a missing row means "not enforcing".
#[reducer]
pub fn set_attestation_enforcement(ctx: &ReducerContext, enforce: bool) -> Result<(), String> {
    require_service(ctx)?;

    let key = "attestation".to_string();
    let row = AttestationConfig { key: key.clone(), enforce };
    if ctx.db.attestation_config().key().find(&key).is_some() {
        ctx.db.attestation_config().key().update(row);
    } else {
        ctx.db.attestation_config().insert(row);
    }
    log::info!("attestation enforcement set to {}", enforce);
    Ok(())
}

/// Service-only reducer: store a pending verification code.
#[reducer]
pub fn store_pending_code(
    ctx: &ReducerContext,
    identity_hex: String,
    email: String,
    code: String,
    expires_at_us: u64,
) -> Result<(), String> {
    require_service(ctx)?;

    let target = parse_identity(&identity_hex)?;

    // Delete any existing code for this identity
    ctx.db.pending_verification().identity().delete(target);

    // Insert new code
    ctx.db.pending_verification().insert(PendingVerification {
        identity: target,
        email,
        code,
        attempts: 0,
        expires_at: Timestamp::from_micros_since_unix_epoch(expires_at_us as i64),
    });
    Ok(())
}

/// Service-only reducer: increment attempts for a pending verification code.
#[reducer]
pub fn increment_pending_attempts(
    ctx: &ReducerContext,
    identity_hex: String,
) -> Result<(), String> {
    require_service(ctx)?;

    let target = parse_identity(&identity_hex)?;

    if let Some(pending) = ctx.db.pending_verification().identity().find(target) {
        ctx.db.pending_verification().identity().update(PendingVerification {
            attempts: pending.attempts + 1,
            ..pending
        });
    }
    Ok(())
}

/// Service-only reducer: delete a pending verification code.
#[reducer]
pub fn delete_pending_code(
    ctx: &ReducerContext,
    identity_hex: String,
) -> Result<(), String> {
    require_service(ctx)?;

    let target = parse_identity(&identity_hex)?;
    ctx.db.pending_verification().identity().delete(target);
    Ok(())
}

/// Service-only reducer: verify a player's email (or recover an existing account).
/// Called by the Express server after validating the 6-digit code.
#[reducer]
pub fn verify_email(
    ctx: &ReducerContext,
    identity_hex: String,
    email: String,
) -> Result<(), String> {
    require_service(ctx)?;

    let target = parse_identity(&identity_hex)?;

    // The email is either unowned (→ SIGN UP: this identity claims it) or already
    // owned by another account (→ LOG IN: alias this device to that account and
    // discard its guest). The only value a guest can hold is credits (meteorites and
    // referral rewards) and the invites it has outstanding; `discard_guest_account`
    // carries both over, so nothing is lost either way.
    let existing_owner = ctx.db.player_email2().iter().find(|pe| {
        pe.identity != target && pe.email == email
    });

    if let Some(owner) = existing_owner {
        // Resolve this device to the guest account it currently belongs to. The
        // player row and verified flag live under the *primary* identity; this
        // device may be a mere alias (a second device already logged into this
        // account), so acting on the raw device identity would miss the real account.
        let account = primary_identity(ctx, target);
        // The true primary behind the owning row, in case that row is itself an alias.
        // Resolved before the guard below, because the guard needs to know whether the
        // address belongs to somebody else or to this very account.
        let primary = primary_identity(ctx, owner.identity);

        // The email belongs to a DIFFERENT account. If this one is already its own
        // verified account, this is an attempt to *change* to a taken address — reject it
        // (just as sign-up refuses a taken email) rather than destroying this account.
        // Only an unverified guest may claim a taken email, and for a guest it means "log
        // into that existing account" (discarding the guest, whose credits follow it).
        //
        // `account == primary` is not that case: the address already belongs to THIS
        // account, and we are on one of its device aliases. The `find` above skips only
        // `target`, the raw device identity, whereas the email row lives under the
        // primary — so a verified player re-entering their own address on a second device
        // landed here and was told it belonged to somebody else. It is a re-verification,
        // so fall through to the idempotent relink below.
        if account != primary
            && ctx.db.player().identity().find(account).map_or(false, |p| p.verified)
        {
            return Err("That email is already in use by another account".to_string());
        }

        // ── LOG IN (guest → existing account) ──
        if account != primary {
            // Discard the guest player this device belongs to (it lives under
            // `account`, not the raw device identity), carrying its credits into the
            // account being logged into.
            discard_guest_account(ctx, account, primary);

            // Re-point every identity that resolved to the old guest account —
            // the account identity itself and all of its device aliases — at the
            // target account's primary, so every device the guest used follows it
            // into the account it logged into. Resolution is single-hop, so aliases
            // must point straight at `primary`, never at the now-discarded account.
            let stale_aliases: Vec<Identity> = ctx.db.identity_link().iter()
                .filter(|l| l.primary_identity == account)
                .map(|l| l.identity)
                .collect();
            for id in stale_aliases {
                ctx.db.identity_link().identity().delete(id);
                if id != primary {
                    ctx.db.identity_link().insert(IdentityLink {
                        identity: id,
                        primary_identity: primary,
                    });
                }
            }
            ctx.db.identity_link().identity().delete(account);
            ctx.db.identity_link().insert(IdentityLink {
                identity: account,
                primary_identity: primary,
            });
        }

        // Ensure this device itself aliases the target account. Covers the
        // unaliased-guest case (account == target) and refreshes any stale link.
        ctx.db.identity_link().identity().delete(target);
        if target != primary {
            ctx.db.identity_link().insert(IdentityLink {
                identity: target,
                primary_identity: primary,
            });
        }

        // Ensure the account's primary player is marked verified.
        if let Some(player) = ctx.db.player().identity().find(primary) {
            if !player.verified {
                ctx.db.player().identity().update(Player {
                    verified: true,
                    ..player
                });
            }
        }
    } else {
        // ── SIGN UP ──
        // The email is unowned: this identity claims it and becomes a verified
        // account, keeping all of its guest progress in place. Handles both a
        // fresh registration and an email change to another unowned address.
        //
        // Account state (the player row, verified flag, email) lives under the
        // *primary* identity. When this device is only an alias — a second device
        // logged into this account by the LOG IN branch above, which puts the player
        // under the primary and links the device to it — writing to the raw device
        // identity would leave the actual player row unverified and strand the
        // user on the guest screen. Resolve to the account identity first.
        //
        // This resolution is why `play_as_guest` must never link a device on a
        // fingerprint match: a device aliased onto somebody else's account would
        // register its own address straight onto that account, verified.
        let account = primary_identity(ctx, target);
        // The address of a removed player cannot be claimed again.
        if email_banned(ctx, &email) {
            return Err(ERR_BANNED.to_string());
        }
        // A device alias must never own its own email row; the account's email
        // belongs under the primary. Drop any row mistakenly stored under the
        // device (self-heals data written before this resolution existed).
        if account != target {
            ctx.db.player_email2().identity().delete(target);
        }
        if ctx.db.player_email2().identity().find(account).is_some() {
            ctx.db.player_email2().identity().update(PlayerEmail {
                identity: account,
                email,
            });
        } else {
            ctx.db.player_email2().insert(PlayerEmail {
                identity: account,
                email,
            });
        }
        // Player may not exist yet (login-before-play flow); mark verified if present.
        if let Some(player) = ctx.db.player().identity().find(account) {
            if !player.verified {
                ctx.db.player().identity().update(Player {
                    verified: true,
                    ..player
                });
            }
        }
        // No longer a guest, so no longer fingerprinted (see `record_guest_fingerprint`).
        crate::forget_guest_fingerprints(ctx, account);
    }

    Ok(())
}

/// Crude upper bound on the two opaque key fields, in bytes.
///
/// 87 base64url characters for the P-256 point plus one padding character. Deliberately a
/// bound and not a parse: client/server.ts validates the exact RFC 8291 sizes and the
/// base64url alphabet at the edge, and writing that parser a second time in a second
/// language is exactly the drift the shared-constants rule exists to prevent. What this
/// has to guarantee is only that a row cannot be arbitrarily large.
pub(crate) const MAX_PUSH_KEY_LENGTH: usize = 88;

/// Sub ids that must go so an account holds at most `max`, oldest first.
///
/// Pure so `mod tests` can cover it without a `ReducerContext`. Takes the ids in any order
/// because the table iterator guarantees none; `sub_id` is `#[auto_inc]`, so ascending id
/// is registration order and the lowest ids are the stalest devices.
pub(crate) fn push_subscriptions_over_cap(mut sub_ids: Vec<u64>, max: usize) -> Vec<u64> {
    if sub_ids.len() <= max {
        return Vec::new();
    }
    sub_ids.sort_unstable();
    sub_ids.truncate(sub_ids.len() - max);
    sub_ids
}

#[reducer]
pub fn register_push_subscription(
    ctx: &ReducerContext,
    identity_hex: String,
    endpoint: String,
    p256dh: String,
    auth: String,
) -> Result<(), String> {
    require_service(ctx)?;

    // Bounded here as well as at the Express edge. `require_service` decides who may call
    // this, not what they may send, and the table's own size invariant belongs with the
    // table: several Express containers write to it, and the next caller to appear would
    // otherwise be free to reintroduce an unbounded row. A hard Err, because the edge
    // already answers 400 first and so this only ever fires for a caller that skipped it.
    if endpoint.len() > crate::balance::MAX_PUSH_ENDPOINT_LENGTH {
        return Err(format!("Push endpoint too long: {} bytes", endpoint.len()));
    }
    if p256dh.len() > MAX_PUSH_KEY_LENGTH || auth.len() > MAX_PUSH_KEY_LENGTH {
        return Err("Push subscription key too long".to_string());
    }

    // Store under the account's primary identity: game logs are written under the
    // primary, and the notifier looks subscriptions up by that identity. Registering
    // under a device alias would silently deliver no pushes to that device.
    let device = parse_identity(&identity_hex)?;
    let target = primary_identity(ctx, device);

    // Check for existing endpoint — update keys if found (they may change on re-subscribe)
    let existing: Option<PushSubscription> = ctx.db.push_subscription().identity().filter(target)
        .find(|s| s.endpoint == endpoint);

    // An unchanged re-registration writes nothing at all. `initPushIfEnabled` re-POSTs the
    // same subscription on every page load, so the delete-and-insert below used to run for
    // every reload of every push-enabled player, each time handing the row a new, higher
    // `sub_id`. That churned the commitlog and, worse, destroyed the one ordering the
    // eviction below depends on: with it, `sub_id` means registration order again.
    if let Some(row) = &existing {
        if row.p256dh == p256dh && row.auth == auth {
            return Ok(());
        }
    }
    if let Some(row) = existing {
        ctx.db.push_subscription().sub_id().delete(row.sub_id);
    }

    ctx.db.push_subscription().insert(PushSubscription {
        sub_id: 0,
        identity: target,
        endpoint,
        p256dh,
        auth,
    });

    // Drop the account's stalest devices past the cap, the same shape as the
    // MAX_LOGS_PER_PLAYER prune in chat.rs. `identity` is indexed, so this is a lookup
    // rather than a scan. An evicted device re-registers itself on its next page load, so
    // only an account genuinely holding more than the cap churns.
    let ids: Vec<u64> = ctx.db.push_subscription().identity().filter(target)
        .map(|s| s.sub_id)
        .collect();
    for id in push_subscriptions_over_cap(ids, crate::balance::MAX_PUSH_SUBSCRIPTIONS_PER_PLAYER) {
        ctx.db.push_subscription().sub_id().delete(id);
    }
    Ok(())
}

#[reducer]
pub fn unregister_push_subscription(
    ctx: &ReducerContext,
    identity_hex: String,
    endpoint: String,
) -> Result<(), String> {
    require_service(ctx)?;

    // Resolve to the account's primary identity to match how subscriptions are
    // stored by `register_push_subscription`.
    let device = parse_identity(&identity_hex)?;
    let target = primary_identity(ctx, device);

    let to_delete: Vec<u64> = ctx.db.push_subscription().identity().filter(target)
        .filter(|s| s.endpoint == endpoint)
        .map(|s| s.sub_id)
        .collect();
    for id in to_delete {
        ctx.db.push_subscription().sub_id().delete(id);
    }
    Ok(())
}
