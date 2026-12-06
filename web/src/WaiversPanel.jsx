import { Fragment, useMemo, useState } from 'react'
import { TeamAvatar } from './TeamAvatar'
import { PlayerKit } from './PlayerKit.jsx'
import { ClickablePlayerName } from './PlayerHistoryContext.jsx'
import { CompactSelectPill } from './CompactSelectPill.jsx'
import { gameWeekShortLabel } from './gwLabel.js'
import { firstWord, standingsMobileTeamName } from './teamNameUtils.js'
import { useMobileLayout, useMobileNarrowViewport } from './usePortraitMobile.js'
import { flattenWaiverGroups, sortMovesWaiverThenFa } from './waiverMovesSort.js'
import {
  failedLosersForWaiver,
  selectFailedWaiverClaims,
} from './failedWaiverClaims.js'
import {
  firstWaiverDelta,
  firstWaiverGameweeks,
  firstWaiverSeasonTotals,
  firstWaiversForGameweek,
  formatSignedPoints,
} from './firstWaivers.js'
import './WaiversPanel.css'

/* =================================================================== */
/* Waivers panel — production port of the locked `mockup-wv-*` redesign */
/* (Mockup.jsx → Moves › Waivers). Real league data + real crests:      */
/*  • player CLUB crests  → <PlayerKit badgeUrl> (official PL badge URL) */
/*  • fantasy-team crests → <TeamAvatar> (team logo atom)               */
/*  • position chips      → Players-tab cream letter box (no pastel wash) */
/*  • clickable names     → <ClickablePlayerName> (tap-to-detail)       */
/* =================================================================== */

const POS_LETTER = { GKP: 'G', DEF: 'D', MID: 'M', FWD: 'F' }

/** Cream square, one letter (G/D/M/F). The accessible name stays the full position. */
function WvPosChip({ pos }) {
  if (!pos) return null
  const label = String(pos).toUpperCase()
  const letter = POS_LETTER[label] || label.charAt(0)
  return (
    <span className="position-chip waivers-pos-letter" title={label} aria-label={label}>
      {letter}
    </span>
  )
}

/** One chip for the row when in and out are the same position (or only one is known).
 *  Differing positions return null so each player keeps a chip after the name. */
function sharedSwapPos(picked, dropped) {
  const a = picked ? String(picked).toUpperCase() : ''
  const b = dropped ? String(dropped).toUpperCase() : ''
  if (a && b && a !== b) return null
  return a || b || null
}

/** Player's real PL club crest (reuses PlayerKit badge rendering + fallback). */
function ClubCrest({ badgeUrl, teamShort, size = 22, out = false }) {
  return (
    <span
      className={out ? 'waivers-crest waivers-crest--out' : 'waivers-crest'}
      style={{ width: size, height: size }}
    >
      <PlayerKit badgeUrl={badgeUrl} teamShort={teamShort} />
    </span>
  )
}

/** Identity cell: optional in/out arrow + club crest + clickable name.
 *  `pos` draws a chip after the name. Swap rows omit it when the pair shares
 *  one chip on the left edge of the row. */
function WvPlayerCell({ element, name, badgeUrl, teamShort, pos, dir }) {
  return (
    <span className="waivers-player">
      {dir ? (
        <span className={`waivers-dir waivers-dir--${dir}`} aria-hidden="true">
          {dir === 'in' ? '↑' : '↓'}
        </span>
      ) : null}
      <ClubCrest badgeUrl={badgeUrl} teamShort={teamShort} size={14} out={dir === 'out'} />
      <ClickablePlayerName
        element={element}
        web_name={name}
        teamShort={teamShort}
        className="waivers-player__name"
      >
        {name}
      </ClickablePlayerName>
      <WvPosChip pos={pos} />
    </span>
  )
}

function FailedClaimMark({ solid = false }) {
  return (
    <span
      className={'waivers-fail-mark' + (solid ? ' waivers-fail-mark--solid' : '')}
      title="Failed claim"
      aria-hidden={solid ? 'true' : undefined}
      aria-label={solid ? undefined : 'Failed claim'}
    >
      👎
    </span>
  )
}

/** One slim line under a winning waiver: 👎 then each losing team's crest and short name. */
function FailedLosersLine({ losers, teamLogoMap, kitIndexByEntry }) {
  if (!losers?.length) return null
  const label = losers.map((l) => l.shortName).join(', ')
  return (
    <div className="waivers-losers" aria-label={`Failed claims: ${label}`}>
      <FailedClaimMark solid />
      <span className="waivers-losers__list">
        {losers.map((l) => (
          <span className="waivers-losers__team" key={l.entry} title={l.teamName}>
            <TeamAvatar
              entryId={l.leagueEntryId ?? l.entry}
              name={l.teamName}
              size="sm"
              logoMap={teamLogoMap}
              kitIndexByEntry={kitIndexByEntry}
            />
            <span className="waivers-losers__name">{l.shortName}</span>
          </span>
        ))}
      </span>
    </div>
  )
}

/** In/out pair. A shared position is one chip before the in-arrow.
 *  `showFailMark` puts 👎 on the row (By team, which has no order column). */
