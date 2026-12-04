/**
 * Failed waiver claims for the Weekly waivers list.
 *
 * FPL Draft `transactions` includes unsuccessful waiver bids: kind `w` and a
 * result other than `a` (accepted). `di` is invalid, `do` is outbid / dropped
 * because a higher bid won. `p` is still pending and is not a failure.
 *
 * This is display-only. Waiver stats and totals stay on accepted swaps.
 */
import { fplElementWebName } from './fplElementNames.js'
import { firstWord } from './teamNameUtils.js'

function txTime(t) {
  const n = Date.parse(t?.added ?? '')
  return Number.isFinite(n) ? n : 0
}

function wireIndex(t) {
  if (t == null || t.index == null || t.index === '') return null
  const n = Number(t.index)
  return Number.isFinite(n) ? n : null
}

/** Pending claims are not failures. */
function isPendingResult(result) {
  return String(result ?? '').toLowerCase() === 'p'
}

/**
 * @param {object | null | undefined} t
 * @returns {boolean}
 */
export function isFailedWaiverClaim(t) {
  if (!t || t.kind !== 'w') return false
  if (t.result == null || t.result === 'a' || isPendingResult(t.result)) return false
  const gw = Number(t.event)
  if (!Number.isFinite(gw) || gw < 1) return false
  const elementIn = Number(t.element_in)
  if (!Number.isFinite(elementIn) || elementIn <= 0) return false
  const entry = Number(t.entry)
  if (!Number.isFinite(entry)) return false
  return true
}

/** Prefer the waiver that actually ran first when two accepted rows exist. */
function preferWinner(a, b) {
  const ia = wireIndex(a)
  const ib = wireIndex(b)
  if (ia != null && ib != null && ia !== ib) return ia < ib ? a : b
  if (ia != null && ib == null) return a
  if (ia == null && ib != null) return b
  const ta = txTime(a)
  const tb = txTime(b)
  if (ta !== tb) return ta < tb ? a : b
  return (Number(a.id) || 0) <= (Number(b.id) || 0) ? a : b
}

function compareFailedClaims(a, b) {
  const gw = (Number(a.gameweek) || 0) - (Number(b.gameweek) || 0)
  if (gw !== 0) return gw
  const ia = a.waiverWireIndex
  const ib = b.waiverWireIndex
  const aHas = Number.isFinite(ia)
  const bHas = Number.isFinite(ib)
  if (aHas && bHas && ia !== ib) return ia - ib
  if (aHas && !bHas) return -1
  if (!aHas && bHas) return 1
  const ta = a.added ? Date.parse(a.added) : 0
  const tb = b.added ? Date.parse(b.added) : 0
  if (ta !== tb) return ta - tb
  return (Number(a.transactionId) || 0) - (Number(b.transactionId) || 0)
}

/**
 * Successful waiver (kind `w`, result `a`) that took this player in the same
 * gameweek, if someone other than the bidder did.
 *
 * @param {object[] | null | undefined} transactions
 * @returns {Map<string, object>}
 */
function winnersByElementGw(transactions) {
  const map = new Map()
  for (const t of transactions || []) {
    if (!t || t.kind !== 'w' || t.result !== 'a') continue
    const gw = Number(t.event)
    const elementIn = Number(t.element_in)
    if (!Number.isFinite(gw) || gw < 1 || !Number.isFinite(elementIn) || elementIn <= 0) {
      continue
    }
    const key = `${gw}:${elementIn}`
    const prev = map.get(key)
    map.set(key, prev ? preferWinner(prev, t) : t)
  }
  return map
}

/**
 * @param {object[] | null | undefined} transactions draft API league transactions
 * @returns {Array<{
 *   transactionId: number,
 *   entry: number,
 *   gameweek: number,
 *   element_in: number,
 *   result: string,
 *   added: string | null,
 *   waiverWireIndex: number | null,
 *   winnerEntry: number | null,
 * }>}
 */
export function failedWaiverClaimsFromTransactions(transactions) {
  if (!Array.isArray(transactions)) return []
  const winners = winnersByElementGw(transactions)
  const out = []
  for (const t of transactions) {
    if (!isFailedWaiverClaim(t)) continue
    const gw = Number(t.event)
    const elementIn = Number(t.element_in)
    const entry = Number(t.entry)
    const winner = winners.get(`${gw}:${elementIn}`)
    const winnerEntry = winner != null ? Number(winner.entry) : null
    out.push({
      transactionId: Number(t.id),
      entry,
      gameweek: gw,
      element_in: elementIn,
      result: t.result,
      added: t.added ?? null,
      waiverWireIndex: wireIndex(t),
      // A manager's own accepted claim of the same player is not "who won him".
      winnerEntry:
        winnerEntry != null && Number.isFinite(winnerEntry) && winnerEntry !== entry
          ? winnerEntry
          : null,
    })
  }
  out.sort(compareFailedClaims)
  return out
}

