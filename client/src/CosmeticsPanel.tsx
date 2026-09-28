import { useEffect, useRef, useState } from "react";
import { useT } from "./i18n";
import { DbConnection } from "./generated";
import SidePanel from "./SidePanel";
import ConfirmDialog from "./ConfirmDialog";
import {
  CYAN,
  hueToColor,
  SET_COLOR_COST_CREDITS,
  REFERRAL_REWARD_CREDITS,
  REFERRAL_QUALIFY_TOTAL_ENERGY,
  referralLink,
} from "./constants";
import { useColourVision } from "./colourVision";
import {
  PanelBox,
  SectionLabel,
  PANEL_BG,
  PANEL_BORDER,
  PANEL_TINT,
  panelButtonStyle,
  panelInputStyle,
  TEXT_DIM,
  TEXT_FAINT,
  TEXT_MUTED,
  TEXT_STRONG,
} from "./PanelUI";
import { ANIMATIONS, getAnimation, skinPrice } from "./animations";
import { PARTICLE_EFFECTS, particleEffectPrice, withParticleEffect } from "./particleEffects";
import { referralCounts, type ReferralRow } from "./referral";
import { useDbChange } from "./useDbChange";
import { hexOf } from "./identityHex";
import { safeLocal } from "./storage";

// Credit packs offered for one-time purchase. Must mirror the server-side
// CREDIT_PACKS in client/server.ts (priced in CHF in the Stripe dashboard).
const CREDIT_PACKS = [
  { credits: 100 },
  { credits: 200 },
  { credits: 500 },
];



type PendingSpend = { title: string; detail: string; run: () => void };

