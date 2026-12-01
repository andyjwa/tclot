import { Fragment, useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import { TeamAvatar } from './TeamAvatar'
import { ClickableTeamName, useTeamDetailOverlayOptional } from './TeamDetailOverlay.jsx'
import { SortArrow } from './SortArrow'
import { isMyClub } from './myClub.js'
import { useMobileNarrowViewport } from './usePortraitMobile'
import { firstWord, standingsMobileTeamName } from './teamNameUtils.js'
import { buildDecemberStats } from './decemberStats.js'
import './WinDecember.css'

const HEADLINE = 'Win December, Win the League'
const SORT_KEYS = ['gf', 'ga', 'gd', 'total']

const FONT_HREF =
  'https://fonts.googleapis.com/css2?family=Mountains+of+Christmas:wght@700&display=swap'

function subscribeReducedMotion(onChange) {
  const media = window.matchMedia('(prefers-reduced-motion: reduce)')
  media.addEventListener('change', onChange)
  return () => media.removeEventListener('change', onChange)
}

function reducedMotionSnapshot() {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

function usePrefersReducedMotion() {
  return useSyncExternalStore(subscribeReducedMotion, reducedMotionSnapshot, () => false)
}

function ensureDecemberFont() {
  if (typeof document === 'undefined') return
  if (document.head.querySelector('link[data-win-december-font]')) return
  const link = document.createElement('link')
  link.rel = 'stylesheet'
  link.href = FONT_HREF
  link.dataset.winDecemberFont = '1'
  document.head.appendChild(link)
}

function joinTeams(names) {
  if (!names?.length) return '—'
  if (names.length === 1) return names[0]
  if (names.length === 2) return `${names[0]} and ${names[1]}`
  return `${names.slice(0, -1).join(', ')}, and ${names[names.length - 1]}`
}

function scoreline(entry) {
  return `${entry.points}–${entry.opponentPoints} vs ${entry.opponentName} · GW ${entry.event}`
}

function FormCircles({ form }) {
  return (
    <div className="form-circles" aria-label="December form">
      {form.map((item, index) => {
        if (item == null) {
          return <span key={index} className="form-dot form-dot--empty" aria-label="No result" />
        }
        const tooltip = `GW${item.event} · ${item.scoreStr} · vs ${item.opponentName}`
        const tone = item.result === 'W' ? 'win' : item.result === 'L' ? 'loss' : 'draw'
        return (
          <span
            key={index}
            className={`form-dot form-dot--${tone}`}
            data-tooltip={tooltip}
            aria-label={tooltip}
          >
            {item.result}
          </span>
        )
      })}
    </div>
  )
}

function ClubRow({ leagueEntryId, className, children }) {
  const overlay = useTeamDetailOverlayOptional()
  const open = () => {
    if (leagueEntryId == null) return
    overlay?.openTeamDetail(leagueEntryId)
  }
  return (
    <tr
      className={className || undefined}
      onClick={open}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault()
          open()
        }
      }}
      tabIndex={0}
    >
      {children}
    </tr>
  )
}

function SortTh({ columnKey, sortState, onSort, label, title, className }) {
  const isPts = columnKey === 'total'
  const active = sortState?.key === columnKey
  const dir = active ? sortState.dir : null
  const ptsLeagueDefault = isPts && sortState === null
  const ariaSort = ptsLeagueDefault
    ? 'descending'
    : active
      ? dir === 'asc'
        ? 'ascending'
        : 'descending'
      : undefined
  return (
    <th scope="col" className={className} title={title}>
      <button
        type="button"
        className="standings-sort-btn"
        onClick={() => onSort(columnKey)}
        aria-sort={ariaSort}
        aria-label={active ? `${label}, sorted ${dir === 'desc' ? 'high to low' : 'low to high'}` : `Sort by ${label}`}
      >
        <span className="standings-sort-btn__label">{label}</span>
        <SortArrow active={active} dir={dir} leagueDefaultDesc={ptsLeagueDefault} />
      </button>
    </th>
  )
}

