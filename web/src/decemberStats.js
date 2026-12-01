/**
 * December league slice for the Standings → Win December tab.
 *
 * A gameweek counts as December when its Premier League kickoffs
 * (America/Toronto) mostly fall in December. A tie follows the earliest
 * kickoff, so a week is never counted twice. A gameweek with no kickoff
 * uses the draft event deadline in the same timezone.
 *
 * H2H rows and waiver swaps are the same feeds the table and Waivers tab
 * already use. Player-level December scoring is not in those feeds, so
 * there is no player top-scorer stat.
 */

import { torontoCalendar } from './christmasTheme.js'

const FORM_LAST_N = 5

/**
 * @param {string | number | Date | null | undefined} instant
 * @returns {number | null} 1–12
 */
export function torontoMonth(instant) {
  const ms = instant instanceof Date ? instant.getTime() : Date.parse(String(instant ?? ''))
  if (!Number.isFinite(ms)) return null
  const { month } = torontoCalendar(new Date(ms))
  return Number.isFinite(month) ? month : null
}

/**
 * @param {object | object[] | null | undefined} fixtures
 * @returns {object[]}
 */
function fixtureList(fixtures) {
  if (Array.isArray(fixtures)) return fixtures
  if (Array.isArray(fixtures?.fixtures)) return fixtures.fixtures
  return []
}

/**
 * @param {object | object[] | null | undefined} events
 * @returns {object[]}
 */
function eventList(events) {
  if (Array.isArray(events)) return events
  if (Array.isArray(events?.events)) return events.events
  if (Array.isArray(events?.data)) return events.data
  return []
}

/**
 * Month a gameweek belongs to. `kicks` are `{ month, ms }` in any order.
 * The month with the most kickoffs wins. A tie goes to the earliest kickoff
 * when that kickoff's month is tied; otherwise the lower month number.
 *
 * @param {{ month: number, ms: number }[]} kicks
 * @returns {number | null}
 */
export function monthOfKickoffs(kicks) {
  if (!kicks?.length) return null
  const counts = new Map()
  let earliest = kicks[0]
  for (const kick of kicks) {
    counts.set(kick.month, (counts.get(kick.month) || 0) + 1)
    if (kick.ms < earliest.ms) earliest = kick
  }
  let bestCount = -1
  for (const count of counts.values()) {
    if (count > bestCount) bestCount = count
  }
  const tied = [...counts.entries()]
    .filter(([, count]) => count === bestCount)
    .map(([month]) => month)
  if (tied.includes(earliest.month)) return earliest.month
  return Math.min(...tied)
}

/**
 * Gameweek numbers whose matches fall in December (America/Toronto).
 *
 * @param {object | object[] | null | undefined} fixtures Classic `fixtures.json`.
 * @param {object | object[] | null | undefined} [events] Draft bootstrap events, used
 *   only for gameweeks that have no kickoff time.
 * @returns {Set<number>}
 */
export function decemberGameweeks(fixtures, events) {
  /** @type {Map<number, { month: number, ms: number }[]>} */
  const byGw = new Map()
  for (const fixture of fixtureList(fixtures)) {
    const event = Number(fixture?.event)
    if (!Number.isFinite(event) || event < 1) continue
    const ms = Date.parse(String(fixture?.kickoff_time ?? ''))
    const month = torontoMonth(fixture?.kickoff_time)
    if (month == null || !Number.isFinite(ms)) continue
    if (!byGw.has(event)) byGw.set(event, [])
    byGw.get(event).push({ month, ms })
  }

  const out = new Set()
  for (const [event, kicks] of byGw) {
    if (monthOfKickoffs(kicks) === 12) out.add(event)
  }

  for (const event of eventList(events)) {
    const id = Number(event?.id)
    if (!Number.isFinite(id) || id < 1 || byGw.has(id)) continue
    if (torontoMonth(event?.deadline_time) === 12) out.add(id)
  }
  return out
}

/**
 * @param {number[]} gameweeks
 * @returns {string}
 */
export function formatDecemberGwLabel(gameweeks) {
  const sorted = [...new Set(gameweeks.map(Number).filter((n) => Number.isFinite(n)))].sort(
    (a, b) => a - b,
  )
  if (!sorted.length) return ''
  const ranges = []
  let start = sorted[0]
  let prev = sorted[0]
  for (const gw of sorted.slice(1)) {
    if (gw === prev + 1) {
      prev = gw
      continue
    }
    ranges.push(start === prev ? `GW ${start}` : `GW ${start}–${prev}`)
    start = prev = gw
  }
  ranges.push(start === prev ? `GW ${start}` : `GW ${start}–${prev}`)
  return ranges.join(', ')
}

