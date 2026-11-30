import { useCallback, useMemo, useState } from 'react'
import { TeamAvatar } from './TeamAvatar'
import {
  buildTeamScheduleRows,
  filterScheduleGroupsByType,
  filterScheduleTeamRowsByType,
  groupScheduleByGw,
  orderScheduleGwGroups,
  orderScheduleTeamRows,
  SCHEDULE_MATCH_TYPES,
  summarizeTeamSchedule,
} from './standingsScheduleDerivations'
import { CompactSelectPill } from './CompactSelectPill.jsx'
import { LiveExpandedFixture } from './LiveExpandedFixture.jsx'
import {
  useHistoricGwFixtureSquads,
  useScheduleMottyByGw,
} from './useHistoricGwFixtureSquads.js'
import { useNarrowViewport } from './usePortraitMobile.js'
import { ClickableTeamName } from './TeamDetailOverlay.jsx'
import {
  douchebagSneakEntryIdsFromGwFixtures,
  heroDefeatEntryIdsFromGwFixtures,
  villainVictoryEntryIdsFromGwFixtures,
} from './gwRawPointsRankSeason.js'
import { isMottyWin } from './mottyAward.js'
import { isMyClub } from './myClub.js'
import {
  matchupDouchebagSneakLine,
  matchupHeroDefeatLine,
  matchupMottyLine,
  matchupVillainVictoryLine,
} from './teamNameUtils.js'

function pad2(n) {
  const num = Number(n)
  if (!Number.isFinite(num)) return '?'
  return num < 10 ? `0${num}` : String(num)
}

/**
 * Schedule sub-tab — all-teams chronological list (GW 1–38; Results latest-first) plus a team-filtered
 * compact mode with W-L-T / Streak / Avg pts header card. See StandingsSubnav for
 * filter state ownership; this component receives state as props.
 *
 * @param {object} props
 * @param {object[]} props.matches Raw schedule matches (`details.matches`).
 * @param {{ id: number, teamName: string, manager?: string | null }[]} props.teamsForFormSelect
 * @param {{ league_entry?: number, teamName?: string, rank?: number }[]} props.tableRows
 * @param {object[]} props.leagueEntries
 * @param {Record<string, string>} props.teamLogoMap
 * @param {Record<number, number>} props.kitIndexByEntry
 * @param {'all' | number} props.teamFilter `'all'` or a `league_entry` id.
 * @param {(v: 'all' | number) => void} props.onTeamFilterChange
 * @param {'all' | 'results' | 'fixtures'} props.resultsFilter
 * @param {(v: 'all' | 'results' | 'fixtures') => void} props.onResultsFilterChange
 * @param {'all' | 'villain' | 'hero' | 'motty' | 'sneak'} props.typeFilter
 * @param {(v: 'all' | 'villain' | 'hero' | 'motty' | 'sneak') => void} props.onTypeFilterChange
 */