function ceefaxZebra(rowIdx, colorTheme) {
  if (colorTheme !== 'ceefax') return ''
  return rowIdx % 2 === 0 ? 'standings-row--ceefax-odd' : 'standings-row--ceefax-even'
}

function moveList(moves) {
  return moves
    .map((move) => {
      const kind = move.kind === 'f' ? 'free agent' : 'waiver'
      return `${move.name} (GW ${move.gw}, ${kind})`
    })
    .join(', ')
}

function WinDecemberHero({ gwLabel }) {
  const reduce = usePrefersReducedMotion()
  useEffect(() => {
    ensureDecemberFont()
  }, [])
  return (
    <header className={'win-december-hero' + (reduce ? '' : ' is-writing')}>
      <p className="win-december-hero__kicker">Win December</p>
      <h2 className="win-december-hero__title">
        <span className="visually-hidden">{HEADLINE}</span>
        <span className="win-december-hero__script" aria-hidden="true">
          {reduce
            ? HEADLINE
            : HEADLINE.split('').map((char, index) => (
                <span
                  key={`${char}-${index}`}
                  className="win-december-hero__ch"
                  style={{ animationDelay: `${index * 48}ms` }}
                >
                  {char}
                </span>
              ))}
        </span>
      </h2>
      <svg
        className="win-december-hero__swoosh"
        viewBox="0 0 240 12"
        aria-hidden="true"
        focusable="false"
      >
        <path
          d="M2 8 C 28 3, 52 11, 88 6 S 150 2, 238 7"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          pathLength="1"
        />
      </svg>
      <p className="win-december-hero__window">
        {gwLabel
          ? `December gameweeks, from match dates in Toronto · ${gwLabel}`
          : 'December gameweeks, from match dates in Toronto'}
      </p>
    </header>
  )
}

function HighlightCard({ label, value, detail }) {
  return (
    <article className="win-december-highlight">
      <h3 className="standings-stats-eyebrow">{label}</h3>
      <p className="win-december-highlight__value">{value}</p>
      {detail ? <p className="win-december-highlight__detail">{detail}</p> : null}
    </article>
  )
}

/**
 * Standings → Win December. The tab is available all season. The hero
 * uses the Christmas script face; the coat itself stays on the existing
 * festive switch.
 *
 * @param {object} props
 * @param {object[]} props.matches
 * @param {object[] | object | null} props.fixtures
 * @param {object[] | null} props.events
 * @param {object[]} props.waiverRows
 * @param {object[]} props.teams
 * @param {Record<string, string>} props.teamLogoMap
 * @param {Record<number, number>} props.kitIndexByEntry
 * @param {string} props.colorTheme
 * @param {number | null} props.myClubId
 */
