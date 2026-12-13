import { Fragment, useMemo } from 'react'
import { TeamAvatar } from './TeamAvatar'
import { ClickableTeamName, useTeamDetailOverlayOptional } from './TeamDetailOverlay.jsx'
import { buildBonusStandings } from './bonusStandings.js'
import { isMyClub } from './myClub.js'
import { firstWord } from './teamNameUtils.js'
import { useMobileNarrowViewport } from './usePortraitMobile'

const COLS = 11

/**
 * Standings row. A tap anywhere opens that club, same as the league table.
 */
function BonusRow({ leagueEntryId, className, children }) {
  const overlay = useTeamDetailOverlayOptional()
  const open = () => {
    if (leagueEntryId == null) return
    overlay?.openTeamDetail(leagueEntryId)
  }
  return (
    <tr
      className={className || undefined}
      onClick={open}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          open()
        }
      }}
      tabIndex={0}
    >
      {children}
    </tr>
  )
}

function signed(n) {
  const v = Number(n) || 0
  if (v > 0) return `+${v}`
  return String(v)
}

function BonusCount({ value, title }) {
  const n = Number(value) || 0
  const tone =
    n > 0 ? ' standings-bonus__n--up' : n < 0 ? ' standings-bonus__n--down' : ' standings-bonus__n--zero'
  return (
    <td className={`col-num tabular standings-bonus__n${tone}`} title={title}>
      {signed(n)}
    </td>
  )
}

function RankDelta({ n }) {
  const v = Number(n) || 0
  if (v === 0) {
    return (
      <td className="col-num tabular standings-bonus__n standings-bonus__n--zero" title="Same place as the league table">
        –
      </td>
    )
  }
  const up = v > 0
  const places = Math.abs(v)
  const word = places === 1 ? 'place' : 'places'
  return (
    <td className="col-num tabular">
      <span
        className={
          'live-standings-move ' +
          (up ? 'live-standings-move--up' : 'live-standings-move--down')
        }
        title={up ? `Up ${places} ${word} on the league table` : `Down ${places} ${word} on the league table`}
      >
        {up ? `+${places}` : `-${places}`}
      </span>
    </td>
  )
}

/**
 * Alternative league table: head-to-head points plus the bonus rules.
 * The league table itself is left alone.
 *
 * @param {object} props
 * @param {object[]} props.matches
 * @param {object[]} props.tableRows
 * @param {object[]} props.leagueEntries
 * @param {Record<string, string>} props.teamLogoMap
 * @param {Record<number, number>} props.kitIndexByEntry
 * @param {number | null} props.myClubId
 * @param {string} props.colorTheme
 */