function WaiverSwapRow({ move, showFailMark = false }) {
  const shared = sharedSwapPos(move.pickedPos, move.droppedPos)
  const failed = Boolean(move?.failed)
  const mark = failed && showFailMark
  return (
    <div
      className={
        'waivers-swap' +
        (shared ? ' waivers-swap--shared-pos' : '') +
        (failed ? ' waivers-swap--failed' : '') +
        (mark ? ' waivers-swap--fail-mark' : '')
      }
    >
      {mark ? <FailedClaimMark /> : null}
      {shared ? <WvPosChip pos={shared} /> : null}
      <WvPlayerCell
        element={move.element_in}
        name={move.pickedName}
        badgeUrl={move.pickedBadgeUrl}
        teamShort={move.pickedTeamShort}
        pos={shared ? undefined : move.pickedPos}
        dir="in"
      />
      <WvPlayerCell
        element={move.element_out}
        name={move.droppedName}
        badgeUrl={move.droppedBadgeUrl}
        teamShort={move.droppedTeamShort}
        pos={shared ? undefined : move.droppedPos}
        dir="out"
      />
    </div>
  )
}

const moveOrderKey = (m) =>
  m.waiverProcessOrder == null || !Number.isFinite(Number(m.waiverProcessOrder))
    ? Infinity
    : Number(m.waiverProcessOrder)

/** `#` cell — league-wide waiver order (Live Scores glass pill), or an
 *  inline FA tag for free agency. Mirrors the mobile All Swaps header. */
function WvOrderCell({ move }) {
  if (move?.failed) return <FailedClaimMark />
  return move.waiverProcessOrder != null &&
    Number.isFinite(Number(move.waiverProcessOrder)) ? (
    <span className="waivers-order tabular">{move.waiverProcessOrder}</span>
  ) : (
    <span className="waivers-fa-tag">FA</span>
  )
}

/* ── Section 1 · Weekly waivers ─────────────────────────────────────── */

/** Gameweek dropdown. "All" is a By team option: every gameweek, grouped per team. */
function WaiverGwPill({ byTeam, gwOptions, gwValue, gwAll, onGwChange, onAllChange, gwFieldLabel }) {
  if (!gwOptions?.length) return null
  const options = byTeam ? [{ value: 'all', label: 'All' }, ...gwOptions] : gwOptions
  const value = byTeam && gwAll ? 'all' : gwValue
  return (
    <CompactSelectPill
      label={gwFieldLabel}
      ariaLabel="Waivers game week"
      align="right"
      isActive={false}
      value={value}
      onChange={(next) => {
        if (String(next) === 'all') onAllChange(true)
        else {
          onAllChange(false)
          onGwChange(next)
        }
      }}
      options={options}
    />
  )
}

/** Desktop: All swaps table, By team tiles, and the waiver summary card.
 *  The gameweek pill sits on the same row as the view toggle. */
