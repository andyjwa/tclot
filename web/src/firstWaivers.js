/**
 * Each manager's first successful waiver of a gameweek, and the season
 * running total of those swaps' plus/minus.
 *
 * First waiver = the successful claim (kind `w`) with the best priority
 * that week. FPL `priority` 1 is the top of that manager's list. Free
 * agency and failed bids are ignored. A lower wire index, then earlier
 * `added`, breaks a missing or tied priority.
 *
 * +/- is the player-in GW points minus the player-out GW points. Either
 * side missing (live week not scored yet) makes the delta unknown.
 */

function priorityRank(row) {
  const p = Number(row?.waiverPriority)
  return Number.isFinite(p) ? p : Infinity
}

function wireIndex(row) {
  const n = Number(row?.waiverWireIndex)
  return Number.isFinite(n) ? n : Infinity
}

function addedMs(row) {
  const n = row?.added ? Date.parse(row.added) : 0
  return Number.isFinite(n) ? n : 0
}

/** True when `a` should be kept over `b` as this manager's first waiver. */
function isEarlierClaim(a, b) {
  const pa = priorityRank(a)
  const pb = priorityRank(b)
  if (pa !== pb) return pa < pb
  const ia = wireIndex(a)
  const ib = wireIndex(b)
  if (ia !== ib) return ia < ib
  const ta = addedMs(a)
  const tb = addedMs(b)
  if (ta !== tb) return ta < tb
  return (Number(a?.transactionId) || 0) < (Number(b?.transactionId) || 0)
}

/**
 * @param {object | null | undefined} row
 * @returns {number | null}
 */
export function firstWaiverDelta(row) {
  const inn = row?.pickedUpPlayerGwPoints
  const out = row?.droppedPlayerGwPoints
  if (typeof inn !== 'number' || typeof out !== 'number') return null
  if (!Number.isFinite(inn) || !Number.isFinite(out)) return null
  return inn - out
}

/**
 * One successful waiver per manager for `gw`, in league wire order.
 *
 * @param {object[] | null | undefined} rows decorated waiver / FA rows
 * @param {number | string} gw
 */
export function firstWaiversForGameweek(rows, gw) {
  const gwNum = Number(gw)
  if (!Number.isFinite(gwNum)) return []
  const byEntry = new Map()
  for (const row of rows || []) {
    if (!row || row.failed || row.transactionKind !== 'w') continue
    if (Number(row.gameweek) !== gwNum) continue
    const entry = Number(row.entry)
    if (!Number.isFinite(entry)) continue
    const prev = byEntry.get(entry)
    if (!prev || isEarlierClaim(row, prev)) byEntry.set(entry, row)
  }
  return [...byEntry.values()].sort((a, b) => {
    const ia = wireIndex(a)
    const ib = wireIndex(b)
    if (ia !== ib) return ia - ib
    return (Number(a.transactionId) || 0) - (Number(b.transactionId) || 0)
  })
}

/**
 * Gameweeks that have at least one successful waiver, oldest first.
 * Free agency and failed bids are ignored.
 *
 * @param {object[] | null | undefined} rows
 * @returns {number[]}
 */
export function firstWaiverGameweeks(rows) {
  const gws = new Set()
  for (const row of rows || []) {
    if (!row || row.failed || row.transactionKind !== 'w') continue
    const gw = Number(row.gameweek)
    if (Number.isFinite(gw) && gw >= 1) gws.add(gw)
  }
  return [...gws].sort((a, b) => a - b)
}

/** Latest gameweek with a successful waiver, or null when there are none. */
export function latestFirstWaiverGameweek(rows) {
  const gws = firstWaiverGameweeks(rows)
  return gws.length ? gws[gws.length - 1] : null
}

/**
 * Every manager's first waiver, newest gameweek first. Within a week the
 * order is the league wire (the same run as the weekly list).
 *
 * @param {object[] | null | undefined} rows
 */
export function firstWaiversNewestFirst(rows) {
  return [...firstWaiverGameweeks(rows)]
    .reverse()
    .flatMap((gw) => firstWaiversForGameweek(rows, gw))
}

/**
 * Season total of first-waiver +/- per team. `total` sums only weeks where
 * both GW points are known. `count` is every first waiver, scored or not.
 * Ranked by total (unknown totals last), then count, then name.
 *
 * @param {object[] | null | undefined} rows
 */
export function firstWaiverSeasonTotals(rows) {
  const gws = new Set()
  for (const row of rows || []) {
    if (!row || row.failed || row.transactionKind !== 'w') continue
    const gw = Number(row.gameweek)
    if (Number.isFinite(gw)) gws.add(gw)
  }
  const byEntry = new Map()
  for (const gw of gws) {
    for (const row of firstWaiversForGameweek(rows, gw)) {
      const entry = Number(row.entry)
      let team = byEntry.get(entry)
      if (!team) {
        team = {
          entry,
          leagueEntryId: row.leagueEntryId ?? null,
          teamName: row.teamName || `Team ${entry}`,
          total: 0,
          count: 0,
          scored: 0,
        }
        byEntry.set(entry, team)
      }
      if (team.leagueEntryId == null && row.leagueEntryId != null) {
        team.leagueEntryId = row.leagueEntryId
      }
      team.count += 1
      const delta = firstWaiverDelta(row)
      if (delta != null) {
        team.total += delta
        team.scored += 1
      }
    }
  }
  return [...byEntry.values()]
    .map((team) => ({
      ...team,
      total: team.scored > 0 ? team.total : null,
    }))
    .sort((a, b) => {
      const aScore = a.total == null ? -Infinity : a.total
      const bScore = b.total == null ? -Infinity : b.total
      if (aScore !== bScore) return bScore - aScore
      if (a.count !== b.count) return b.count - a.count
      return (a.teamName || '').localeCompare(b.teamName || '', undefined, {
        sensitivity: 'base',
      })
    })
}

/** `5` → `+5`, `-2` → `-2`, missing → `—`. */
export function formatSignedPoints(value) {
  if (value == null || !Number.isFinite(Number(value))) return '—'
  const n = Number(value)
  if (n > 0) return `+${n}`
  return String(n)
}
