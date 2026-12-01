import { sortGroupsByFirstWaiverOrder, sortMovesWaiverThenFa } from './waiverMovesSort.js'

/**
 * League waiver run order for one gameweek. Same keys as First Waiver Picks:
 * `waiverWireIndex`, then `added`, then `transactionId` on cleared waivers.
 *
 * @param {object[]} waiverRows
 * @returns {Map<number | string, number>}
 */
function waiverRunRankByTxId(waiverRows) {
  const leagueRunOrder = [...waiverRows].sort((a, b) => {
    const ia = Number(a.waiverWireIndex)
    const ib = Number(b.waiverWireIndex)
    const aHas = Number.isFinite(ia)
    const bHas = Number.isFinite(ib)
    if (aHas && bHas && ia !== ib) return ia - ib
    if (aHas && !bHas) return -1
    if (!aHas && bHas) return 1
    if (!aHas && !bHas) {
      const da = a.added ? Date.parse(a.added) : 0
      const db = b.added ? Date.parse(b.added) : 0
      if (da !== db) return da - db
    }
    return (Number(a.transactionId) || 0) - (Number(b.transactionId) || 0)
  })
  return new Map(leagueRunOrder.map((r, i) => [txKey(r.transactionId), i + 1]))
}

function txKey(id) {
  const n = Number(id)
  return Number.isFinite(n) ? n : String(id ?? '')
}

/**
 * FPL entry id → league entry id, plus standings rank, from the form-select teams.
 *
 * @param {Array<{ id?: number, fplEntryId?: number | null, rank?: number }> | null | undefined} teams
 */
export function fplEntryLeagueLookup(teams) {
  const fplToLeague = new Map()
  const rankByFpl = new Map()
  for (const t of teams ?? []) {
    if (t?.fplEntryId == null) continue
    const fpl = Number(t.fplEntryId)
    if (!Number.isFinite(fpl)) continue
    fplToLeague.set(fpl, t.id)
    const rank = Number(t.rank)
    if (Number.isFinite(rank)) rankByFpl.set(fpl, rank)
  }
  return { fplToLeague, rankByFpl }
}

/**
 * One gameweek of waiver / free-agency swaps, grouped by team and ordered the
 * same way as the Weekly waivers “By team” list (earliest league waiver run
 * first; moves waivers-first then free agency).
 *
 * @param {object[] | null | undefined} rows
 * @param {number} gw
 * @param {Map<number, number>} fplToLeague
 */
export function buildWaiverGroupsForGameweek(rows, gw, fplToLeague) {
  const gwNum = Number(gw)
  if (!rows?.length || !Number.isFinite(gwNum)) return []
  const inGw = rows.filter((r) => Number(r.gameweek) === gwNum)
  if (!inGw.length) return []
  const waiverRunRank = waiverRunRankByTxId(
    inGw.filter((r) => r.transactionKind === 'w'),
  )
  const byEntry = new Map()
  for (const r of inGw) {
    const k = r.entry
    if (!byEntry.has(k)) {
      const leagueEntryId = fplToLeague.get(Number(k)) ?? Number(k)
      byEntry.set(k, {
        entry: k,
        leagueEntryId,
        teamName: r.teamName,
        moves: [],
      })
    }
    const waiverProcessOrder =
      r.transactionKind === 'w'
        ? (waiverRunRank.get(txKey(r.transactionId)) ?? null)
        : null
    byEntry.get(k).moves.push({ ...r, waiverProcessOrder })
  }
  for (const g of byEntry.values()) {
    g.moves.sort(sortMovesWaiverThenFa)
  }
  return sortGroupsByFirstWaiverOrder([...byEntry.values()])
}

/**
 * Every team that has made a waiver or free-agency swap, with moves grouped
 * by gameweek, newest gameweek first. Team order follows standings rank, then
 * name. `moves` is the flat total (the team-row count badge).
 *
 * @param {object[] | null | undefined} rows
 * @param {Map<number, number>} fplToLeague
 * @param {Map<number, number>} [rankByFpl]
 */
export function buildWaiverTeamsAllGameweeks(rows, fplToLeague, rankByFpl = new Map()) {
  if (!rows?.length) return []
  const gws = [
    ...new Set(
      rows
        .map((r) => Number(r.gameweek))
        .filter((g) => Number.isFinite(g)),
    ),
  ].sort((a, b) => b - a)

  const byEntry = new Map()
  for (const gw of gws) {
    for (const g of buildWaiverGroupsForGameweek(rows, gw, fplToLeague)) {
      let team = byEntry.get(g.entry)
      if (!team) {
        team = {
          entry: g.entry,
          leagueEntryId: g.leagueEntryId,
          teamName: g.teamName,
          moves: [],
          gameweeks: [],
        }
        byEntry.set(g.entry, team)
      }
      team.gameweeks.push({ gw, moves: g.moves })
      team.moves.push(...g.moves)
    }
  }

  return [...byEntry.values()].sort((a, b) => {
    const ra = rankByFpl.get(Number(a.entry))
    const rb = rankByFpl.get(Number(b.entry))
    const aHas = Number.isFinite(ra)
    const bHas = Number.isFinite(rb)
    if (aHas && bHas && ra !== rb) return ra - rb
    if (aHas && !bHas) return -1
    if (!aHas && bHas) return 1
    return (a.teamName || '').localeCompare(b.teamName || '', undefined, {
      sensitivity: 'base',
    })
  })
}