function indexLeagueEntries(leagueEntries) {
  const byAnyId = new Map()
  for (const e of leagueEntries || []) {
    if (!e || e.id == null) continue
    byAnyId.set(Number(e.id), e)
    if (e.entry_id != null) byAnyId.set(Number(e.entry_id), e)
  }
  return byAnyId
}

/**
 * Attach team and player labels used by the Weekly waivers lines.
 *
 * @param {object[] | null | undefined} claims
 * @param {{
 *   leagueEntries?: object[],
 *   elements?: object[],
 *   plTeams?: object[],
 * }} [ctx]
 */
export function decorateFailedWaiverClaims(
  claims,
  { leagueEntries = [], elements = [], plTeams = [] } = {},
) {
  const byEntry = indexLeagueEntries(leagueEntries)
  const elemById = new Map((elements || []).map((e) => [Number(e.id), e]))
  const teamById = new Map((plTeams || []).map((t) => [Number(t.id), t]))
  return (claims || []).map((c) => {
    const manager = byEntry.get(Number(c.entry))
    const el = elemById.get(Number(c.element_in))
    const pl = el ? teamById.get(Number(el.team)) : null
    const winner = c.winnerEntry != null ? byEntry.get(Number(c.winnerEntry)) : null
    return {
      ...c,
      leagueEntryId: manager?.id != null ? Number(manager.id) : null,
      teamName: String(manager?.entry_name ?? '').trim() || `Team ${c.entry}`,
      playerName: fplElementWebName(el, c.element_in),
      playerWebName: el?.web_name ?? null,
      playerTeamShort: pl?.short_name ?? null,
      winnerLeagueEntryId: winner?.id != null ? Number(winner.id) : null,
      winnerTeamName:
        c.winnerEntry == null
          ? null
          : String(winner?.entry_name ?? '').trim() || `Team ${c.winnerEntry}`,
    }
  })
}

/**
 * Static ingest wins on transaction id. Live rows fill claims the build
 * has not written yet.
 *
 * @param {object[] | null | undefined} staticClaims
 * @param {object[] | null | undefined} liveClaims
 */
export function mergeFailedWaiverClaims(staticClaims, liveClaims) {
  const byId = new Map()
  const extras = []
  for (const c of staticClaims || []) {
    const id = Number(c?.transactionId)
    if (Number.isFinite(id)) byId.set(id, c)
    else extras.push(c)
  }
  for (const c of liveClaims || []) {
    const id = Number(c?.transactionId)
    if (Number.isFinite(id)) {
      if (!byId.has(id)) byId.set(id, c)
    } else {
      extras.push(c)
    }
  }
  return [...byId.values(), ...extras].sort(compareFailedClaims)
}

/**
 * @param {object[] | null | undefined} claims
 * @param {{ gameweek?: number | string | null, entry?: number | string | null }} [filter]
 */
export function selectFailedWaiverClaims(claims, { gameweek, entry } = {}) {
  const gw = gameweek == null || gameweek === '' ? null : Number(gameweek)
  const en = entry == null || entry === '' ? null : Number(entry)
  return (claims || []).filter((c) => {
    if (gw != null && Number(c?.gameweek) !== gw) return false
    if (en != null && Number(c?.entry) !== en) return false
    return true
  })
}

/**
 * Managers who failed to claim the player this successful waiver brought in.
 * Wire order, each manager once. Empty for free agency, for a player nobody
 * else won on waivers, and when this row is not that win.
 *
 * @param {object[] | null | undefined} claims decorated failed claims
 * @param {{ transactionKind?: string, gameweek?: number, element_in?: number, entry?: number } | null | undefined} move
 * @returns {Array<{ entry: number, leagueEntryId: number | null, teamName: string, shortName: string }>}
 */
export function failedBiddersForMove(claims, move) {
  if (!move || move.transactionKind !== 'w') return []
  const gw = Number(move.gameweek)
  const elementIn = Number(move.element_in)
  const winner = Number(move.entry)
  if (!Number.isFinite(gw) || !Number.isFinite(elementIn) || !Number.isFinite(winner)) {
    return []
  }
  const bidders = []
  const seen = new Set()
  for (const c of claims || []) {
    if (Number(c?.gameweek) !== gw || Number(c?.element_in) !== elementIn) continue
    if (Number(c?.winnerEntry) !== winner) continue
    const entry = Number(c.entry)
    if (!Number.isFinite(entry) || entry === winner || seen.has(entry)) continue
    seen.add(entry)
    const teamName = String(c.teamName || '').trim() || `Team ${entry}`
    const shortName = firstWord(teamName) || teamName
    const leagueEntryId = Number(c.leagueEntryId)
    bidders.push({
      entry,
      leagueEntryId: Number.isFinite(leagueEntryId) ? leagueEntryId : null,
      teamName,
      shortName,
    })
  }
  return bidders
}

/** @param {string | null | undefined} search `location.search` */
export function failedBidStyle(search) {
  const value = new URLSearchParams(search || '').get('failedStyle')
  if (value === 'crests' || value === 'pill') return value
  return null
}