export function StandingsScheduleSubview({
  matches = [],
  teamsForFormSelect = [],
  tableRows = [],
  leagueEntries = [],
  teamLogoMap = {},
  kitIndexByEntry = {},
  myClubId = null,
  teamFilter = 'all',
  onTeamFilterChange,
  resultsFilter = 'all',
  onResultsFilterChange,
  typeFilter = 'all',
  onTypeFilterChange,
}) {
  const idToName = useMemo(() => {
    const m = Object.create(null)
    for (const t of teamsForFormSelect || []) {
      const id = Number(t?.id)
      if (!Number.isFinite(id)) continue
      const name = t.teamName?.trim()
      m[id] = name || `Team ${id}`
    }
    for (const r of tableRows || []) {
      const id = Number(r?.league_entry)
      if (!Number.isFinite(id)) continue
      const name = r.teamName?.trim()
      if (!m[id]) m[id] = name || `Team ${id}`
    }
    for (const e of leagueEntries || []) {
      if (e?.id == null) continue
      const id = Number(e.id)
      if (!Number.isFinite(id)) continue
      const name = e.entry_name?.trim()
      if (!m[id]) m[id] = name || `Team ${id}`
      else if (name) m[id] = name
    }
    return m
  }, [teamsForFormSelect, tableRows, leagueEntries])

  const allGwGroups = useMemo(
    () => groupScheduleByGw(matches, idToName),
    [matches, idToName],
  )

  const teamRows = useMemo(() => {
    if (teamFilter === 'all') return []
    return buildTeamScheduleRows(Number(teamFilter), matches, idToName)
  }, [matches, idToName, teamFilter])

  const teamSummary = useMemo(
    () => (teamFilter === 'all' ? null : summarizeTeamSchedule(teamRows)),
    [teamRows, teamFilter],
  )

  const filteredTeam = teamsForFormSelect.find(
    (t) => Number(t?.id) === Number(teamFilter),
  )

  const villainsByGw = useMemo(() => {
    const map = new Map()
    for (const g of allGwGroups) {
      map.set(g.event, villainVictoryEntryIdsFromGwFixtures(g.fixtures))
    }
    return map
  }, [allGwGroups])

  const heroesByGw = useMemo(() => {
    const map = new Map()
    for (const g of allGwGroups) {
      map.set(g.event, heroDefeatEntryIdsFromGwFixtures(g.fixtures))
    }
    return map
  }, [allGwGroups])

  const sneaksByGw = useMemo(() => {
    const map = new Map()
    for (const g of allGwGroups) {
      map.set(g.event, douchebagSneakEntryIdsFromGwFixtures(g.fixtures))
    }
    return map
  }, [allGwGroups])

  const { byGw: mottyByGw, status: mottyStatus } = useScheduleMottyByGw(
    allGwGroups,
    teamsForFormSelect,
    typeFilter === 'motty',
  )

  const awardsByGw = useMemo(() => {
    const map = new Map()
    for (const g of allGwGroups) {
      map.set(g.event, {
        villain: villainsByGw.get(g.event) ?? new Set(),
        hero: heroesByGw.get(g.event) ?? new Set(),
        motty: mottyByGw.get(g.event) ?? new Set(),
        sneak: sneaksByGw.get(g.event) ?? new Set(),
      })
    }
    return map
  }, [allGwGroups, villainsByGw, heroesByGw, mottyByGw, sneaksByGw])

  const filteredAllGroups = useMemo(() => {
    const filtered =
      resultsFilter === 'all'
        ? allGwGroups
        : allGwGroups.filter((g) =>
            resultsFilter === 'results' ? g.finished : !g.finished,
          )
    return filterScheduleGroupsByType(
      orderScheduleGwGroups(filtered, resultsFilter),
      typeFilter,
      awardsByGw,
    )
  }, [allGwGroups, resultsFilter, typeFilter, awardsByGw])

  const filteredTeamRows = useMemo(() => {
    const filtered =
      resultsFilter === 'all'
        ? teamRows
        : teamRows.filter((r) =>
            resultsFilter === 'results' ? r.finished : !r.finished,
          )
    return filterScheduleTeamRowsByType(
      orderScheduleTeamRows(filtered, resultsFilter),
      teamFilter,
      typeFilter,
      awardsByGw,
    )
  }, [teamRows, resultsFilter, teamFilter, typeFilter, awardsByGw])

  const scheduleEmptyLabel =
    typeFilter === 'motty' &&
    resultsFilter !== 'fixtures' &&
    mottyStatus === 'loading'
      ? 'Checking finished lineups for The Motty…'
      : typeFilter === 'motty' &&
          resultsFilter !== 'fixtures' &&
          mottyStatus === 'error'
        ? 'Couldn’t load Motty matches.'
        : 'No matches in the current filter.'

  return (
    <section className="standings-schedule" aria-labelledby="standings-schedule-heading">
      <h2 id="standings-schedule-heading" className="visually-hidden">
        Schedule
      </h2>

      <div
        className="standings-schedule__toolbar"
        role="group"
        aria-label="Schedule filters"
      >
        <div className="standings-schedule__pickers">
          <div className="standings-schedule__picker">
            <CompactSelectPill
              label="Team"
              ariaLabel="Filter schedule by team"
              value={teamFilter === 'all' ? 'all' : String(teamFilter)}
              onChange={(next) =>
                onTeamFilterChange(next === 'all' ? 'all' : Number(next))
              }
              isActive={teamFilter !== 'all'}
              options={[
                { value: 'all', label: 'All teams' },
                ...teamsForFormSelect.map((t) => ({
                  value: String(t.id),
                  label: t.teamName,
                })),
              ]}
            />
          </div>
          <div className="standings-schedule__picker">
            <CompactSelectPill
              id="schedule-type-filter"
              label="Type"
              ariaLabel="Filter schedule by match type"
              value={typeFilter}
              onChange={(next) => onTypeFilterChange?.(next)}
              isActive={typeFilter !== 'all'}
              options={[
                { value: 'all', label: 'All', shortLabel: 'All types' },
                ...SCHEDULE_MATCH_TYPES.map((t) => ({
                  value: t.id,
                  label: t.label,
                  shortLabel: t.shortLabel,
                })),
              ]}
            />
          </div>
        </div>

        <div
          className="standings-schedule__seg"
          role="tablist"
          aria-label="Filter results, fixtures, or both"
        >
          {[
            { v: 'all', label: 'All' },
            { v: 'results', label: 'Results' },
            { v: 'fixtures', label: 'Fixtures' },
          ].map((opt) => {
            const active = resultsFilter === opt.v
            return (
              <button
                key={opt.v}
                type="button"
                role="tab"
                aria-selected={active}
                className={
                  'standings-schedule__seg-btn' +
                  (active ? ' standings-schedule__seg-btn--active' : '')
                }
                onClick={() => onResultsFilterChange(opt.v)}
              >
                {opt.label}
              </button>
            )
          })}
        </div>
      </div>

      {teamFilter === 'all' ? (
        <AllTeamsScheduleList
          groups={filteredAllGroups}
          teamLogoMap={teamLogoMap}
          kitIndexByEntry={kitIndexByEntry}
          teamsForFormSelect={teamsForFormSelect}
          villainsByGw={villainsByGw}
          heroesByGw={heroesByGw}
          sneaksByGw={sneaksByGw}
          mottyByGw={mottyByGw}
          myClubId={myClubId}
          emptyLabel={
            filteredAllGroups.length === 0 ? scheduleEmptyLabel : undefined
          }
        />
      ) : (
        <TeamScheduleCompact
          rows={filteredTeamRows}
          summary={teamSummary}
          activeTeamName={filteredTeam?.teamName ?? ''}
          myClubId={myClubId}
          teamLogoMap={teamLogoMap}
          kitIndexByEntry={kitIndexByEntry}
          teamId={Number(teamFilter)}
          villainsByGw={villainsByGw}
          heroesByGw={heroesByGw}
          sneaksByGw={sneaksByGw}
          mottyByGw={mottyByGw}
          emptyLabel={
            filteredTeamRows.length === 0 ? scheduleEmptyLabel : undefined
          }
        />
      )}
    </section>
  )
}