export default function CosmeticsPanel({
  conn,
  myIdentity,
  open,
  onClose,
}: {
  conn: DbConnection;
  myIdentity: string;
  open: boolean;
  onClose: () => void;
}) {
  const t = useT();
  const colourMode = useColourVision();
  useDbChange([conn.db.player, conn.db.player_private, conn.db.player_unlock]);

  const player = [...conn.db.player.iter()].find(
    (p) => hexOf(p.identity) === myIdentity
  );
  // credits live on the owner-only companion row.
  const priv = [...conn.db.player_private.iter()].find(
    (p) => hexOf(p.identity) === myIdentity
  );
  const credits = priv ? Number(priv.credits) : 0;
  // Buying and spending both require a verified account (mirrors the server
  // `require_verified_player` gate). A guest CAN hold credits — meteorites pay
  // regardless of verification — so the balance above may be non-zero here.
  const verified = player?.verified ?? false;

  const ownedSkins = new Set<number>([0]);
  const ownedEffects = new Set<number>([0]);
  for (const u of conn.db.player_unlock.iter()) {
    if (hexOf(u.playerId) !== myIdentity) continue;
    if (u.itemKind === 0) ownedSkins.add(Number(u.itemId));
    else if (u.itemKind === 1) ownedEffects.add(Number(u.itemId));
  }

  // Preview state (not committed until Buy/Apply/Equip).
  const [previewHue, setPreviewHue] = useState<number>(player?.color ?? 200);
  const [previewSkin, setPreviewSkin] = useState<number>(player?.animation ?? 0);
  const [previewEffect, setPreviewEffect] = useState<number>(player?.particleEffect ?? 0);
  const [sending, setSending] = useState(false);
  const [pendingSpend, setPendingSpend] = useState<PendingSpend | null>(null);

  // Sync preview to the player's actual values when the panel (re)opens.
  const [prevOpen, setPrevOpen] = useState(open);
  if (open !== prevOpen) {
    setPrevOpen(open);
    if (open && player) {
      setPreviewHue(player.color);
      setPreviewSkin(player.animation);
      setPreviewEffect(player.particleEffect);
    }
  }

  // --- Live preview canvas: reuse the exact game draw functions. ---
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    if (!open) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    let raf = 0;
    const w = canvas.width;
    const h = canvas.height;
    const cx = w * 0.38;
    const cy = h * 0.5;
    const bodyR = 26;

    const render = () => {
      const now = performance.now();
      const color = hueToColor(previewHue, colourMode);
      const anim = getAnimation(previewSkin);

      ctx.clearRect(0, 0, w, h);

      // Sample planet body.
      ctx.beginPath();
      ctx.arc(cx, cy, bodyR, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.globalAlpha = 0.9;
      ctx.fill();
      ctx.globalAlpha = 1;
      const { drawBody, drawTransit } = anim;
      if (drawBody) {
        withParticleEffect(ctx, previewEffect, color, now, (sink, t) =>
          drawBody(sink, cx, cy, bodyR, 300, t),
        );
      }

      // Sample swarm head orbiting on the right.
      const ox = w * 0.78;
      const oy = h * 0.5;
      const orbit = 18;
      const hx = ox + Math.cos(now * 0.0015) * orbit;
      const hy = oy + Math.sin(now * 0.0015) * orbit;
      ctx.beginPath();
      ctx.arc(hx, hy, 4, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.fill();
      // Travel direction = orbit tangent (heading counter-clockwise).
      const travelAngle = now * 0.0015 + Math.PI / 2;
      if (drawTransit) {
        withParticleEffect(ctx, previewEffect, color, now, (sink, t) =>
          drawTransit(sink, hx, hy, 150, t, false, travelAngle),
        );
      }

      raf = requestAnimationFrame(render);
    };
    raf = requestAnimationFrame(render);
    return () => cancelAnimationFrame(raf);
  }, [open, previewHue, previewSkin, previewEffect, colourMode]);

  // --- Invite link ---
  // `referral_code2` and `referral2` are private tables (a code and its counts must be
  // readable only by their owner, and `public` in SpacetimeDB is table-wide — any client
  // could otherwise read everyone's codes and counts). So instead of a live subscription,
  // the code and counts come from `/api/invite-code`, fetched once per panel open, after
  // `ensureReferralCode` has had a chance to issue a code for a brand-new account.
  const [invite, setInvite] = useState<{ code: string | null; rows: ReferralRow[] }>({
    code: null,
    rows: [],
  });
  const inviteLink = invite.code ? referralLink(window.location.origin, invite.code) : "";
  const inviteCounts = referralCounts(invite.rows);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    void (async () => {
      try {
        // Idempotent, and resolves once committed (like the other reducer calls this
        // codebase awaits), so the fetch below always sees a code if one is possible.
        await conn.reducers.ensureReferralCode({});
        const token = safeLocal.getItem("spacetimedb_token");
        const res = await fetch("/api/invite-code", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ token }),
        });
        if (!res.ok || cancelled) return;
        const data = await res.json();
        if (!cancelled) setInvite({ code: data.code ?? null, rows: data.rows ?? [] });
      } catch {
        // Leave the previous state. The input's placeholder already reads "generating
        // your link…" and Copy stays disabled until a code fills in.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [open, conn]);

  const copyInviteLink = async () => {
    if (!inviteLink) return;
    try {
      await navigator.clipboard.writeText(inviteLink);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard access can be refused (permission, or a non-secure context in local
      // dev over plain http). The input is readonly and selectable, so leave the link
      // on screen for a manual copy rather than reporting a failure.
    }
  };

  const buyPack = async (packCredits: number) => {
    setSending(true);
    const token = safeLocal.getItem("spacetimedb_token");
    try {
      const res = await fetch("/api/create-checkout-session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, pack: packCredits }),
      });
      const { url } = await res.json();
      if (url) window.location.href = url;
    } finally {
      setSending(false);
    }
  };

  const colorChanged = player ? previewHue !== player.color : false;

  return (
    <SidePanel title={t("panel.cosmetics")} open={open} onClose={onClose}>
      {/* Live preview */}
      <canvas
        ref={canvasRef}
        width={360}
        height={180}
        style={{
          width: "100%",
          height: "auto",
          background: "radial-gradient(circle at 38% 50%, #0e0e1c, #07070f)",
          border: `1px solid ${PANEL_BORDER}`,
          borderRadius: 8,
        }}
      />

      {/* Credits balance + packs */}
      <SectionLabel style={{ marginTop: 4, marginBottom: 0 }}>
        {t("skins.creditsBalance", credits)}
      </SectionLabel>
      {!verified && (
        <PanelBox style={{ color: TEXT_MUTED, fontSize: "0.75rem", padding: "8px 10px" }}>{t("skins.verifyToSpend")}</PanelBox>
      )}
      <div style={{ display: "flex", gap: 8, opacity: verified ? 1 : 0.4, pointerEvents: verified ? "auto" : "none" }}>
        {CREDIT_PACKS.map((p) => (
          <button
            key={p.credits}
            onClick={() => buyPack(p.credits)}
            disabled={sending}
            style={{
              ...panelButtonStyle({ enabled: !sending, filled: true }),
              flex: 1,
              padding: "10px 4px",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: 2,
            }}
          >
            <span style={{ color: CYAN, fontWeight: 700, fontSize: "0.95rem" }}>+{p.credits}</span>
          </button>
        ))}
      </div>

      {/* Invite friends. Sits directly above the packs on purpose: it is the earn path
          for the same currency. Not gated on `verified` — anybody may share a link and
          anybody may be paid for it (mirrors the server's `ensure_referral_code`). */}
      <SectionLabel style={{ marginTop: 4, marginBottom: 0 }}>{t("skins.inviteFriends")}</SectionLabel>
      <div style={{ color: TEXT_DIM, fontSize: "0.7rem" }}>{t("skins.referralLine", REFERRAL_REWARD_CREDITS, REFERRAL_QUALIFY_TOTAL_ENERGY)}</div>
      <div style={{ display: "flex", gap: 6 }}>
        <input
          readOnly
          value={inviteLink}
          onFocus={(e) => e.currentTarget.select()}
          placeholder={t("skins.generatingLink")}
          style={{
            ...panelInputStyle,
            flex: 1,
            minWidth: 0,
            fontSize: "0.72rem",
            padding: "8px 10px",
            color: inviteLink ? TEXT_STRONG : TEXT_FAINT,
          }}
        />
        <button
          onClick={copyInviteLink}
          disabled={!inviteLink}
          style={{
            ...panelButtonStyle({ enabled: !!inviteLink, filled: !!inviteLink }),
            padding: "8px 12px",
            whiteSpace: "nowrap",
          }}
        >
          {copied ? t("skins.copied") : t("skins.copy")}
        </button>
      </div>
      <div style={{ color: TEXT_DIM, fontSize: "0.7rem" }}>
        {inviteCounts.invited === 0
          ? t("skins.noInvites")
          : t("skins.inviteStats", inviteCounts.invited, inviteCounts.rewarded, inviteCounts.creditsEarned)}
      </div>

      {/* Color */}
      <SectionLabel style={{ marginTop: 4, marginBottom: 0 }}>{t("skins.colour")}</SectionLabel>
      <input
        type="range"
        min={0}
        max={359}
        value={previewHue}
        onChange={(e) => setPreviewHue(parseInt(e.target.value, 10))}
        style={{
          width: "100%",
          borderRadius: 999,
          background:
            "linear-gradient(90deg, hsl(0, 100%, 50%) 0%, hsl(60, 100%, 50%) 16.6%, hsl(120, 100%, 50%) 33.3%, hsl(180, 100%, 50%) 50%, hsl(240, 100%, 50%) 66.6%, hsl(300, 100%, 50%) 83.3%, hsl(360, 100%, 50%) 100%)",
          WebkitAppearance: "none",
          appearance: "none",
          height: 12,
          cursor: "pointer",
        }}
        aria-label={t("skins.colourHue")}
      />
      <button
        disabled={!colorChanged || credits < SET_COLOR_COST_CREDITS}
        onClick={() =>
          setPendingSpend({
            title: t("skins.applyColour"),
            detail: t("skins.spendDetail", SET_COLOR_COST_CREDITS, credits, credits - SET_COLOR_COST_CREDITS),
            run: () => conn.reducers.setColor({ hue: previewHue }),
          })
        }
        style={panelButtonStyle({
          enabled: colorChanged && credits >= SET_COLOR_COST_CREDITS,
          size: "lg",
          block: true,
        })}
      >
        {t("skins.applyColourFor", SET_COLOR_COST_CREDITS)}
      </button>

      {/* Skins */}
      <SectionLabel style={{ marginTop: 4, marginBottom: 0 }}>{t("skins.skins")}</SectionLabel>
      <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
        {ANIMATIONS.map((a) => {
          const owned = ownedSkins.has(a.id);
          const equipped = player?.animation === a.id;
          const price = skinPrice(a.id);
          return (
            <PanelBox
              key={a.id}
              onClick={() => setPreviewSkin(a.id)}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 8,
                padding: "8px 10px",
                background: previewSkin === a.id ? PANEL_TINT : PANEL_BG,
                borderColor: previewSkin === a.id ? CYAN : PANEL_BORDER,
                cursor: "pointer",
              }}
            >
              <div style={{ flex: 1, color: TEXT_STRONG, fontSize: "0.82rem" }}>{a.label}</div>
              {owned ? (
                <button
                  disabled={equipped}
                  onClick={(e) => {
                    e.stopPropagation();
                    conn.reducers.setAnimation({ animation: a.id });
                  }}
                  style={{
                    ...panelButtonStyle({ enabled: !equipped, filled: !equipped, size: "sm" }),
                    padding: "4px 10px",
                  }}
                >
                  {equipped ? t("skins.equipped") : t("skins.equip")}
                </button>
              ) : (
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    setPendingSpend({
                      title: t("skins.buyNamed", a.label),
                      detail: t("skins.spendDetail", price, credits, credits - price),
                      run: () => conn.reducers.buySkin({ itemId: a.id }),
                    });
                  }}
                  disabled={credits < price}
                  style={{
                    ...panelButtonStyle({
                      tone: "gold",
                      enabled: credits >= price,
                      filled: credits >= price,
                      size: "sm",
                    }),
                    padding: "4px 10px",
                    whiteSpace: "nowrap",
                  }}
                >{t("skins.buyFor", price)}</button>
              )}
            </PanelBox>
          );
        })}
      </div>

      {/* Particle effects: layered on top of whichever skin is equipped above. */}
      <SectionLabel style={{ marginTop: 4, marginBottom: 0 }}>{t("skins.particleEffects")}</SectionLabel>
      <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
        {PARTICLE_EFFECTS.map((eff) => {
          const owned = ownedEffects.has(eff.id);
          const equipped = player?.particleEffect === eff.id;
          const price = particleEffectPrice(eff.id);
          return (
            <PanelBox
              key={eff.id}
              onClick={() => setPreviewEffect(eff.id)}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 8,
                padding: "8px 10px",
                background: previewEffect === eff.id ? PANEL_TINT : PANEL_BG,
                borderColor: previewEffect === eff.id ? CYAN : PANEL_BORDER,
                cursor: "pointer",
              }}
            >
              <div style={{ flex: 1, color: TEXT_STRONG, fontSize: "0.82rem" }}>{eff.label}</div>
              {owned ? (
                <button
                  disabled={equipped}
                  onClick={(e) => {
                    e.stopPropagation();
                    conn.reducers.setParticleEffect({ particleEffect: eff.id });
                  }}
                  style={{
                    ...panelButtonStyle({ enabled: !equipped, filled: !equipped, size: "sm" }),
                    padding: "4px 10px",
                  }}
                >
                  {equipped ? t("skins.equipped") : t("skins.equip")}
                </button>
              ) : (
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    setPendingSpend({
                      title: t("skins.buyNamed", eff.label),
                      detail: t("skins.spendDetail", price, credits, credits - price),
                      run: () => conn.reducers.buyParticleEffect({ itemId: eff.id }),
                    });
                  }}
                  disabled={credits < price}
                  style={{
                    ...panelButtonStyle({
                      tone: "gold",
                      enabled: credits >= price,
                      filled: credits >= price,
                      size: "sm",
                    }),
                    padding: "4px 10px",
                    whiteSpace: "nowrap",
                  }}
                >{t("skins.buyFor", price)}</button>
              )}
            </PanelBox>
          );
        })}
      </div>

      <ConfirmDialog
        open={pendingSpend !== null}
        title={pendingSpend?.title ?? ""}
        detail={pendingSpend?.detail}
        onConfirm={() => {
          pendingSpend?.run();
          setPendingSpend(null);
        }}
        onCancel={() => setPendingSpend(null)}
      />
    </SidePanel>
  );
}