export function StandingsBonusView({
  matches = [],
  tableRows = [],
  leagueEntries = [],
  teamLogoMap = {},
  kitIndexByEntry = {},
  myClubId = null,
  colorTheme = 'dark',
}) {
  const narrow = useMobileNarrowViewport()
  const managerById = useMemo(() => {
    const map = new Map()
    for (const row of tableRows || []) {
      const id = Number(row?.league_entry)
      if (Number.isFinite(id) && row?.manager) map.set(id, row.manager)
    }
    return map
  }, [tableRows])
  const report = useMemo(
    () =>
      buildBonusStandings({
        matches,
        entries: leagueEntries,
        standings: tableRows,
      }),
    [matches, leagueEntries, tableRows],
  )
  const rows = report.rows
  const ready = report.completedGameweeks.length > 0 && rows.length > 0

  return (
    <section className="tile tile--standings tile--standings-c" aria-label="Bonus standings">
      <p className="standings-bonus__note">
        Finished gameweeks only. +1 highest score (ties share it), +1 over 65, +1 Heroes Defeat, −1 Villains Victory, −1 under 22.
      </p>
      {!ready ? (
        <p className="muted standings-bonus__empty">No finished gameweeks yet.</p>
      ) : (
        <div className="table-scroll table-scroll--standings-open">
          <table
            className="standings-table standings-table--sidebar standings-table--variant-c standings-table--bonus"
            aria-label="Standings with bonus points"
          >
            <thead>
              <tr>
                <th scope="col" className="col-rank">#</th>
                <th scope="col" className="col-team">Team</th>
                <th scope="col" className="col-num" title="League points (3 for a win, 1 for a draw)">
                  PTS
                </th>
                <th scope="col" className="col-num" title="Highest score of the gameweek. A tie gives +1 to every team on that score.">
                  High
                </th>
                <th scope="col" className="col-num" title="Scored more than 65">
                  65+
                </th>
                <th scope="col" className="col-num" title="Villains Victory. −1 for a win at 7th, or both sides of a draw at the bottom of the table.">
                  Vil
                </th>
                <th scope="col" className="col-num" title="Heroes Defeat. +1 for a loss at 2nd in the gameweek.">
                  Hero
                </th>
                <th scope="col" className="col-num" title="Scored under 22">
                  &lt;22
                </th>
                <th scope="col" className="col-num" title="Bonus points added together">
                  ±
                </th>
                <th scope="col" className="col-num col-pts" title="League points plus bonus">
                  New
                </th>
                <th scope="col" className="col-num" title="Places gained or lost against the league table">
                  Δ
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row, rowIdx) => {
                const rowClass = [
                  'standings-row--club',
                  colorTheme !== 'ceefax' && row.rank === 1
                    ? 'standings-row--leader standings-row--divider-below'
                    : '',
                  row.rank === 8 ? 'standings-row--divider-above standings-row--8th' : '',
                  isMyClub(row.leagueEntryId, myClubId) ? 'standings-row--my-club' : '',
                  colorTheme === 'ceefax'
                    ? rowIdx % 2 === 0
                      ? 'standings-row--ceefax-odd'
                      : 'standings-row--ceefax-even'
                    : '',
                ]
                  .filter(Boolean)
                  .join(' ')
                const displayName = narrow ? firstWord(row.teamName) : row.teamName
                const mgr = narrow ? '' : (managerById.get(row.leagueEntryId) ?? '')
                return (
                  <Fragment key={row.leagueEntryId}>
                    <BonusRow leagueEntryId={row.leagueEntryId} className={rowClass || undefined}>
                      <td className="col-rank">{row.rank}</td>
                      <td className="col-team">
                        <span className="team-cell">
                          <TeamAvatar
                            entryId={row.leagueEntryId}
                            name={row.teamName}
                            size="sm"
                            logoMap={teamLogoMap}
                            kitIndexByEntry={kitIndexByEntry}
                          />
                          <span className="standings-team-id">
                            <ClickableTeamName
                              leagueEntryId={row.leagueEntryId}
                              className="team-name team-name--sidebar"
                              title={row.teamName}
                            >
                              {displayName}
                            </ClickableTeamName>
                            {mgr ? <span className="standings-team-mgr">{mgr}</span> : null}
                          </span>
                        </span>
                      </td>
                      <td className="col-num tabular" title="League points">
                        {row.normalPoints}
                      </td>
                      <BonusCount value={row.high} title="Highest score of the gameweek" />
                      <BonusCount value={row.over65} title="Scored more than 65" />
                      <BonusCount value={row.villain} title="Villains Victory" />
                      <BonusCount value={row.hero} title="Heroes Defeat" />
                      <BonusCount value={row.under22} title="Scored under 22" />
                      <BonusCount value={row.bonus} title="Bonus points added together" />
                      <td className="col-num col-pts tabular" title="League points plus bonus">
                        <strong>{row.total}</strong>
                      </td>
                      <RankDelta n={row.rankChange} />
                    </BonusRow>
                    {colorTheme !== 'ceefax' && row.rank === 4 ? (
                      <tr className="standings-divider standings-divider--minnows" aria-hidden="true">
                        <td colSpan={COLS}>
                          <span className="standings-divider__label">Minnows</span>
                        </td>
                      </tr>
                    ) : null}
                  </Fragment>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}
