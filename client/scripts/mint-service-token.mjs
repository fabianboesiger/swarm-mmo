#!/usr/bin/env node
// Mints the service account's SpacetimeDB token from the server's own signing key, for the
// identity the existing SPACETIMEDB_TOKEN names, and prints it.
//
// Why: SPACETIMEDB_TOKEN used to be a token issued by auth.spacetimedb.com. The server checks
// such a token against that issuer's published key, so when the issuer rotated its key every
// boot failed `spacetime publish` with "401 Invalid token: InvalidSignature" and the client
// crashed. A token signed by the server's own key (the one SpacetimeDB starts with,
// --jwt-priv-key-path) depends on nothing outside our deployment.
//
// A SpacetimeDB identity is derived from the token's `iss` and `sub` only, so keeping both
// keeps the database owner the same identity; the signature and timestamps can change freely.
//
// Inputs (environment):
//   SPACETIMEDB_JWT_PRIV_KEY_B64  base64 of the server's PEM EC P-256 private key (the
//                                 SpacetimeDB service's JWT_PRIV_KEY_B64)
//   SPACETIMEDB_TOKEN             any token for the service identity, even one whose signature
//                                 no longer verifies: only its iss / sub / aud are read
//
// Plain Node, no dependencies, so the runtime image needs nothing extra. The pure part is
// exported for the test in client/src/mintServiceToken.test.ts.
import { createPrivateKey, sign } from "node:crypto";
import { pathToFileURL } from "node:url";

const b64url = (buf) => Buffer.from(buf).toString("base64url");

/** The claims of a JWT, read without verifying it. Throws on anything that is not a JWT. */
export function readClaims(token) {
  const parts = token.trim().split(".");
  if (parts.length !== 3) throw new Error("SPACETIMEDB_TOKEN is not a JWT");
  const claims = JSON.parse(Buffer.from(parts[1], "base64url").toString("utf8"));
  if (typeof claims.iss !== "string" || typeof claims.sub !== "string") {
    throw new Error("SPACETIMEDB_TOKEN has no iss / sub to keep the identity from");
  }
  return claims;
}

/**
 * An ES256 token for `claims.iss` / `claims.sub` (and `aud`, if set), issued at `nowSec`,
 * signed with `privateKeyPem`. No expiry: it is minted afresh on every boot and never leaves
 * the container.
 */
export function mintToken(privateKeyPem, claims, nowSec) {
  const header = { alg: "ES256", typ: "JWT" };
  const payload = { iss: claims.iss, sub: claims.sub, iat: nowSec };
  if (claims.aud !== undefined) payload.aud = claims.aud;
  const signingInput = `${b64url(JSON.stringify(header))}.${b64url(JSON.stringify(payload))}`;
  const key = createPrivateKey(privateKeyPem);
  if (key.asymmetricKeyType !== "ec") throw new Error("the signing key is not an EC key");
  const signature = sign("sha256", Buffer.from(signingInput), { key, dsaEncoding: "ieee-p1363" });
  return `${signingInput}.${b64url(signature)}`;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const keyB64 = process.env.SPACETIMEDB_JWT_PRIV_KEY_B64;
  const existing = process.env.SPACETIMEDB_TOKEN;
  if (!keyB64) throw new Error("SPACETIMEDB_JWT_PRIV_KEY_B64 must be set");
  if (!existing) throw new Error("SPACETIMEDB_TOKEN must be set");
  const pem = Buffer.from(keyB64, "base64").toString("utf8");
  process.stdout.write(mintToken(pem, readClaims(existing), Math.floor(Date.now() / 1000)));
}
