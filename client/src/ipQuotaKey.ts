/**
 * The opaque key a client address is charged under for the per-address guest-creation cap
 * (GUEST_CREATIONS_PER_IP_PER_DAY, enforced in `play_as_guest`).
 *
 * Express attaches it to every attestation (`record_attestation_from`), because reducers
 * cannot see a client address and `/api/attest` is the one place that both knows the address
 * and writes to the module.
 *
 * What is keyed: an IPv4 address on its own, and an IPv6 address by its /64. A single IPv4
 * address is what one household or one carrier NAT presents, so counting it individually
 * already treats a NAT generously. An IPv6 host is normally handed a whole /64, so counting
 * single IPv6 addresses would give every client an unlimited supply.
 *
 * Why a keyed hash: the key is stored in a private table for as long as the address keeps
 * creating guests, and an address is personal data. HMAC-SHA256 under `secret` (server.ts
 * passes UNSUBSCRIBE_SECRET, already a required secret) with a fixed label, so the stored
 * value cannot be reversed by hashing the IPv4 space, and the label keeps it distinct from
 * the unsubscribe signatures made with the same secret. Truncated to 128 bits, which is far
 * more than a collision between two real addresses needs.
 *
 * Its own module, and pure apart from the hash, so it can be unit-tested; `server.ts` starts
 * a listener at import time and cannot be.
 */
import crypto from "crypto";
import { subnetKey, unmapIpv4 } from "./egressBudget.js";

/** Domain separation for the HMAC. Changing it resets every address's quota. */
const LABEL = "guest-creation-quota:";

/** The part of `address` the quota counts: the bare IPv4 address, or the IPv6 /64. */
export function quotaAddress(address: string): string {
  const plain = unmapIpv4(address);
  return plain.includes(":") ? subnetKey(plain) : plain;
}

/** 32 hex characters identifying `address`'s quota bucket without revealing the address. */
export function ipQuotaKey(address: string, secret: string): string {
  if (!secret) throw new Error("ipQuotaKey needs a secret");
  return crypto.createHmac("sha256", secret)
    .update(LABEL + quotaAddress(address))
    .digest("hex")
    .slice(0, 32);
}
