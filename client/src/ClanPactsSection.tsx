import { useEffect, useMemo, useState } from "react";
import { useT } from "./i18n";
import type { DbConnection } from "./generated";
import ConfirmDialog from "./ConfirmDialog";
import { reportOutcome } from "./reportOutcome";
import { isSubmitEnter } from "./submitKey";
import { CLAN_NAP_NOTICE_HOURS, MAX_CLAN_NAME_LENGTH } from "./constants";
import { SectionLabel, panelButtonStyle, panelInputStyle, TONE_DANGER } from "./PanelUI";
import { useDbChange } from "./useDbChange";
import { serverNow } from "./serverClock";
import { pactFacts, pactViews, refusedForAttackInFlight, type PactView } from "./nap";
import { FS, ROW_ACTIVE, TEXT_MUTED, TEXT_STRONG } from "./theme";

interface Props {
  conn: DbConnection;
  myClanId: bigint;
  /** The owner or a leader: only they can offer, accept, decline or cancel pacts. */
  canManage: boolean;
}

/** The clan panel's list of non-aggression pacts, and for managers the form to offer one. */
export default function ClanPactsSection({ conn, myClanId, canManage }: Props) {
  const t = useT();
  const [clanName, setClanName] = useState("");
  const [error, setError] = useState("");
  const [cancelling, setCancelling] = useState<PactView | null>(null);
  const dbVersion = useDbChange([conn.db.clan_nap, conn.db.clan2]);
  // No row changes while a cancelled pact runs down, so the hours need a clock of their own.
  const [minute, setMinute] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setMinute((m) => m + 1), 60_000);
    return () => clearInterval(timer);
  }, []);

  const pacts = useMemo(
    () =>
      pactViews(
        [...conn.db.clan_nap.iter()].map((r) => ({
          ...pactFacts(r),
          napId: r.napId,
          nameA: r.nameA,
          nameB: r.nameB,
          offeredByClan: r.offeredByClan,
        })),
        myClanId,
        serverNow(),
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [conn, myClanId, dbVersion, minute],
  );

  const refused = (fail: string) => ({
    fail,
    failFor: (err: unknown) => (refusedForAttackInFlight(err) ? t("fail.pactAttackInFlight") : undefined),
  });
  const offer = (otherClanId: bigint, onOk?: () => void) =>
    void reportOutcome(conn.reducers.offerClanNap({ otherClanId }), { ...refused(t("fail.pactOffer")), onOk });
  const accept = (napId: bigint) =>
    void reportOutcome(conn.reducers.acceptClanNap({ napId }), refused(t("fail.pactAccept")));
  const cancel = (napId: bigint) =>
    void reportOutcome(conn.reducers.cancelClanNap({ napId }), { fail: t("fail.pactCancel") });

  const handleOffer = () => {
    setError("");
    const name = clanName.trim().toLowerCase();
    if (!name) return;
    const clan = [...conn.db.clan2.iter()].find((c) => c.name.toLowerCase() === name);
    if (!clan) {
      setError(t("clan.error.clanNotFound"));
      return;
    }
    if (clan.clanId === myClanId) {
      setError(t("clan.error.ownClan"));
      return;
    }
    offer(clan.clanId, () => setClanName(""));
  };

  const status = (p: PactView): string => {
    switch (p.state) {
      case "offeredByUs": return t("clan.pact.offeredByUs");
      case "offeredToUs": return t("clan.pact.offeredToUs");
      case "inForce": return t("clan.pact.inForce");
      case "ending": return t("clan.pact.ending", p.hoursLeft);
      case "renewalByUs": return t("clan.pact.renewalByUs", p.hoursLeft);
      case "renewalToUs": return t("clan.pact.renewalToUs", p.hoursLeft);
    }
  };

  const small = (tone?: "success" | "danger" | "info") => panelButtonStyle({ tone, size: "sm" });

  return (
    <>
      <SectionLabel style={{ marginTop: 4, marginBottom: 0 }}>{t("clan.pacts")}</SectionLabel>
      <div data-testid="clan-pacts" style={{ display: "flex", flexDirection: "column", gap: 4 }}>
        {pacts.length === 0 && <div style={{ color: TEXT_MUTED, fontSize: FS.xs }}>{t("clan.pactsEmpty")}</div>}
        {pacts.map((p) => (
          <div
            key={p.napId.toString()}
            data-testid="clan-pact-row"
            data-state={p.state}
            style={{ display: "flex", alignItems: "center", gap: 6, padding: "4px 6px", borderRadius: 3, background: ROW_ACTIVE }}
          >
            <div style={{ flex: 1, minWidth: 0 }}>
              <div data-user-content style={{ color: TEXT_STRONG, fontSize: FS.sm }}>{p.otherName || t("clan.unknownClan")}</div>
              <div style={{ color: TEXT_MUTED, fontSize: FS.xs }}>{status(p)}</div>
            </div>
            {canManage && (p.state === "offeredToUs" || p.state === "renewalToUs") && (
              <>
                <button data-testid="clan-pact-accept" onClick={() => accept(p.napId)} style={small("success")}>{t("clan.pactAccept")}</button>
                <button onClick={() => cancel(p.napId)} style={small("danger")}>{t("clan.pactDecline")}</button>
              </>
            )}
            {canManage && (p.state === "offeredByUs" || p.state === "renewalByUs") && (
              <button onClick={() => cancel(p.napId)} style={small("danger")}>{t("clan.pactWithdraw")}</button>
            )}
            {canManage && p.state === "inForce" && (
              <button data-testid="clan-pact-cancel" onClick={() => setCancelling(p)} style={small("danger")}>{t("clan.pactCancel")}</button>
            )}
            {canManage && p.state === "ending" && conn.db.clan2.clanId.find(p.otherClanId) && (
              <button onClick={() => offer(p.otherClanId)} style={small("info")}>{t("clan.pactRenew")}</button>
            )}
          </div>
        ))}
      </div>
      {canManage && (
        <div style={{ display: "flex", gap: 6 }}>
          <input
            type="text"
            data-testid="clan-pact-input"
            value={clanName}
            onChange={(e) => setClanName(e.target.value)}
            onKeyDown={(e) => isSubmitEnter(e) && handleOffer()}
            placeholder={t("clan.pactClanPlaceholder")}
            maxLength={MAX_CLAN_NAME_LENGTH}
            style={{ ...panelInputStyle, fontSize: FS.sm, padding: "6px 10px", flex: 1 }}
          />
          <button data-testid="clan-pact-offer" onClick={handleOffer} style={panelButtonStyle({})}>{t("clan.pactOffer")}</button>
        </div>
      )}
      {error && <div style={{ color: TONE_DANGER, fontSize: FS.xs }}>{error}</div>}
      <ConfirmDialog
        open={cancelling !== null}
        title={t("confirm.pactCancelTitle", cancelling?.otherName ?? "")}
        detail={t("confirm.pactCancelDetail", CLAN_NAP_NOTICE_HOURS)}
        confirmLabel={t("clan.pactCancel")}
        onConfirm={() => {
          if (cancelling) cancel(cancelling.napId);
          setCancelling(null);
        }}
        onCancel={() => setCancelling(null)}
      />
    </>
  );
}
