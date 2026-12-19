import { generateKeyPairSync, verify } from "node:crypto";
import { describe, expect, it } from "vitest";
// A plain .mjs script run by entrypoint.sh at container start. It is not part of any
// tsconfig project, hence the ignore.
// @ts-expect-error - untyped boot script
import { mintToken, readClaims } from "../scripts/mint-service-token.mjs";

const b64url = (s: string) => Buffer.from(s).toString("base64url");
const decode = (part: string) => JSON.parse(Buffer.from(part, "base64url").toString("utf8"));

// The shape of the stored token: issued by the OIDC provider, RS256, with a signature this
// test cannot (and the minter need not) verify.
const stored = [
  b64url(JSON.stringify({ alg: "RS256" })),
  b64url(JSON.stringify({ iss: "https://auth.spacetimedb.com", sub: "01KWVMDH29", aud: "spacetimedb", exp: 1 })),
  "not-a-valid-signature",
].join(".");

describe("mint-service-token", () => {
  const { privateKey, publicKey } = generateKeyPairSync("ec", { namedCurve: "P-256" });
  const pem = privateKey.export({ type: "pkcs8", format: "pem" }).toString();

  it("keeps the identity claims of the stored token and drops the rest", () => {
    const [header, payload] = mintToken(pem, readClaims(stored), 1_800_000_000).split(".");
    expect(decode(header)).toEqual({ alg: "ES256", typ: "JWT" });
    expect(decode(payload)).toEqual({
      iss: "https://auth.spacetimedb.com",
      sub: "01KWVMDH29",
      aud: "spacetimedb",
      iat: 1_800_000_000,
    });
  });

  it("signs with the given key, in the JWS (raw r||s) encoding", () => {
    const token: string = mintToken(pem, readClaims(stored), 1_800_000_000);
    const [header, payload, signature] = token.split(".");
    const ok = verify(
      "sha256",
      Buffer.from(`${header}.${payload}`),
      { key: publicKey, dsaEncoding: "ieee-p1363" },
      Buffer.from(signature, "base64url"),
    );
    expect(ok).toBe(true);
  });

  it("refuses a token it cannot keep the identity of", () => {
    expect(() => readClaims("not.a")).toThrow(/not a JWT/);
    const noSub = `${b64url("{}")}.${b64url(JSON.stringify({ iss: "x" }))}.sig`;
    expect(() => readClaims(noSub)).toThrow(/iss \/ sub/);
  });

  it("refuses a key that is not an EC key", () => {
    const rsa = generateKeyPairSync("rsa", { modulusLength: 2048 }).privateKey;
    const rsaPem = rsa.export({ type: "pkcs8", format: "pem" }).toString();
    expect(() => mintToken(rsaPem, readClaims(stored), 0)).toThrow(/not an EC key/);
  });
});