function pointsOf(match, entryId) {
  const raw =
    match.league_entry_1 === entryId ? match.league_entry_1_points : match.league_entry_2_points
  const n = Number(raw)
  return Number.isFinite(n) ? n : 0
}

function opponentId(match, entryId) {
  return match.league_entry_1 === entryId ? match.league_entry_2 : match.league_entry_1
}

function longestRuns(results) {
  let win = 0
  let winRun = 0
  let unbeaten = 0
  let unbeatenRun = 0
  for (const result of results) {
    if (result === 'W') {
      winRun += 1
      if (winRun > win) win = winRun
    } else {
      winRun = 0
    }
    if (result !== 'L') {
      unbeatenRun += 1
      if (unbeatenRun > unbeaten) unbeaten = unbeatenRun
    } else {
      unbeatenRun = 0
    }
  }
  return { win, unbeaten }
}

function compareLeague(a, b) {
  if (b.total !== a.total) return b.total - a.total
  if (b.gf !== a.gf) return b.gf - a.gf
  const ar = a.seasonRank
  const br = b.seasonRank
  if (ar != null && br != null && ar !== br) return ar - br
  return String(a.teamName).localeCompare(String(b.teamName))
}

function namesAt(rows, score, pick) {
  const names = []
  for (const row of rows) {
    if (pick(row) === score) names.push(row.teamName)
  }
  return names
}

function playerName(row, side) {
  if (side === 'in') {
    const named = row?.pickedName || row?.elementInName
    if (named) return String(named)
    if (row?.element_in != null && row.element_in !== '') return `Player #${row.element_in}`
    return 'Unknown'
  }
  const named = row?.droppedName || row?.elementOutName
  if (named) return String(named)
  if (row?.element_out != null && row.element_out !== '') return `Player #${row.element_out}`
  return 'Unknown'
}

function moveKind(row) {
  return row?.transactionKind === 'f' || row?.kind === 'f' ? 'f' : 'w'
}

/**
 * True once a December Premier League fixture has kicked off (Toronto),
 * or FPL has marked one started or finished. H2H `matches[].started` is
 * not used: Draft can flip that when the gameweek opens, before any
 * football.
 *
 * @param {object | object[] | null | undefined} fixtures
 * @param {Set<number>} gameweekSet
 * @param {number | Date} [now]
 */
export function decemberHasKickedOff(fixtures, gameweekSet, now = Date.now()) {
  const nowMs = now instanceof Date ? now.getTime() : Number(now)
  for (const fixture of fixtureList(fixtures)) {
    const event = Number(fixture?.event)
    if (!gameweekSet.has(event)) continue
    if (
      fixture?.started === true ||
      fixture?.finished === true ||
      fixture?.finished_provisional === true
    ) {
      return true
    }
    const ms = Date.parse(String(fixture?.kickoff_time ?? ''))
    if (Number.isFinite(ms) && Number.isFinite(nowMs) && ms <= nowMs) return true
  }
  return false
}

/**
 * December table, records, waivers, and the extras the H2H feed can support.
 *
 * @param {{
 *   matches?: object[] | null,
 *   fixtures?: object | object[] | null,
 *   events?: object | object[] | null,
 *   waiverRows?: object[] | null,
 *   teams?: object[] | null,
 *   now?: number | Date,
 * }} input
 */