export function WinDecemberView({
  matches = [],
  fixtures = [],
  events = [],
  waiverRows = [],
  teams = [],
  teamLogoMap = {},
  kitIndexByEntry = {},
  colorTheme = 'light',
  myClubId = null,
}) {
  const isMobile = useMobileNarrowViewport()
  const [sortState, setSortState] = useState(null)
  const stats = useMemo(
    () => buildDecemberStats({ matches, fixtures, events, waiverRows, teams }),
    [matches, fixtures, events, waiverRows, teams],
  )

  const orderedRows = useMemo(() => {
    if (isMobile || !sortState) return stats.rows
    const { key, dir } = sortState
    const out = [...stats.rows]
    out.sort((a, b) => {
      const cmp = dir === 'desc' ? Number(b[key]) - Number(a[key]) : Number(a[key]) - Number(b[key])
      if (cmp !== 0) return cmp
      return a.rank - b.rank
    })
    return out
  }, [isMobile, sortState, stats.rows])

  const onSort = (columnKey) => {
    if (!SORT_KEYS.includes(columnKey)) return
    setSortState((prev) => {
      if (prev?.key === columnKey) {
        return { key: columnKey, dir: prev.dir === 'desc' ? 'asc' : 'desc' }
      }
      return { key: columnKey, dir: 'desc' }
    })
  }

  const displayName = (name) => {
    if (colorTheme === 'ceefax') return firstWord(name)
    if (isMobile) return standingsMobileTeamName(name)
    return name
  }

  const { highlights } = stats
  const high = highlights.highestScore
  const win = highlights.biggestWin
  const grinch = highlights.grinch

  return (
    <div className="win-december">
      <WinDecemberHero gwLabel={stats.gwLabel} />

      {stats.finishedCount === 0 ? (
        <p className="win-december-empty" role="status">
          {stats.kickedOff
            ? 'December is underway. The table fills in once each gameweek is final.'
            : "December fixtures haven't kicked off yet."}
        </p>
      ) : null}

      <section className="tile tile--standings tile--standings-c" aria-label="December league table">
        {isMobile ? (
          <div className="table-scroll table-scroll--standings-open">
            <table
              className="standings-table standings-table--variant-c standings-table--variant-c-mobile"
              aria-label="December standings"
            >
              <thead>
                <tr>
                  <th scope="col" className="col-rank">#</th>
                  <th scope="col" className="col-team">Team</th>
                  <th scope="col" className="col-num col-for">For</th>
                  <th scope="col" className="col-num col-pts">PTS</th>
                  <th scope="col" className="col-form">Form</th>
                  <th scope="col" className="col-next">Nxt</th>
                </tr>
              </thead>
              <tbody>
                {orderedRows.map((row, rowIdx) => (
                  <Fragment key={row.league_entry}>
                    <DecemberRow
                      row={row}
                      rowIdx={rowIdx}
                      colorTheme={colorTheme}
                      myClubId={myClubId}
                      displayName={displayName}
                      teamLogoMap={teamLogoMap}
                      kitIndexByEntry={kitIndexByEntry}
                      mobile
                    />
                    {colorTheme !== 'ceefax' && row.rank === 4 ? (
                      <tr className="standings-divider standings-divider--minnows" aria-hidden="true">
                        <td colSpan={6}>
                          <span className="standings-divider__label">Minnows</span>
                        </td>
                      </tr>
                    ) : null}
                  </Fragment>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="table-scroll table-scroll--standings-open">
            <table className="standings-table standings-table--sidebar standings-table--variant-c">
              <thead>
                <tr>
                  <th className="col-rank">#</th>
                  <th className="col-team">Team</th>
                  <th className="col-num col-pl">PL</th>
                  <th className="col-num col-wdl">W</th>
                  <th className="col-num col-wdl">D</th>
                  <th className="col-num col-wdl">L</th>
                  <SortTh
                    columnKey="gf"
                    sortState={sortState}
                    onSort={onSort}
                    label="For"
                    title="Points scored in December gameweeks"
                    className="col-num col-for"
                  />
                  <SortTh
                    columnKey="ga"
                    sortState={sortState}
                    onSort={onSort}
                    label="Faced"
                    title="Points conceded in December gameweeks"
                    className="col-num col-faced"
                  />
                  <SortTh
                    columnKey="gd"
                    sortState={sortState}
                    onSort={onSort}
                    label="GD"
                    title="December points scored minus points conceded"
                    className="col-num col-gd"
                  />
                  <SortTh
                    columnKey="total"
                    sortState={sortState}
                    onSort={onSort}
                    label="PTS"
                    title="December league points (3 / 1 / 0)"
                    className="col-num col-pts"
                  />
                  <th className="col-form" title="Last December results">
                    Form
                  </th>
                  <th className="col-next">Nxt</th>
                </tr>
              </thead>
              <tbody>
                {orderedRows.map((row, rowIdx) => (
                  <Fragment key={row.league_entry}>
                    <DecemberRow
                      row={row}
                      rowIdx={rowIdx}
                      colorTheme={colorTheme}
                      myClubId={myClubId}
                      displayName={displayName}
                      teamLogoMap={teamLogoMap}
                      kitIndexByEntry={kitIndexByEntry}
                    />
                    {colorTheme !== 'ceefax' && row.rank === 4 ? (
                      <tr className="standings-divider standings-divider--minnows" aria-hidden="true">
                        <td colSpan={12}>
                          <span className="standings-divider__label">Minnows</span>
                        </td>
                      </tr>
                    ) : null}
                  </Fragment>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="standings-stats__section" aria-labelledby="win-december-records">
        <h3 id="win-december-records" className="standings-stats-eyebrow">
          December records
        </h3>
        <table className="win-december-mini">
          <thead>
            <tr>
              <th scope="col">Team</th>
              <th scope="col">W</th>
              <th scope="col">D</th>
              <th scope="col">L</th>
            </tr>
          </thead>
          <tbody>
            {stats.rows.map((row) => (
              <tr key={row.league_entry}>
                <td>
                  <span className="win-december-mini__team">
                    <TeamAvatar
                      entryId={row.league_entry}
                      name={row.teamName}
                      size="sm"
                      logoMap={teamLogoMap}
                      kitIndexByEntry={kitIndexByEntry}
                    />
                    <ClickableTeamName
                      leagueEntryId={row.league_entry}
                      className="team-name"
                      title={row.teamName}
                    >
                      {displayName(row.teamName)}
                    </ClickableTeamName>
                  </span>
                </td>
                <td className="win-december-mini__num">{row.matches_won}</td>
                <td className="win-december-mini__num">{row.matches_drawn}</td>
                <td className="win-december-mini__num">{row.matches_lost}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="standings-stats__section" aria-labelledby="win-december-waivers">
        <h3 id="win-december-waivers" className="standings-stats-eyebrow">
          December waivers
        </h3>
        <p className="standings-stats-hint">
          Players added and dropped on waiver and free-agent moves in December gameweeks.
        </p>
        {stats.rows.every((row) => row.addedCount === 0 && row.droppedCount === 0) ? (
          <p className="win-december-note">No December waivers yet.</p>
        ) : null}
        <table className="win-december-mini">
          <thead>
            <tr>
              <th scope="col">Team</th>
              <th scope="col">Added</th>
              <th scope="col">Dropped</th>
            </tr>
          </thead>
          <tbody>
            {stats.rows.map((row) => (
              <Fragment key={row.league_entry}>
                <tr>
                  <td>
                    <span className="win-december-mini__team">
                      <TeamAvatar
                        entryId={row.league_entry}
                        name={row.teamName}
                        size="sm"
                        logoMap={teamLogoMap}
                        kitIndexByEntry={kitIndexByEntry}
                      />
                      <ClickableTeamName
                        leagueEntryId={row.league_entry}
                        className="team-name"
                        title={row.teamName}
                      >
                        {displayName(row.teamName)}
                      </ClickableTeamName>
                    </span>
                  </td>
                  <td className="win-december-mini__num">{row.addedCount}</td>
                  <td className="win-december-mini__num">{row.droppedCount}</td>
                </tr>
                {row.addedCount > 0 || row.droppedCount > 0 ? (
                  <tr>
                    <td colSpan={3}>
                      <div className="win-december-waivers__moves">
                        {row.addedCount > 0 ? (
                          <p>
                            <span className="win-december-waivers__label">Added </span>
                            {moveList(row.added)}
                          </p>
                        ) : null}
                        {row.droppedCount > 0 ? (
                          <p>
                            <span className="win-december-waivers__label">Dropped </span>
                            {moveList(row.dropped)}
                          </p>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                ) : null}
              </Fragment>
            ))}
          </tbody>
        </table>
      </section>

      <section aria-labelledby="win-december-extras">
        <h3 id="win-december-extras" className="standings-stats-eyebrow">
          December extras
        </h3>
        <div className="win-december-highlights">
          <HighlightCard
            label="Highest gameweek score"
            value={high ? String(high.points) : '—'}
            detail={high ? high.entries.map(scoreline).join(' · ') : null}
          />
          <HighlightCard
            label="Biggest win"
            value={win ? `${win.margin}` : '—'}
            detail={
              win
                ? win.entries
                    .map(
                      (entry) =>
                        `${entry.teamName} beat ${entry.opponentName} ${entry.points}–${entry.opponentPoints} · GW ${entry.event}`,
                    )
                    .join(' · ')
                : null
            }
          />
          <HighlightCard
            label="Longest win streak"
            value={highlights.longestWinStreak ? String(highlights.longestWinStreak.length) : '—'}
            detail={highlights.longestWinStreak ? joinTeams(highlights.longestWinStreak.teams) : null}
          />
          <HighlightCard
            label="Longest unbeaten run"
            value={highlights.longestUnbeaten ? String(highlights.longestUnbeaten.length) : '—'}
            detail={highlights.longestUnbeaten ? joinTeams(highlights.longestUnbeaten.teams) : null}
          />
          <HighlightCard
            label="Most December points"
            value={highlights.mostPoints ? String(highlights.mostPoints.points) : '—'}
            detail={
              highlights.mostPoints
                ? `${joinTeams(highlights.mostPoints.teams)} · H2H points scored`
                : null
            }
          />
          <HighlightCard
            label="December Grinch"
            value={grinch ? joinTeams(grinch.teams) : '—'}
            detail={
              grinch
                ? `${grinch.losses} ${grinch.losses === 1 ? 'loss' : 'losses'} · ${grinch.pointsFor} points · worst game ${grinch.lowestScore}`
                : null
            }
          />
        </div>
      </section>
    </div>
  )
}

function DecemberRow({
  row,
  rowIdx,
  colorTheme,
  myClubId,
  displayName,
  teamLogoMap,
  kitIndexByEntry,
  mobile = false,
}) {
  const rowClass = [
    'standings-row--club',
    colorTheme !== 'ceefax' && row.rank === 1 ? 'standings-row--leader standings-row--divider-below' : '',
    row.rank === 8 ? 'standings-row--divider-above standings-row--8th' : '',
    isMyClub(row.league_entry, myClubId) ? 'standings-row--my-club' : '',
    ceefaxZebra(rowIdx, colorTheme),
  ]
    .filter(Boolean)
    .join(' ')
  return (
    <ClubRow leagueEntryId={row.league_entry} className={rowClass || undefined}>
      <td className="col-rank">{row.rank}</td>
      <td className="col-team">
        <span className="team-cell">
          <TeamAvatar
            entryId={row.league_entry}
            name={row.teamName}
            size="sm"
            logoMap={teamLogoMap}
            kitIndexByEntry={kitIndexByEntry}
          />
          <span className="standings-team-id">
            <ClickableTeamName
              leagueEntryId={row.league_entry}
              className="team-name team-name--sidebar"
              title={row.teamName}
            >
              {displayName(row.teamName)}
            </ClickableTeamName>
            {!mobile && row.manager ? (
              <span className="standings-team-mgr">{row.manager}</span>
            ) : null}
          </span>
        </span>
      </td>
      {mobile ? null : <td className="col-num col-pl">{row.pl}</td>}
      {mobile ? null : <td className="col-num col-wdl">{row.matches_won}</td>}
      {mobile ? null : <td className="col-num col-wdl">{row.matches_drawn}</td>}
      {mobile ? null : <td className="col-num col-wdl">{row.matches_lost}</td>}
      <td className="col-num col-for tabular" title="Points scored in December">
        {row.gf}
      </td>
      {mobile ? null : <td className="col-num col-faced tabular">{row.ga}</td>}
      {mobile ? null : (
        <td className="col-num col-gd tabular">{row.gd > 0 ? `+${row.gd}` : row.gd}</td>
      )}
      <td className="col-num col-pts tabular">
        <strong>{row.total}</strong>
      </td>
      <td className="col-form">
        <FormCircles form={row.form} />
      </td>
      <td className="col-next">
        {row.next ? (
          <TeamAvatar
            entryId={row.next.id}
            name={row.next.name}
            size="sm"
            logoMap={teamLogoMap}
            kitIndexByEntry={kitIndexByEntry}
          />
        ) : (
          <span className="muted">—</span>
        )}
      </td>
    </ClubRow>
  )
}