function WeeklyWaiversTable({
  groups,
  allGroups,
  teamLogoMap,
  kitIndexByEntry,
  gwPill,
  summaryView,
  gwAll,
  failedClaims,
}) {
  const [group, setGroup] = useState('flat')

  const flatRows = useMemo(() => {
    const rows = flattenWaiverGroups(groups)
    return [...rows].sort(sortMovesWaiverThenFa)
  }, [groups])

  const groupedTeams = useMemo(
    () =>
      [...groups]
        .map((g) => ({
          ...g,
          moves: [...(g.moves || [])].sort(sortMovesWaiverThenFa),
        }))
        .sort((a, b) => {
          const am = Math.min(...a.moves.map(moveOrderKey))
          const bm = Math.min(...b.moves.map(moveOrderKey))
          return am - bm
        }),
    [groups],
  )

  const pill = typeof gwPill === 'function' ? gwPill(group === 'team') : gwPill

  return (
    <div className="waivers-weekly">
      <div className="waivers-weekly__bar">
        <div
          className="waivers-toggle waivers-toggle--sm"
          role="tablist"
          aria-label="Weekly waivers grouping"
        >
          {[
            { v: 'flat', label: 'All swaps' },
            { v: 'team', label: 'By team' },
            ...(summaryView ? [{ v: 'summary', label: 'Waiver summary' }] : []),
          ].map((opt) => (
            <button
              key={opt.v}
              type="button"
              role="tab"
              aria-selected={group === opt.v}
              className={'waivers-toggle__btn' + (group === opt.v ? ' is-active' : '')}
              onClick={() => setGroup(opt.v)}
            >
              {opt.label}
            </button>
          ))}
        </div>
        {pill ? <span className="waivers-weekly__gw">{pill}</span> : null}
      </div>
      {group === 'summary' ? (
        summaryView
      ) : group === 'team' ? (
        gwAll ? (
          allGroups?.length ? (
            <WeeklyWaiversTiles
              key="all"
              groups={allGroups}
              teamLogoMap={teamLogoMap}
              kitIndexByEntry={kitIndexByEntry}
              defaultExpanded
              byGameweek
              failedClaims={failedClaims}
            />
          ) : (
            <p className="muted muted--tight">No waiver or free-agency activity.</p>
          )
        ) : (
          <WeeklyWaiversTiles
            key="gw"
            groups={groupedTeams}
            teamLogoMap={teamLogoMap}
            kitIndexByEntry={kitIndexByEntry}
            defaultExpanded
            failedClaims={failedClaims}
          />
        )
      ) : (
        <div className="waivers-table-wrap">
          <table className="waivers-table waivers-weekly__table waivers-weekly__table--flat">
            <colgroup>
              <col className="waivers-col-num" />
              <col className="waivers-col-team" />
              <col className="waivers-col-io" />
              <col className="waivers-col-io" />
            </colgroup>
            <thead>
              <tr>
                <th className="waivers-table__num">#</th>
                <th>Team</th>
                <th>In</th>
                <th>Out</th>
              </tr>
            </thead>
            <tbody>
              {flatRows.map((r) => {
                const shared = sharedSwapPos(r.pickedPos, r.droppedPos)
                const losers = failedLosersForWaiver(failedClaims, r)
                return (
                <Fragment key={r.transactionId}>
                <tr className={losers.length ? 'waivers-row--has-losers' : undefined}>
                  <td className="waivers-table__num tabular">
                    <WvOrderCell move={r} />
                  </td>
                  <td>
                    <span className="waivers-table__team">
                      <TeamAvatar
                        entryId={r.leagueEntryId}
                        name={r.teamName}
                        size="sm"
                        logoMap={teamLogoMap}
                        kitIndexByEntry={kitIndexByEntry}
                      />
                      <span className="waivers-table__team-name" title={r.teamName}>
                        {standingsMobileTeamName(r.teamName)}
                      </span>
                    </span>
                  </td>
                  <td>
                    <span className="waivers-io">
                      {shared ? <WvPosChip pos={shared} /> : null}
                      <WvPlayerCell
                        element={r.element_in}
                        name={r.pickedName}
                        badgeUrl={r.pickedBadgeUrl}
                        teamShort={r.pickedTeamShort}
                        pos={shared ? undefined : r.pickedPos}
                        dir="in"
                      />
                    </span>
                  </td>
                  <td>
                    <WvPlayerCell
                      element={r.element_out}
                      name={r.droppedName}
                      badgeUrl={r.droppedBadgeUrl}
                      teamShort={r.droppedTeamShort}
                      pos={shared ? undefined : r.droppedPos}
                      dir="out"
                    />
                  </td>
                </tr>
                {losers.length ? (
                  <tr className="waivers-losers-row">
                    <td className="waivers-table__num" />
                    <td colSpan={3}>
                      <FailedLosersLine
                        losers={losers}
                        teamLogoMap={teamLogoMap}
                        kitIndexByEntry={kitIndexByEntry}
                      />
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
    </div>
  )
}

/** Mobile · All Swaps — every successful pick in league waiver order, cards expanded. */
function WeeklyWaiversAllSwaps({
  groups,
  teamLogoMap,
  kitIndexByEntry,
  failedClaims,
}) {
  const rows = useMemo(() => {
    const flat = flattenWaiverGroups(groups)
    return [...flat].sort(sortMovesWaiverThenFa)
  }, [groups])

  /* Track collapsed ids so new GW data stays expanded by default. */
  const [closed, setClosed] = useState(() => new Set())
  const toggle = (id) =>
    setClosed((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })

  return (
    <ul className="waivers-glance__list">
      {rows.map((m) => {
        const id = m.transactionId
        const isOpen = !closed.has(id)
        const order =
          m.waiverProcessOrder != null && Number.isFinite(Number(m.waiverProcessOrder))
            ? Number(m.waiverProcessOrder)
            : null
        const losers = failedLosersForWaiver(failedClaims, m)
        return (
          <li className="waivers-glance__item" key={id}>
            <button
              type="button"
              className="waivers-glance__row"
              aria-expanded={isOpen}
              onClick={() => toggle(id)}
            >
              <TeamAvatar
                entryId={m.leagueEntryId}
                name={m.teamName}
                size="sm"
                logoMap={teamLogoMap}
                kitIndexByEntry={kitIndexByEntry}
              />
              <span className="waivers-glance__team" title={m.teamName}>
                {standingsMobileTeamName(m.teamName)}
              </span>
              <span className="waivers-glance__counts">
                {order != null ? (
                  <span
                    className="waivers-glance__count waivers-order"
                    aria-label={`Waiver order ${order}`}
                    title="Successful waiver order this GW (1 = first)"
                  >
                    {order}
                  </span>
                ) : (
                  <span className="waivers-fa-tag">FA</span>
                )}
              </span>
              <span
                className={'waivers-glance__caret' + (isOpen ? ' is-open' : '')}
                aria-hidden="true"
              >
                ›
              </span>
            </button>
            {isOpen ? (
              <div className="waivers-glance__moves">
                <WaiverSwapRow move={m} />
                <FailedLosersLine
                  losers={losers}
                  teamLogoMap={teamLogoMap}
                  kitIndexByEntry={kitIndexByEntry}
                />
              </div>
            ) : null}
          </li>
        )
      })}
    </ul>
  )
}

function WaiverSwapList({ moves, failedClaims, entry, gameweek }) {
  const gw = gameweek ?? (moves || []).find((m) => m.gameweek != null)?.gameweek
  const who = entry ?? (moves || []).find((m) => m.entry != null)?.entry
  const failed = selectFailedWaiverClaims(failedClaims, { gameweek: gw, entry: who })
  return (
    <>
      {(moves || []).map((m) => (
        <WaiverSwapRow key={m.transactionId} move={m} />
      ))}
      {failed.map((m) => (
        <WaiverSwapRow key={m.transactionId} move={m} showFailMark />
      ))}
    </>
  )
}

/** One team's season, newest gameweek first. Sections start open so the
 *  team reads as one list with GW headings, and a tap collapses a week. */
function WeeklyWaiverGameweeks({ gameweeks, failedClaims, entry }) {
  const [closedGw, setClosedGw] = useState(() => new Set())
  const toggle = (gw) =>
    setClosedGw((prev) => {
      const next = new Set(prev)
      if (next.has(gw)) next.delete(gw)
      else next.add(gw)
      return next
    })

  return (
    <div className="waivers-weekly-gws">
      {(gameweeks || []).map((section) => {
        const isOpen = !closedGw.has(section.gw)
        const label = gameWeekShortLabel(section.gw)
        return (
          <div className={'waivers-weekly-gw' + (isOpen ? ' is-open' : '')} key={section.gw}>
            <button
              type="button"
              className="waivers-weekly-gw__head"
              aria-expanded={isOpen}
              onClick={() => toggle(section.gw)}
            >
              <span className="waivers-weekly-gw__label">{label}</span>
              <span className="waivers-weekly-tile__count muted">
                {(section.moves || []).length}
              </span>
              <span
                className={'waivers-weekly-tile__caret' + (isOpen ? ' is-open' : '')}
                aria-hidden="true"
              >
                ›
              </span>
            </button>
            {isOpen ? (
              <div className="waivers-weekly-gw__moves">
                <WaiverSwapList
                  moves={section.moves}
                  failedClaims={failedClaims}
                  entry={entry}
                  gameweek={section.gw}
                />
              </div>
            ) : null}
          </div>
        )
      })}
    </div>
  )
}

/** Tap-a-team tiles (phone By team + iPad/desktop By team).
 *  `defaultExpanded`: iPad/desktop start open; phone stays collapsed until tapped.
 *  Expanded mode tracks a `closed` set so new GW teams stay open by default.
 *  `byGameweek`: team row count is the season total; the open body is one
 *  list of gameweeks (newest first). Each week starts open and collapses on tap. */
function WeeklyWaiversTiles({
  groups,
  teamLogoMap,
  kitIndexByEntry,
  defaultExpanded = false,
  byGameweek = false,
  failedClaims,
}) {
  const [open, setOpen] = useState(() => new Set())
  const [closed, setClosed] = useState(() => new Set())
  const toggle = (entry) => {
    if (defaultExpanded) {
      setClosed((prev) => {
        const next = new Set(prev)
        if (next.has(entry)) next.delete(entry)
        else next.add(entry)
        return next
      })
    } else {
      setOpen((prev) => {
        const next = new Set(prev)
        if (next.has(entry)) next.delete(entry)
        else next.add(entry)
        return next
      })
    }
  }

  return (
    <div className="waivers-weekly-grid waivers-weekly-grid--compact">
      {groups.map((g) => {
        const isOpen = defaultExpanded ? !closed.has(g.entry) : open.has(g.entry)
        const teamOrder = Math.min(...(g.moves || []).map(moveOrderKey))
        return (
          <article className="waivers-weekly-tile" key={g.entry}>
            <button
              type="button"
              className="waivers-weekly-tile__head"
              aria-expanded={isOpen}
              onClick={() => toggle(g.entry)}
            >
              {byGameweek ? null : Number.isFinite(teamOrder) ? (
                <span
                  className="waivers-weekly-tile__rank tabular"
                  title="First waiver run order this GW (1 = first)"
                >
                  {teamOrder}
                </span>
              ) : (
                <span className="waivers-weekly-tile__rank waivers-weekly-tile__rank--empty" aria-hidden="true" />
              )}
              <TeamAvatar
                entryId={g.leagueEntryId}
                name={g.teamName}
                size="sm"
                logoMap={teamLogoMap}
                kitIndexByEntry={kitIndexByEntry}
              />
              <span className="waivers-weekly-tile__team" title={g.teamName}>
                {standingsMobileTeamName(g.teamName)}
              </span>
              <span className="waivers-weekly-tile__count muted">
                {(g.moves || []).length}
              </span>
              <span className={'waivers-weekly-tile__caret' + (isOpen ? ' is-open' : '')} aria-hidden="true">
                ›
              </span>
            </button>
            {isOpen ? (
              byGameweek ? (
                <WeeklyWaiverGameweeks
                  gameweeks={g.gameweeks}
                  failedClaims={failedClaims}
                  entry={g.entry}
                />
              ) : (
                <div className="waivers-weekly-tile__moves">
                  <WaiverSwapList
                    moves={g.moves}
                    failedClaims={failedClaims}
                    entry={g.entry}
                  />
                </div>
              )
            ) : null}
          </article>
        )
      })}
    </div>
  )
}

/**
 * Section 1 wrapper.
 *  • Desktop: "All swaps" · "By team" · "Waiver summary"
 *    (By team tiles expanded by default).
 *  • Mobile/tablet: "All Swaps" · "By team" · "Waiver summary"
 *    (By team tiles expand by default on tablet; phone stays collapsed).
 * The gameweek pill sits beside the toggle. On By team it gains an "All"
 * option that lists every gameweek under each team. Other segments stay on
 * the selected gameweek. `summaryView` is the share card.
 */
export function WeeklyWaivers({
  groups,
  allGroups,
  failedClaims,
  teamLogoMap,
  kitIndexByEntry,
  emptyMessage,
  summaryView,
  gwOptions,
  gwValue,
  onGwChange,
  gwFieldLabel,
}) {
  const isMobile = useMobileLayout()
  /* Phone-narrow (≤767): collapsed By team. Tablet in the mobile shell
   * (768–1080): same tiles as phone, expanded by default. */
  const isPhoneNarrow = useMobileNarrowViewport()
  const [mobileView, setMobileView] = useState('flat')
  const [gwAll, setGwAll] = useState(false)

  const hasGroups = Boolean(groups && groups.length > 0)
  const gwPill = (byTeam) => (
    <WaiverGwPill
      byTeam={byTeam}
      gwOptions={gwOptions}
      gwValue={gwValue}
      gwAll={gwAll}
      onGwChange={onGwChange}
      onAllChange={setGwAll}
      gwFieldLabel={gwFieldLabel}
    />
  )

  if (isMobile) {
    const options = [
      { v: 'flat', label: 'All Swaps' },
      { v: 'tiles', label: 'By team' },
      ...(summaryView ? [{ v: 'summary', label: 'Waiver summary' }] : []),
    ]
    const byTeam = mobileView === 'tiles'
    const pill = gwPill(byTeam)
    const showAllTeams = byTeam && gwAll
    return (
      <div className="waivers-weekly-mobile">
        <div className="waivers-weekly__bar">
          <div
            className="waivers-toggle waivers-toggle--sm"
            role="tablist"
            aria-label="Weekly waivers mobile view"
          >
            {options.map((opt) => (
              <button
                key={opt.v}
                type="button"
                role="tab"
                aria-selected={mobileView === opt.v}
                className={'waivers-toggle__btn' + (mobileView === opt.v ? ' is-active' : '')}
                onClick={() => setMobileView(opt.v)}
              >
                {opt.label}
              </button>
            ))}
          </div>
          {pill ? <span className="waivers-weekly__gw">{pill}</span> : null}
        </div>
        {mobileView === 'summary' ? (
          summaryView
        ) : showAllTeams ? (
          allGroups?.length ? (
            <WeeklyWaiversTiles
              key="all"
              groups={allGroups}
              teamLogoMap={teamLogoMap}
              kitIndexByEntry={kitIndexByEntry}
              defaultExpanded={!isPhoneNarrow}
              byGameweek
              failedClaims={failedClaims}
            />
          ) : (
            <p className="muted muted--tight">No waiver or free-agency activity.</p>
          )
        ) : !hasGroups ? (
          <p className="muted muted--tight">{emptyMessage}</p>
        ) : mobileView === 'flat' ? (
          <WeeklyWaiversAllSwaps
            groups={groups}
            teamLogoMap={teamLogoMap}
            kitIndexByEntry={kitIndexByEntry}
            failedClaims={failedClaims}
          />
        ) : (
          <WeeklyWaiversTiles
            key="gw"
            groups={groups}
            teamLogoMap={teamLogoMap}
            kitIndexByEntry={kitIndexByEntry}
            defaultExpanded={!isPhoneNarrow}
            failedClaims={failedClaims}
          />
        )}
      </div>
    )
  }

  if (!hasGroups && !(gwAll && allGroups?.length)) {
    const pill = gwPill(false)
    return (
      <div className="waivers-weekly">
        {pill ? (
          <div className="waivers-weekly__bar waivers-weekly__bar--empty">
            <span className="waivers-weekly__gw">{pill}</span>
          </div>
        ) : null}
        <p className="muted muted--tight">{emptyMessage}</p>
      </div>
    )
  }

  return (
    <WeeklyWaiversTable
      groups={groups}
      allGroups={allGroups}
      teamLogoMap={teamLogoMap}
      kitIndexByEntry={kitIndexByEntry}
      gwPill={gwPill}
      summaryView={summaryView}
      gwAll={gwAll}
      failedClaims={failedClaims}
    />
  )
}

/* ── Section 2 · Waiver in / out team totals — condensed toggle ─────── */
export function WaiverTotalsToggle({
  waiverInPointsByTeam = [],
  waiverOutPointsByTeam = [],
  teamLogoMap,
  kitIndexByEntry,
}) {
  const [mode, setMode] = useState('in')
  const rows = useMemo(() => {
    const mapped =
      mode === 'in'
        ? waiverInPointsByTeam.map((r) => ({
            league_entry: r.league_entry,
            teamName: r.teamName,
            value: r.totalWaiverInPoints,
            count: r.waiverInCount,
            avg: r.averageWaiverInPerPlayer ?? 0,
          }))
        : waiverOutPointsByTeam.map((r) => ({
            league_entry: r.league_entry,
            teamName: r.teamName,
            value: r.totalDroppedGwPoints,
            count: r.waiverOutCount,
            avg: r.averageDroppedGwPoints ?? 0,
          }))
    return mapped.sort((a, b) => b.value - a.value)
  }, [mode, waiverInPointsByTeam, waiverOutPointsByTeam])
  const max = rows.reduce((m, r) => Math.max(m, r.value), 0)

  return (
    <div className="waivers-totals">
      <div className="waivers-toggle" role="tablist" aria-label="Waiver totals direction">
        {[
          { v: 'in', label: 'Picked up' },
          { v: 'out', label: 'Dropped' },
        ].map((opt) => (
          <button
            key={opt.v}
            type="button"
            role="tab"
            aria-selected={mode === opt.v}
            className={'waivers-toggle__btn' + (mode === opt.v ? ' is-active' : '')}
            onClick={() => setMode(opt.v)}
          >
            {opt.label}
          </button>
        ))}
      </div>
      <p className="waivers-totals__hint">
        {mode === 'in'
          ? 'Total FPL points scored by every player a team picked up (waiver or free agent), from pickup until they left.'
          : 'Sum of dropped players’ GW points in the week each waiver or free-agent swap hit (lower = cleaner exits).'}
      </p>
      <ol className="waivers-bars">
        <li className="waivers-bar-row waivers-bars-head" aria-hidden="true">
          <span />
          <span className="waivers-bar-row__team">Team</span>
          <span className="waivers-bar-row__track-head">
            {mode === 'in' ? 'Points in' : 'Points out'}
          </span>
          <span className="waivers-bar-row__val">Pts</span>
          <span className="waivers-bar-row__col">{mode === 'in' ? 'In' : 'Out'}</span>
          <span className="waivers-bar-row__col">Avg</span>
        </li>
        {rows.map((r) => {
          const pct = max > 0 ? Math.round((r.value / max) * 100) : 0
          return (
            <li className="waivers-bar-row" key={r.league_entry}>
              <TeamAvatar
                entryId={r.league_entry}
                name={r.teamName}
                size="sm"
                logoMap={teamLogoMap}
                kitIndexByEntry={kitIndexByEntry}
              />
              <span className="waivers-bar-row__team" title={r.teamName}>
                {firstWord(r.teamName)}
              </span>
              <span className="waivers-bar-row__track">
                <span className="waivers-bar-row__fill" style={{ width: pct + '%' }} />
              </span>
              <span className="waivers-bar-row__val tabular">{r.value}</span>
              <span className="waivers-bar-row__col tabular muted">{r.count}</span>
              <span className="waivers-bar-row__col tabular muted">
                {Number(r.avg).toFixed(1)}
              </span>
            </li>
          )
        })}
      </ol>
    </div>
  )
}

/* ── Section 3 · First waiver picks tracker — fixed-height scroll ─────── */

const FIRST_PICKS_HINT = {
  slot: 'Who held waiver slot #1 each gameweek — newest first.',
  all: 'Each manager’s first waiver.',
  season: 'First-waiver +/− by team.',
}

function FirstWaiverDelta({ value }) {
  const missing = value == null || !Number.isFinite(value)
  const tone = missing || value === 0
    ? ''
    : value > 0
      ? ' waivers-first__delta--up'
      : ' waivers-first__delta--down'
  return (
    <span className={'waivers-first__delta tabular' + tone + (missing ? ' is-missing' : '')}>
      {formatSignedPoints(value)}
    </span>
  )
}

function FirstPickCrest({ row, teamLogoMap, kitIndexByEntry }) {
  return (
    <td className="waivers-first__pick">
      <TeamAvatar
        entryId={row.leagueEntryId ?? row.entry}
        name={row.teamName}
        size="sm"
        logoMap={teamLogoMap}
        kitIndexByEntry={kitIndexByEntry}
      />
    </td>
  )
}

function FirstPickPlayer({ row, dir }) {
  const pts = typeof row.pickedUpPlayerGwPoints === 'number' ? row.pickedUpPlayerGwPoints : '—'
  return (
    <>
      <td>
        <WvPlayerCell
          element={row.element_in}
          name={row.pickedName}
          badgeUrl={row.pickedBadgeUrl}
          teamShort={row.pickedTeamShort}
          pos={row.pickedPos}
          dir={dir}
        />
      </td>
      <td className="waivers-table__num tabular">
        <span className="waivers-pts">{pts}</span>
      </td>
      <td className="waivers-table__num">
        <FirstWaiverDelta value={firstWaiverDelta(row)} />
      </td>
    </>
  )
}

export function FirstWaiverPicks({
  rows = [],
  waiverRows = [],
  teamLogoMap,
  kitIndexByEntry,
  emptyMessage,
}) {
  const [view, setView] = useState('slot')
  const [pickedGw, setPickedGw] = useState(null)
  const [openId, setOpenId] = useState(null)
  const isMobile = useMobileLayout()
  const gwOptions = useMemo(() => firstWaiverGameweeks(waiverRows), [waiverRows])
  const selectedGw = gwOptions.includes(Number(pickedGw))
    ? Number(pickedGw)
    : gwOptions.length
      ? gwOptions[gwOptions.length - 1]
      : null
  const allRows = useMemo(
    () => (selectedGw == null ? [] : firstWaiversForGameweek(waiverRows, selectedGw)),
    [waiverRows, selectedGw],
  )
  const season = useMemo(() => firstWaiverSeasonTotals(waiverRows), [waiverRows])
  const hasRows = rows.length > 0 || gwOptions.length > 0 || season.length > 0

  return (
    <>
      <p className="tile-hint muted tile-hint--tight">{FIRST_PICKS_HINT[view]}</p>
      {hasRows ? (
        <div className="waivers-first__bar">
          <div className="waivers-toggle" role="tablist" aria-label="First waiver picks">
            {[
              { v: 'slot', label: '1st Waiver' },
              { v: 'all', label: 'All teams' },
              { v: 'season', label: 'Season' },
            ].map((opt) => (
              <button
                key={opt.v}
                type="button"
                role="tab"
                aria-selected={view === opt.v}
                className={'waivers-toggle__btn' + (view === opt.v ? ' is-active' : '')}
                onClick={() => setView(opt.v)}
              >
                {opt.label}
              </button>
            ))}
          </div>
          {view === 'all' && selectedGw != null ? (
            <span className="waivers-first__gw">
              <CompactSelectPill
                ariaLabel="First waiver picks game week"
                align="right"
                isActive={false}
                value={String(selectedGw)}
                onChange={setPickedGw}
                options={gwOptions.map((gw) => ({
                  value: String(gw),
                  label: gameWeekShortLabel(gw),
                }))}
              />
            </span>
          ) : null}
        </div>
      ) : null}
      {!hasRows ? (
        <p className="muted muted--tight">{emptyMessage}</p>
      ) : (
        <div className="waivers-first">
          <div className={view === 'slot' ? 'waivers-first__scroll' : undefined}>
            {view === 'season' ? (
              <table className="waivers-table waivers-first__table waivers-first__table--season">
                <colgroup>
                  <col className="waivers-first__col-gw" />
                  <col className="waivers-first__col-pick" />
                  <col className="waivers-first__col-player" />
                  <col className="waivers-first__col-delta" />
                </colgroup>
                <thead>
                  <tr>
                    <th className="waivers-table__num">#</th>
                    <th className="waivers-first__pick-head">
                      <span className="visually-hidden">Team</span>
                    </th>
                    <th>Team</th>
                    <th className="waivers-table__num">+/-</th>
                  </tr>
                </thead>
                <tbody>
                  {season.map((team, i) => (
                    <tr key={team.entry}>
                      <td className="waivers-table__num tabular fw-700">{i + 1}</td>
                      <FirstPickCrest
                        row={team}
                        teamLogoMap={teamLogoMap}
                        kitIndexByEntry={kitIndexByEntry}
                      />
                      <td>
                        <span className="waivers-player__name" title={team.teamName}>
                          {standingsMobileTeamName(team.teamName)}
                        </span>
                      </td>
                      <td className="waivers-table__num">
                        <FirstWaiverDelta value={team.total} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : view === 'all' && !allRows.length ? (
              <p className="muted muted--tight">No successful waivers in GW {selectedGw}.</p>
            ) : (
              <table className="waivers-table waivers-first__table waivers-first__table--week">
                <colgroup>
                  <col className="waivers-first__col-gw" />
                  <col className="waivers-first__col-pick" />
                  <col className="waivers-first__col-player" />
                  <col className="waivers-first__col-pts" />
                  <col className="waivers-first__col-delta" />
                </colgroup>
                <thead>
                  <tr>
                    <th className="waivers-table__num">GW</th>
                    <th className="waivers-first__pick-head">Pick</th>
                    <th>Player</th>
                    <th className="waivers-table__num">Pts</th>
                    <th className="waivers-table__num">+/-</th>
                  </tr>
                </thead>
                <tbody>
                  {(view === 'all' ? allRows : rows).map((r) => {
                    const expandable = isMobile && Boolean(r.droppedName)
                    const open = expandable && openId === r.transactionId
                    const toggle = (event) => {
                      if (event.target.closest('button, a')) return
                      setOpenId(open ? null : r.transactionId)
                    }
                    return (
                      <Fragment key={view === 'all' ? r.transactionId : r.gameweek}>
                        <tr
                          className={
                            open
                              ? 'waivers-first__tap waivers-first__row--open'
                              : expandable
                                ? 'waivers-first__tap'
                                : undefined
                          }
                          aria-expanded={expandable ? open : undefined}
                          onClick={expandable ? toggle : undefined}
                        >
                          <td className="waivers-table__num tabular fw-700">{r.gameweek}</td>
                          <FirstPickCrest
                            row={r}
                            teamLogoMap={teamLogoMap}
                            kitIndexByEntry={kitIndexByEntry}
                          />
                          <FirstPickPlayer row={r} dir={open ? 'in' : undefined} />
                        </tr>
                        {open ? (
                          <tr className="waivers-first__drop" onClick={toggle}>
                            <td />
                            <td />
                            <td>
                              <WvPlayerCell
                                element={r.element_out}
                                name={r.droppedName}
                                badgeUrl={r.droppedBadgeUrl}
                                teamShort={r.droppedTeamShort}
                                pos={r.droppedPos}
                                dir="out"
                              />
                            </td>
                            <td className="waivers-table__num tabular">
                              <span className="waivers-pts">
                                {typeof r.droppedPlayerGwPoints === 'number'
                                  ? r.droppedPlayerGwPoints
                                  : '—'}
                              </span>
                            </td>
                            <td />
                          </tr>
                        ) : null}
                      </Fragment>
                    )
                  })}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}
    </>
  )
}

/* ── Section 4 · Best pickups + Most waivered — combined toggle ─────── */
export function WaiverPickupsToggle({
  bestRows = [],
  mostRows = [],
  teamLogoMap,
  kitIndexByEntry,
  emptyMessage,
}) {
  const [mode, setMode] = useState('best')
  const list = mode === 'best' ? bestRows : mostRows
  if (!bestRows.length && !mostRows.length) {
    return <p className="muted muted--tight">{emptyMessage}</p>
  }
  return (
    <div className="waivers-pickups">
      <div className="waivers-toggle" role="tablist" aria-label="Pickup leaderboard mode">
        {[
          { v: 'best', label: 'Best pickups' },
          { v: 'most', label: 'Most waivered' },
        ].map((opt) => (
          <button
            key={opt.v}
            type="button"
            role="tab"
            aria-selected={mode === opt.v}
            className={'waivers-toggle__btn' + (mode === opt.v ? ' is-active' : '')}
            onClick={() => setMode(opt.v)}
          >
            {opt.label}
          </button>
        ))}
      </div>
      <p className="waivers-totals__hint">
        {mode === 'best'
          ? 'Top player–team pairs by total FPL points from each waiver or free-agent add until they left the squad.'
          : 'Players claimed off waivers or as a free agent the most this season.'}
      </p>
      <ol className="waivers-rank-list">
        {mode === 'best'
          ? list.map((r, i) => (
              <li
                className="waivers-rank-row waivers-rank-row--best"
                key={`${r.entry}-${r.elementId}`}
              >
                <span className="waivers-rank-row__rank tabular">{r.rank ?? i + 1}</span>
                <span className="waivers-player-with-fa">
                  <WvPlayerCell
                    element={r.elementId}
                    name={r.playerName}
                    badgeUrl={r.badgeUrl}
                    teamShort={r.teamShort}
                    pos={r.pos}
                  />
                  {r.freeAgentStints > 0 ? (
                    <span className="waivers-fa-tag">FA</span>
                  ) : null}
                </span>
                <span className="waivers-rank-row__meta">
                  <span className="waivers-rank-row__owner-name">{firstWord(r.teamName)}</span>
                  <span className="waivers-rank-row__range muted">
                    GW {r.firstGw}–{r.lastGw}
                    {r.waiverStints > 1 ? ` · ${r.waiverStints}×` : ''}
                  </span>
                </span>
                <span className="waivers-pts waivers-pts--lg">{r.totalPointsForTeam}</span>
                <span className="waivers-rank-row__crest">
                  <TeamAvatar
                    entryId={r.leagueEntryId}
                    name={r.teamName}
                    size="sm"
                    logoMap={teamLogoMap}
                    kitIndexByEntry={kitIndexByEntry}
                  />
                </span>
              </li>
            ))
          : list.map((r, i) => (
              <li className="waivers-rank-row" key={r.elementId}>
                <span className="waivers-rank-row__rank tabular">{i + 1}</span>
                <WvPlayerCell
                  element={r.elementId}
                  name={r.web_name}
                  badgeUrl={r.badgeUrl}
                  teamShort={r.teamShort}
                  pos={r.pos}
                />
                <span aria-hidden />
                <span className="waivers-pts waivers-pts--lg">{r.claims}</span>
              </li>
            ))}
      </ol>
    </div>
  )
}

/** Explains waiver lag: live FPL overlay vs waiting on the static ingest deploy. */
export function WaiverFreshnessBanner({ notice }) {
  if (!notice) return null
  const isStale = notice.kind === 'stale'
  return (
    <div
      className={isStale ? 'data-banner data-banner--error' : 'data-banner'}
      role={isStale ? 'alert' : 'status'}
    >
      <strong>{notice.title}</strong> {notice.message}
    </div>
  )
}