export function buildDecemberStats({
  matches = [],
  fixtures = [],
  events = [],
  waiverRows = [],
  teams = [],
  now = Date.now(),
} = {}) {
  const gameweekSet = decemberGameweeks(fixtures, events)
  const gameweeks = [...gameweekSet].sort((a, b) => a - b)
  const matchList = Array.isArray(matches) ? matches : []
  const decemberMatches = matchList.filter((match) => gameweekSet.has(Number(match?.event)))

  /** @type {Map<number, { league_entry: number, teamName: string, manager: string, fplEntryId: number | null }>} */
  const roster = new Map()
  for (const team of teams || []) {
    if (team?.id == null) continue
    const id = Number(team.id)
    if (!Number.isFinite(id)) continue
    roster.set(id, {
      league_entry: id,
      teamName: team.teamName || `Team ${id}`,
      manager: team.manager || '',
      fplEntryId: team.fplEntryId != null && team.fplEntryId !== '' ? Number(team.fplEntryId) : null,
      seasonRank: Number.isFinite(Number(team.rank)) ? Number(team.rank) : null,
    })
  }
  for (const match of decemberMatches) {
    for (const id of [match?.league_entry_1, match?.league_entry_2]) {
      const n = Number(id)
      if (!Number.isFinite(n) || roster.has(n)) continue
      roster.set(n, {
        league_entry: n,
        teamName: `Team ${n}`,
        manager: '',
        fplEntryId: null,
        seasonRank: null,
      })
    }
  }

  const nameById = new Map([...roster.values()].map((team) => [team.league_entry, team.teamName]))

  /** @type {Map<number, object>} */
  const byEntry = new Map()
  for (const team of roster.values()) {
    byEntry.set(team.league_entry, {
      ...team,
      seasonRank: team.seasonRank,
      matches_won: 0,
      matches_drawn: 0,
      matches_lost: 0,
      gf: 0,
      ga: 0,
      results: [],
      lowestScore: null,
      added: [],
      dropped: [],
    })
  }

  const finished = decemberMatches
    .filter((match) => match?.finished === true)
    .sort((a, b) => Number(a.event) - Number(b.event) || (Number(a.id) || 0) - (Number(b.id) || 0))

  /** @type {object[]} */
  const scorelines = []
  for (const match of finished) {
    const home = Number(match.league_entry_1)
    const away = Number(match.league_entry_2)
    const homePts = pointsOf(match, home)
    const awayPts = pointsOf(match, away)
    const event = Number(match.event)
    for (const [entryId, pts, oppPts, oppId] of [
      [home, homePts, awayPts, away],
      [away, awayPts, homePts, home],
    ]) {
      const row = byEntry.get(entryId)
      if (!row) continue
      const result = pts > oppPts ? 'W' : pts < oppPts ? 'L' : 'D'
      if (result === 'W') row.matches_won += 1
      else if (result === 'L') row.matches_lost += 1
      else row.matches_drawn += 1
      row.gf += pts
      row.ga += oppPts
      if (row.lowestScore == null || pts < row.lowestScore) row.lowestScore = pts
      row.results.push({
        result,
        event,
        scoreStr: `${pts} – ${oppPts}`,
        opponentName: nameById.get(oppId) ?? `Team ${oppId}`,
      })
    }
    const margin = Math.abs(homePts - awayPts)
    scorelines.push({
      event,
      home,
      away,
      homePts,
      awayPts,
      homeName: nameById.get(home) ?? `Team ${home}`,
      awayName: nameById.get(away) ?? `Team ${away}`,
      margin,
    })
  }

  const kickedOff =
    finished.length > 0 || decemberHasKickedOff(fixtures, gameweekSet, now)

  const fplToLeague = new Map()
  const fplIds = new Set()
  for (const team of roster.values()) {
    if (team.fplEntryId != null && Number.isFinite(team.fplEntryId)) fplIds.add(team.fplEntryId)
  }
  for (const team of roster.values()) {
    if (team.fplEntryId != null && Number.isFinite(team.fplEntryId)) {
      fplToLeague.set(team.fplEntryId, team.league_entry)
    }
    if (!fplIds.has(team.league_entry)) fplToLeague.set(team.league_entry, team.league_entry)
  }

  for (const waiver of waiverRows || []) {
    const gw = Number(waiver?.gameweek ?? waiver?.event)
    if (!gameweekSet.has(gw)) continue
    const entry = Number(waiver?.entry)
    const leagueEntry = fplToLeague.get(entry)
    const row = leagueEntry != null ? byEntry.get(leagueEntry) : null
    if (!row) continue
    const kind = moveKind(waiver)
    row.added.push({ name: playerName(waiver, 'in'), gw, kind })
    row.dropped.push({ name: playerName(waiver, 'out'), gw, kind })
  }

  const sortMoves = (a, b) => a.gw - b.gw || a.name.localeCompare(b.name)

  const rows = [...byEntry.values()].map((row) => {
    const runs = longestRuns(row.results.map((result) => result.result))
    const form = row.results.slice(-FORM_LAST_N)
    while (form.length < FORM_LAST_N) form.unshift(null)
    const upcoming = decemberMatches
      .filter(
        (match) =>
          match?.finished !== true &&
          (match.league_entry_1 === row.league_entry || match.league_entry_2 === row.league_entry),
      )
      .sort((a, b) => Number(a.event) - Number(b.event) || (Number(a.id) || 0) - (Number(b.id) || 0))
    const nextMatch = upcoming[0]
    let next = null
    if (nextMatch) {
      const opp = opponentId(nextMatch, row.league_entry)
      next = { id: opp, name: nameById.get(opp) ?? `Team ${opp}` }
    }
    row.added.sort(sortMoves)
    row.dropped.sort(sortMoves)
    return {
      league_entry: row.league_entry,
      teamName: row.teamName,
      manager: row.manager,
      seasonRank: row.seasonRank,
      matches_won: row.matches_won,
      matches_drawn: row.matches_drawn,
      matches_lost: row.matches_lost,
      pl: row.matches_won + row.matches_drawn + row.matches_lost,
      gf: row.gf,
      ga: row.ga,
      gd: row.gf - row.ga,
      total: row.matches_won * 3 + row.matches_drawn,
      form,
      next,
      lowestScore: row.lowestScore,
      longestWin: runs.win,
      longestUnbeaten: runs.unbeaten,
      added: row.added,
      dropped: row.dropped,
      addedCount: row.added.length,
      droppedCount: row.dropped.length,
    }
  })

  rows.sort(compareLeague)
  rows.forEach((row, index) => {
    row.rank = index + 1
  })

  const highlights = buildHighlights(rows, scorelines, finished.length)

  return {
    gameweeks,
    gwLabel: formatDecemberGwLabel(gameweeks),
    finishedCount: finished.length,
    kickedOff,
    rows,
    highlights,
  }
}

