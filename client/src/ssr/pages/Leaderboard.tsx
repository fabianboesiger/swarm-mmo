// The /leaderboard body. Ranking happens in ../../leaderboard (pure, shared with the
// in-game panel); this only renders the result.
import { renderDocument } from "../components/Document.js";
import { PlayLink } from "../components/blocks.js";
import { Raw } from "../components/Raw.js";
import { CONTENT } from "../content/index.js";
import { MESSAGES } from "../i18n/messages.js";
import { bcp47, type Locale } from "../i18n/locales.js";

export interface LeaderboardPlayer {
  username: string;
  energy: number;
  clanName: string | null;
}

export interface LeaderboardClan {
  name: string;
  members: number;
  energy: number;
}

export function renderLeaderboard(
  locale: Locale,
  players: LeaderboardPlayer[],
  clans: LeaderboardClan[],
  updating = false,
): string {
  const c = CONTENT[locale].leaderboard;
  const t = MESSAGES[locale].leaderboard;
  // Grouping follows the page's language, not the server's or the reader's browser.
  const n = (value: number) => value.toLocaleString(bcp47(locale));
  return renderDocument({
    locale,
    id: { kind: "leaderboard" },
    title: c.title,
    description: c.description,
    children: (
      <>
        <h1>{c.heading}</h1>
        <p class="lead">{c.lead}</p>
        <p>{c.introHtml}</p>
        <p>
          <PlayLink variant="cta" placement="leaderboard" />
        </p>
        {updating && <p class="muted">{t.updating}</p>}
        <h2>{c.playersHeading}</h2>
        <table>
          <thead>
            <tr>
              <th class="rank">{t.rank}</th>
              <th>{t.player}</th>
              <th class="num">{t.energy}</th>
            </tr>
          </thead>
          <tbody>
            {players.length === 0 ? (
              <tr>
                <td colspan={3} class="muted">
                  {t.noPlayers}
                </td>
              </tr>
            ) : (
              players.map((p, i) => (
                <tr key={p.username}>
                  <td class="rank">{i + 1}</td>
                  <td>
                    {p.clanName ? <span class="muted">[{p.clanName}]</span> : null}
                    {p.clanName ? " " : null}
                    {p.username}
                  </td>
                  <td class="num">{n(p.energy)}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
        <h2>{c.clansHeading}</h2>
        <table>
          <thead>
            <tr>
              <th class="rank">{t.rank}</th>
              <th>{t.clan}</th>
              <th class="num">{t.members}</th>
              <th class="num">{t.energy}</th>
            </tr>
          </thead>
          <tbody>
            {clans.length === 0 ? (
              <tr>
                <td colspan={4} class="muted">
                  {t.noClans}
                </td>
              </tr>
            ) : (
              clans.map((c, i) => (
                <tr key={c.name}>
                  <td class="rank">{i + 1}</td>
                  <td>{c.name}</td>
                  <td class="num">{n(c.members)}</td>
                  <td class="num">{n(c.energy)}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
        <Raw as="p" class="muted" html={c.outroHtml} />
      </>
    ),
  });
}