function AllTeamsScheduleList({
  groups = [],
  teamLogoMap,
  kitIndexByEntry,
  teamsForFormSelect = [],
  villainsByGw = null,
  heroesByGw = null,
  sneaksByGw = null,
  mottyByGw = null,
  myClubId = null,
  emptyLabel = 'No matches in the current filter.',
}) {
  /** Lookup league_entry → fplEntryId so finished rows can expand into FPL picks. */
  const fplEntryByLeagueId = useMemo(() => {
    const m = new Map()
    for (const t of teamsForFormSelect) {
      const lid = Number(t?.id)
      if (!Number.isFinite(lid)) continue
      m.set(lid, t.fplEntryId ?? null)
    }
    return m
  }, [teamsForFormSelect])

  /** Set of expanded fixture keys (`${event}-${homeId}-${awayId}`). */
  const [expandedFixtures, setExpandedFixtures] = useState(() => new Set())
  const toggleExpanded = useCallback((key) => {
    setExpandedFixtures((prev) => {
      const next = new Set(prev)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  }, [])

  if (!groups.length) {
    return (
      <p className="muted muted--tight standings-schedule__empty">
        {emptyLabel}
      </p>
    )
  }
  return (
    <ol className="standings-schedule__gw-groups">
      {groups.map((g) => (
        <li key={g.event} className="standings-schedule__gw-group">
          <div className="standings-schedule__gw-band">
            <span className="standings-schedule__gw-num">GW {g.event}</span>
            <span
              className={
                'standings-schedule__gw-status' +
                (g.finished
                  ? ' standings-schedule__gw-status--complete'
                  : ' standings-schedule__gw-status--upcoming')
              }
            >
              {g.finished ? 'Complete' : 'Upcoming'}
            </span>
          </div>
          <ul className="standings-schedule__fixtures">
            {g.fixtures.map((fx, i) => (
              <ScheduleFixtureItem
                key={`${fx.event}-${fx.homeId}-${fx.awayId}-${i}`}
                fx={fx}
                teamLogoMap={teamLogoMap}
                kitIndexByEntry={kitIndexByEntry}
                fplEntryByLeagueId={fplEntryByLeagueId}
                expandedKey={`${fx.event}-${fx.homeId}-${fx.awayId}`}
                expanded={expandedFixtures.has(`${fx.event}-${fx.homeId}-${fx.awayId}`)}
                onToggle={toggleExpanded}
                villainEntryIds={villainsByGw?.get(g.event) ?? null}
                heroEntryIds={heroesByGw?.get(g.event) ?? null}
                sneakEntryIds={sneaksByGw?.get(g.event) ?? null}
                mottyEntryIds={mottyByGw?.get(g.event) ?? null}
                myClubId={myClubId}
              />
            ))}
          </ul>
        </li>
      ))}
    </ol>
  )
}

/**
 * Single fixture row — finished GW fixtures render as an expandable
 * accordion (click to reveal the player-by-player FPL breakdown via
 * {@link LiveExpandedFixture}). Upcoming fixtures stay inert.
 *
 * Row layout (auto · 1fr · auto · 1fr · auto):
 *   home crest · home name · score / v · away name · away crest
 *
 * The chevron (when the row is expandable) is rendered as a row-level
 * absolutely-positioned sibling rather than living inside the away side
 * so both 1fr columns stay equally wide — otherwise the chev's ~22px
 * width gets stolen from the away name column and the team name
 * truncates on mobile (was rendering "Hack..." instead of "Hackney").
 */
function ScheduleFixtureItem({
  fx,
  teamLogoMap,
  kitIndexByEntry,
  fplEntryByLeagueId,
  expandedKey,
  expanded,
  onToggle,
  villainEntryIds = null,
  heroEntryIds = null,
  sneakEntryIds = null,
  mottyEntryIds = null,
  myClubId = null,
}) {
  const homeWin =
    fx.finished && fx.homePts != null && fx.awayPts != null && fx.homePts > fx.awayPts
  const awayWin =
    fx.finished && fx.homePts != null && fx.awayPts != null && fx.awayPts > fx.homePts
  const homeVillain = Boolean(villainEntryIds?.has(Number(fx.homeId)))
  const awayVillain = Boolean(villainEntryIds?.has(Number(fx.awayId)))
  const homeHero = Boolean(heroEntryIds?.has(Number(fx.homeId)))
  const awayHero = Boolean(heroEntryIds?.has(Number(fx.awayId)))
  const homeSneak = Boolean(sneakEntryIds?.has(Number(fx.homeId)))
  const awaySneak = Boolean(sneakEntryIds?.has(Number(fx.awayId)))
  const homeMotty = Boolean(mottyEntryIds?.has(Number(fx.homeId)))
  const awayMotty = Boolean(mottyEntryIds?.has(Number(fx.awayId)))
  const villainLine = matchupVillainVictoryLine({
    homeName: fx.homeName,
    awayName: fx.awayName,
    homeVillain,
    awayVillain,
  })
  const heroLine = matchupHeroDefeatLine({
    homeName: fx.homeName,
    awayName: fx.awayName,
    homeHero,
    awayHero,
  })
  const sneakLine = matchupDouchebagSneakLine({
    homeName: fx.homeName,
    awayName: fx.awayName,
    homeSneak,
    awaySneak,
  })
  const mottyBanner = matchupMottyLine({
    homeName: fx.homeName,
    awayName: fx.awayName,
    homeMotty,
    awayMotty,
  })

  const expandable = fx.finished
  const bodyId = `standings-fixture-${expandedKey}`

  const rowChildren = (
    <>
      <span className="standings-schedule__fixture-avatar standings-schedule__fixture-avatar--home">
        <TeamAvatar
          entryId={fx.homeId}
          name={fx.homeName}
          size="sm"
          logoMap={teamLogoMap}
          kitIndexByEntry={kitIndexByEntry}
        />
      </span>
      <span
        className={
          'standings-schedule__fixture-name standings-schedule__fixture-name--home' +
          (homeWin ? ' standings-schedule__fixture-name--winner' : '') +
          (awayWin ? ' standings-schedule__fixture-name--loser' : '')
        }
        title={fx.homeName}
      >
        <span
          className={
            'standings-schedule__fixture-name-full' +
            (homeVillain ? ' standings-schedule__fixture-name--villain' : '') +
            (homeHero ? ' standings-schedule__fixture-name--hero' : '') +
            (!homeVillain && !homeHero && homeSneak
              ? ' standings-schedule__fixture-name--sneak'
              : '') +
            (!homeVillain && !homeHero && !homeSneak && homeMotty
              ? ' standings-schedule__fixture-name--motty'
              : '') +
            (isMyClub(fx.homeId, myClubId) ? ' my-club-pill' : '')
          }
        >
          {fx.homeName}
        </span>
      </span>
      {fx.finished && fx.homePts != null && fx.awayPts != null ? (
        <span className="standings-schedule__fixture-mid tabular">
          <span
            className={
              'standings-schedule__fixture-score' +
              (homeWin ? ' standings-schedule__fixture-score--winner' : '') +
              (awayWin ? ' standings-schedule__fixture-score--loser' : '')
            }
          >
            {fx.homePts}
          </span>
          <span className="standings-schedule__fixture-dash">–</span>
          <span
            className={
              'standings-schedule__fixture-score' +
              (awayWin ? ' standings-schedule__fixture-score--winner' : '') +
              (homeWin ? ' standings-schedule__fixture-score--loser' : '')
            }
          >
            {fx.awayPts}
          </span>
        </span>
      ) : (
        <span className="standings-schedule__fixture-mid standings-schedule__fixture-vs">
          v
        </span>
      )}
      <span
        className={
          'standings-schedule__fixture-name standings-schedule__fixture-name--away' +
          (awayWin ? ' standings-schedule__fixture-name--winner' : '') +
          (homeWin ? ' standings-schedule__fixture-name--loser' : '')
        }
        title={fx.awayName}
      >
        <span
          className={
            'standings-schedule__fixture-name-full' +
            (awayVillain ? ' standings-schedule__fixture-name--villain' : '') +
            (awayHero ? ' standings-schedule__fixture-name--hero' : '') +
            (!awayVillain && !awayHero && awaySneak
              ? ' standings-schedule__fixture-name--sneak'
              : '') +
            (!awayVillain && !awayHero && !awaySneak && awayMotty
              ? ' standings-schedule__fixture-name--motty'
              : '') +
            (isMyClub(fx.awayId, myClubId) ? ' my-club-pill' : '')
          }
        >
          {fx.awayName}
        </span>
      </span>
      <span className="standings-schedule__fixture-avatar standings-schedule__fixture-avatar--away">
        <TeamAvatar
          entryId={fx.awayId}
          name={fx.awayName}
          size="sm"
          logoMap={teamLogoMap}
          kitIndexByEntry={kitIndexByEntry}
        />
      </span>
      {expandable ? (
        <span
          className={
            'standings-schedule__fixture-chev' +
            (expanded ? ' standings-schedule__fixture-chev--open' : '')
          }
          aria-hidden="true"
        >
          ▸
        </span>
      ) : null}
    </>
  )

  return (
    <li
      className={
        'standings-schedule__fixture-item' +
        (villainLine ? ' standings-schedule__fixture-item--villain' : '') +
        (heroLine ? ' standings-schedule__fixture-item--hero' : '') +
        (sneakLine ? ' standings-schedule__fixture-item--sneak' : '') +
        (mottyBanner ? ' standings-schedule__fixture-item--motty' : '')
      }
    >
      {heroLine ? (
        <p className="standings-schedule__hero-banner">{heroLine}</p>
      ) : null}
      {villainLine ? (
        <p className="standings-schedule__villain-banner">{villainLine}</p>
      ) : null}
      {mottyBanner ? (
        <p className="standings-schedule__motty-banner">{mottyBanner}</p>
      ) : null}
      {sneakLine ? (
        <p className="standings-schedule__sneak-banner">{sneakLine}</p>
      ) : null}
      {expandable ? (
        <button
          type="button"
          className="standings-schedule__fixture standings-schedule__fixture--clickable"
          aria-expanded={expanded}
          aria-controls={bodyId}
          onClick={() => onToggle(expandedKey)}
        >
          {rowChildren}
        </button>
      ) : (
        <div className="standings-schedule__fixture">{rowChildren}</div>
      )}
      {expandable && expanded ? (
        <div className="standings-schedule__expanded" id={bodyId}>
          <ScheduleFixtureExpandedBody
            fx={fx}
            fplEntryByLeagueId={fplEntryByLeagueId}
            hideMottyBanner={Boolean(mottyBanner)}
          />
        </div>
      ) : null}
    </li>
  )
}

/**
 * Expanded body for a finished fixture — fetches both squads' picks via
 * {@link useHistoricGwFixtureSquads} and renders the player breakdown
 * via the same {@link LiveExpandedFixture} component the Live tab uses
 * (which already handles tab view on mobile + side-by-side on desktop).
 */
function ScheduleFixtureExpandedBody({ fx, fplEntryByLeagueId, hideMottyBanner = false }) {
  const narrow = useNarrowViewport()
  const homeFplEntryId = fplEntryByLeagueId.get(Number(fx.homeId)) ?? null
  const awayFplEntryId = fplEntryByLeagueId.get(Number(fx.awayId)) ?? null
  const { status, homeSquad, awaySquad, error } = useHistoricGwFixtureSquads({
    gw: Number(fx.event),
    homeFplEntryId,
    awayFplEntryId,
    homeLeagueEntryId: Number(fx.homeId),
    awayLeagueEntryId: Number(fx.awayId),
    homeName: fx.homeName,
    awayName: fx.awayName,
  })

  if (status === 'loading') {
    return (
      <p className="muted muted--tight standings-schedule__expanded-status">
        Loading GW {fx.event} lineups…
      </p>
    )
  }
  if (status === 'error') {
    return (
      <p className="muted muted--tight standings-schedule__expanded-status">
        Couldn’t load GW {fx.event} lineups: {error}
      </p>
    )
  }
  const mottyLine = hideMottyBanner
    ? null
    : matchupMottyLine({
        homeName: fx.homeName,
        awayName: fx.awayName,
        homeMotty: isMottyWin(homeSquad, fx.homePts, fx.awayPts),
        awayMotty: isMottyWin(awaySquad, fx.awayPts, fx.homePts),
      })
  return (
    <>
      {mottyLine ? (
        <p className="standings-schedule__motty-banner">{mottyLine}</p>
      ) : null}
      <LiveExpandedFixture
        homeSquad={homeSquad}
        awaySquad={awaySquad}
        homeName={fx.homeName}
        awayName={fx.awayName}
        viewport={narrow ? 'mobile' : 'desktop'}
      />
    </>
  )
}

function TeamScheduleCompact({
  rows = [],
  summary,
  activeTeamName,
  teamLogoMap,
  kitIndexByEntry,
  teamId = null,
  villainsByGw = null,
  heroesByGw = null,
  sneaksByGw = null,
  mottyByGw = null,
  myClubId = null,
  emptyLabel = 'No matches in the current filter.',
}) {
  return (
    <>
      {summary ? (
        <div
          className="standings-schedule-summary"
          aria-label={`${activeTeamName} season summary`}
        >
          <div className="standings-schedule-summary__cell">
            <div className="standings-schedule-summary__num tabular">
              {`${summary.wins}-${summary.losses}-${summary.draws}`}
            </div>
            <div className="standings-schedule-summary__lbl">W-L-T</div>
          </div>
          <div className="standings-schedule-summary__divider" aria-hidden="true" />
          <div className="standings-schedule-summary__cell">
            <div
              className={
                'standings-schedule-summary__num tabular' +
                (summary.streakLetter === 'W'
                  ? ' standings-schedule-summary__num--win'
                  : summary.streakLetter === 'L'
                    ? ' standings-schedule-summary__num--loss'
                    : '')
              }
            >
              {summary.streakLabel ?? '—'}
            </div>
            <div className="standings-schedule-summary__lbl">Streak</div>
          </div>
          <div className="standings-schedule-summary__divider" aria-hidden="true" />
          <div className="standings-schedule-summary__cell">
            <div className="standings-schedule-summary__num tabular">
              {summary.avgPoints != null ? summary.avgPoints.toFixed(1) : '—'}
            </div>
            <div className="standings-schedule-summary__lbl">Avg pts</div>
          </div>
        </div>
      ) : null}

      {rows.length === 0 ? (
        <p className="muted muted--tight standings-schedule__empty">
          {emptyLabel}
        </p>
      ) : (
        <ul className="standings-schedule-team">
          {rows.map((r) => {
            const showScore = r.finished && r.myPoints != null && r.oppPoints != null
            const tone =
              r.result === 'W'
                ? 'win'
                : r.result === 'L'
                  ? 'loss'
                  : r.result === 'D'
                    ? 'draw'
                    : null
            const isVillain = Boolean(
              teamId != null && villainsByGw?.get(r.event)?.has(Number(teamId)),
            )
            const isHero = Boolean(
              teamId != null && heroesByGw?.get(r.event)?.has(Number(teamId)),
            )
            const isSneak = Boolean(
              teamId != null && sneaksByGw?.get(r.event)?.has(Number(teamId)),
            )
            const isMotty = Boolean(
              teamId != null && mottyByGw?.get(r.event)?.has(Number(teamId)),
            )
            return (
              <li
                key={`${r.event}-${r.opponentId}`}
                className="standings-schedule-team__row"
              >
                <span className="standings-schedule-team__gw tabular">
                  GW{pad2(r.event)}
                </span>
                <span
                  className={
                    'standings-schedule-team__loc' +
                    (r.location === 'H'
                      ? ' standings-schedule-team__loc--home'
                      : ' standings-schedule-team__loc--away')
                  }
                  aria-label={r.location === 'H' ? 'Home' : 'Away'}
                >
                  {r.location}
                </span>
                {/* Whole opponent cell (crest + name) opens the team detail
                    card — the row itself is inert, so nesting is valid. */}
                <ClickableTeamName
                  leagueEntryId={r.opponentId}
                  className="standings-schedule-team__opp"
                  title={r.opponentName}
                >
                  <TeamAvatar
                    entryId={r.opponentId}
                    name={r.opponentName}
                    size="sm"
                    logoMap={teamLogoMap}
                    kitIndexByEntry={kitIndexByEntry}
                  />
                  <span
                    className="standings-schedule-team__opp-name"
                    title={r.opponentName}
                  >
                    <span
                      className={
                        'standings-schedule-team__opp-name-full' +
                        (isMyClub(r.opponentId, myClubId) ? ' my-club-pill' : '')
                      }
                    >
                      {r.opponentName}
                    </span>
                  </span>
                </ClickableTeamName>
                <span className="standings-schedule-team__score tabular">
                  {showScore ? (
                    <>
                      <span
                        className={
                          'standings-schedule-team__num' +
                          (r.result === 'W'
                            ? ' standings-schedule-team__num--winner'
                            : r.result === 'L'
                              ? ' standings-schedule-team__num--loser'
                              : '')
                        }
                      >
                        {r.myPoints}
                      </span>
                      <span className="standings-schedule-team__num-sep">·</span>
                      <span
                        className={
                          'standings-schedule-team__num' +
                          (r.result === 'L'
                            ? ' standings-schedule-team__num--winner'
                            : r.result === 'W'
                              ? ' standings-schedule-team__num--loser'
                              : '')
                        }
                      >
                        {r.oppPoints}
                      </span>
                    </>
                  ) : (
                    <span className="standings-schedule-team__vs muted">v</span>
                  )}
                </span>
                <span className="standings-schedule-team__result">
                  {isVillain ? (
                    <span className="standings-schedule-team__chip standings-schedule-team__chip--villain">
                      Villain
                    </span>
                  ) : null}
                  {isHero ? (
                    <span className="standings-schedule-team__chip standings-schedule-team__chip--hero">
                      Hero
                    </span>
                  ) : null}
                  {isSneak ? (
                    <span
                      className="standings-schedule-team__chip standings-schedule-team__chip--sneak"
                      title="Douchebag Sneak"
                    >
                      Sneak
                    </span>
                  ) : null}
                  {isMotty ? (
                    <span
                      className="standings-schedule-team__chip standings-schedule-team__chip--motty"
                      title="The Motty"
                    >
                      Motty
                    </span>
                  ) : null}
                  {tone ? (
                    <span
                      className={`standings-schedule-team__chip standings-schedule-team__chip--${tone}`}
                      aria-label={
                        r.result === 'W' ? 'Win' : r.result === 'L' ? 'Loss' : 'Draw'
                      }
                    >
                      {r.result}
                    </span>
                  ) : (
                    <span className="standings-schedule-team__chip standings-schedule-team__chip--upcoming muted">
                      —
                    </span>
                  )}
                </span>
              </li>
            )
          })}
        </ul>
      )}
    </>
  )
}