function buildHighlights(rows, scorelines, finishedCount) {
  if (!finishedCount) {
    return {
      highestScore: null,
      biggestWin: null,
      longestWinStreak: null,
      longestUnbeaten: null,
      mostPoints: null,
      grinch: null,
    }
  }

  let highest = []
  let bestPoints = -1
  for (const line of scorelines) {
    for (const side of [
      {
        points: line.homePts,
        teamName: line.homeName,
        opponentName: line.awayName,
        opponentPoints: line.awayPts,
        event: line.event,
      },
      {
        points: line.awayPts,
        teamName: line.awayName,
        opponentName: line.homeName,
        opponentPoints: line.homePts,
        event: line.event,
      },
    ]) {
      if (side.points > bestPoints) {
        bestPoints = side.points
        highest = [side]
      } else if (side.points === bestPoints) {
        highest.push(side)
      }
    }
  }

  let biggest = []
  let bestMargin = 0
  for (const line of scorelines) {
    if (line.margin <= 0) continue
    const winnerIsHome = line.homePts > line.awayPts
    const entry = {
      margin: line.margin,
      event: line.event,
      teamName: winnerIsHome ? line.homeName : line.awayName,
      opponentName: winnerIsHome ? line.awayName : line.homeName,
      points: winnerIsHome ? line.homePts : line.awayPts,
      opponentPoints: winnerIsHome ? line.awayPts : line.homePts,
    }
    if (line.margin > bestMargin) {
      bestMargin = line.margin
      biggest = [entry]
    } else if (line.margin === bestMargin) {
      biggest.push(entry)
    }
  }

  const winStreak = Math.max(0, ...rows.map((row) => row.longestWin))
  const unbeaten = Math.max(0, ...rows.map((row) => row.longestUnbeaten))
  const most = Math.max(0, ...rows.map((row) => row.gf))

  const played = rows.filter((row) => row.pl > 0)
  played.sort((a, b) => {
    if (b.matches_lost !== a.matches_lost) return b.matches_lost - a.matches_lost
    if (a.gf !== b.gf) return a.gf - b.gf
    const aLow = a.lowestScore ?? Infinity
    const bLow = b.lowestScore ?? Infinity
    if (aLow !== bLow) return aLow - bLow
    return a.teamName.localeCompare(b.teamName)
  })
  const top = played[0]
  const grinchTeams = top
    ? played
        .filter(
          (row) =>
            row.matches_lost === top.matches_lost &&
            row.gf === top.gf &&
            row.lowestScore === top.lowestScore,
        )
        .map((row) => row.teamName)
    : []

  return {
    highestScore: highest.length
      ? { points: bestPoints, entries: highest }
      : null,
    biggestWin: biggest.length ? { margin: bestMargin, entries: biggest } : null,
    longestWinStreak:
      winStreak > 0
        ? { length: winStreak, teams: namesAt(rows, winStreak, (row) => row.longestWin) }
        : null,
    longestUnbeaten:
      unbeaten > 0
        ? { length: unbeaten, teams: namesAt(rows, unbeaten, (row) => row.longestUnbeaten) }
        : null,
    mostPoints: { points: most, teams: namesAt(rows, most, (row) => row.gf) },
    grinch: top
      ? {
          teams: grinchTeams,
          losses: top.matches_lost,
          pointsFor: top.gf,
          lowestScore: top.lowestScore,
        }
      : null,
  }
}
