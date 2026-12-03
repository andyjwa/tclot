/**
 * Live Scores banner. On unless `?ticker=0`.
 *
 * The line is the old Breaking set, from data the page already holds:
 * goals and assists for owned players, the biggest lead, the closest
 * match, and a haul (or a captain haul when a pick's multiplier is 2+).
 * A 12-point lead, a 12-point haul, or a defender/keeper goal is `big`.
 *
 * At most {@link MAX_TICKER_ITEMS} lines. Newest goal and assist lines
 * come first. The lead, the closest match and the haul follow them, and
 * those facts keep a slot even when the event list is long.
 */

import { effectiveStartersForDisplay } from './liveGwTotals.js'
import { pointsPerGoal } from './livePlayerPoints.js'
import { compareContributionEventsDescWithContext } from './playerContributionEvents.js'

/**
 * @param {string} search
 * @returns {boolean}
 */
export function liveTickerHidden(search) {
  const raw = new URLSearchParams(search || '').get('ticker')
  return raw === '0' || raw === 'off'
}

/** Hard cap on stories in one loop. */
export const MAX_TICKER_ITEMS = 12

const GENERIC_TEAM_WORDS = new Set(['fc', 'afc', 'united', 'city', 'town', 'xi'])

/**
 * One word of a fantasy team name for the banner.
 * The second word, unless it is missing or a generic suffix
 * (`FC`, `United`, `City`, `Town`, `XI`), in which case the first word.
 *
 * @param {string | null | undefined} name
 * @returns {string}
 */
export function bannerTeamWord(name) {
  const words = String(name ?? '')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
  if (!words.length) return ''
  if (words.length === 1) return words[0]
  const secondKey = words[1].replace(/\./g, '').toLowerCase()
  if (GENERIC_TEAM_WORDS.has(secondKey)) return words[0]
  return words[1]
}

function finite(n) {
  const v = Number(n)
  return Number.isFinite(v) ? v : null
}

function formatSigned(n) {
  const v = Math.round(Number(n))
  if (!Number.isFinite(v) || v === 0) return null
  return v > 0 ? `+${v}` : String(v)
}

function pointsPerAssist(scoring) {
  const n = Number(scoring?.assists)
  return Number.isFinite(n) ? n : 3
}

function squadReady(squads) {
  return (squads || []).some((s) => s && !s.error)
}

function benchRows(squad) {
  if (Array.isArray(squad?.displayBench) && squad.displayBench.length) return squad.displayBench
  return Array.isArray(squad?.bench) ? squad.bench : []
}

function xiRows(squad) {
  return effectiveStartersForDisplay(squad) || []
}

function playerName(row, elementId) {
  const named = row?.displayName || row?.web_name
  if (named && String(named).trim()) return String(named).trim()
  return `Player ${elementId}`
}

function isCaptain(row) {
  return Number(row?.fplMultiplier) >= 2
}

function liveMinute(row) {
  const m = Number(row?.minutes)
  if (!Number.isFinite(m) || m <= 0 || m >= 90) return null
  return Math.min(120, Math.floor(m))
}

function eachOwnedPlayer(squads) {
  const out = []
  for (const squad of squads || []) {
    if (!squad || squad.error) continue
    const xi = xiRows(squad)
    const bench = benchRows(squad)
    const xiIds = new Set(xi.map((r) => Number(r?.element)).filter((id) => Number.isFinite(id)))
    const seen = new Set()
    const teamName = String(squad.teamName || `Team ${squad.leagueEntryId}`)
    const entryId = Number(squad.leagueEntryId)
    for (const row of [...xi, ...bench]) {
      const elementId = Number(row?.element)
      if (!Number.isFinite(elementId) || seen.has(elementId)) continue
      seen.add(elementId)
      out.push({
        row,
        elementId,
        onBench: !xiIds.has(elementId),
        inXi: xiIds.has(elementId),
        teamName,
        entryId,
      })
    }
  }
  return out
}

function scoredFixtures(fixtures) {
  const rows = []
  for (const f of fixtures || []) {
    const home = finite(f?.homeLive)
    const away = finite(f?.awayLive)
    if (home == null || away == null) continue
    rows.push({
      homeId: f.homeId,
      awayId: f.awayId,
      homeName: f.homeName || 'Home',
      awayName: f.awayName || 'Away',
      home,
      away,
      gap: Math.abs(home - away),
      combined: home + away,
    })
  }
  return rows
}

function text(v) {
  return { t: 'text', v }
}

function namePart(v) {
  return { t: 'name', v }
}

function crest(entryId, name) {
  return { t: 'tclot', entryId, name }
}

function plPart(row) {
  return { t: 'pl', src: row?.badgeUrl || null, label: row?.teamShort || '' }
}

function partsText(parts) {
  return parts
    .map((p) => (p.t === 'text' || p.t === 'name' ? p.v : ''))
    .join('')
    .replace(/\s+/g, ' ')
    .trim()
}

function story({ id, big, points, accentEntryId, parts }) {
  return {
    id,
    big: Boolean(big),
    points: points ?? 0,
    accentEntryId: accentEntryId ?? null,
    parts,
    text: partsText(parts),
  }
}

function leadStory(f) {
  const homeLeads = f.home > f.away
  const leader = homeLeads ? f.homeName : f.awayName
  const trailer = homeLeads ? f.awayName : f.homeName
  const leaderId = homeLeads ? f.homeId : f.awayId
  const trailerId = homeLeads ? f.awayId : f.homeId
  return story({
    id: `lead-${f.homeId}-${f.awayId}`,
    big: f.gap >= 12,
    points: f.gap,
    accentEntryId: leaderId,
    parts: [
      crest(leaderId, leader),
      namePart(bannerTeamWord(leader)),
      text(' lead '),
      crest(trailerId, trailer),
      namePart(bannerTeamWord(trailer)),
      text(` by ${f.gap}`),
    ],
  })
}

function closeStory(f) {
  const level = f.gap === 0
  return story({
    id: `close-${f.homeId}-${f.awayId}`,
    big: false,
    points: f.combined,
    accentEntryId: f.homeId,
    parts: level
      ? [
          crest(f.homeId, f.homeName),
          namePart(bannerTeamWord(f.homeName)),
          text(' and '),
          crest(f.awayId, f.awayName),
          namePart(bannerTeamWord(f.awayName)),
          text(` are level on ${f.home}`),
        ]
      : [
          crest(f.homeId, f.homeName),
          namePart(bannerTeamWord(f.homeName)),
          text(` ${f.home}–${f.away} `),
          crest(f.awayId, f.awayName),
          namePart(bannerTeamWord(f.awayName)),
        ],
  })
}

function playerStory(p, { id, big, points, action, pointsLabel }) {
  const minute = liveMinute(p.row)
  const parts = []
  if (minute != null) parts.push(text(`${minute}' `))
  const team = bannerTeamWord(p.teamName)
  parts.push(
    plPart(p.row),
    namePart(playerName(p.row, p.elementId)),
    text(` ${action}${p.onBench ? ' off the bench' : ''} for `),
    crest(p.entryId, p.teamName),
    namePart(pointsLabel ? `${team}, ${pointsLabel}` : team),
  )
  return story({
    id,
    big,
    points,
    accentEntryId: p.entryId,
    parts,
  })
}

function matchStories(fixtures) {
  const rows = scoredFixtures(fixtures)
  if (!rows.length) return []
  const allLevel = rows.every((f) => f.gap === 0)
  if (allLevel) {
    if (rows.every((f) => f.combined === 0)) return []
    const top = [...rows].sort((a, b) => b.combined - a.combined)[0]
    return [closeStory(top)]
  }
  const biggest = [...rows].sort((a, b) => b.gap - a.gap || b.combined - a.combined)[0]
  const closest = [...rows].sort((a, b) => a.gap - b.gap || b.combined - a.combined)[0]
  const out = []
  if (biggest.gap > 0) out.push(leadStory(biggest))
  const same = biggest.homeId === closest.homeId && biggest.awayId === closest.awayId
  if (!same) out.push(closeStory(closest))
  return out
}

function actionStories(squads, scoring, sortCtx) {
  const owned = eachOwnedPlayer(squads)
  const events = []
  for (const p of owned) {
    const goals = Number(p.row.goalsScored) || 0
    const assists = Number(p.row.assists) || 0
    const playerPoints = Number(p.row.total_points) || 0
    const minutes = Number(p.row.minutes) || 0
    if (goals > 0) {
      const pts = goals * pointsPerGoal(scoring, p.row.elementTypeId)
      const label = formatSigned(pts)
      events.push({
        minutes,
        elementId: p.elementId,
        kind: 'goal',
        stableId: `${String(minutes).padStart(4, '0')}:${p.elementId}:goal`,
        story: playerStory(p, {
          id: `goal-${p.elementId}`,
          big: pts >= 6 || playerPoints >= 12 || p.row.elementTypeId === 1 || p.row.elementTypeId === 2,
          points: pts,
          pointsLabel: label,
          action: goals > 1 ? `has ${goals} goals` : 'scores',
        }),
      })
    }
    if (assists > 0) {
      const pts = assists * pointsPerAssist(scoring)
      events.push({
        minutes,
        elementId: p.elementId,
        kind: 'assist',
        stableId: `${String(minutes).padStart(4, '0')}:${p.elementId}:assist`,
        story: playerStory(p, {
          id: `assist-${p.elementId}`,
          big: playerPoints >= 12,
          points: pts,
          pointsLabel: formatSigned(pts),
          action: assists > 1 ? `has ${assists} assists` : 'assists',
        }),
      })
    }
  }
  const sorted = sortCtx
    ? [...events].sort(compareContributionEventsDescWithContext(sortCtx))
    : [...events].sort(
        (a, b) =>
          (b.minutes || 0) - (a.minutes || 0) ||
          (b.story.points || 0) - (a.story.points || 0) ||
          String(a.story.text).localeCompare(String(b.story.text)),
      )
  return sorted.map((e) => e.story)
}

function haulStory(squads) {
  const owned = eachOwnedPlayer(squads)
  const top = owned
    .map((p) => ({ ...p, pts: Number(p.row.total_points) || 0 }))
    .filter((p) => p.pts > 0 && !p.onBench)
    .sort((a, b) => b.pts - a.pts)[0]
  if (!top) return null
  const captain = isCaptain(top.row)
  if (!(captain && top.pts >= 8) && top.pts < 12) return null
  return playerStory(top, {
    id: `haul-${top.elementId}`,
    big: top.pts >= 12 || (captain && top.pts >= 10),
    points: top.pts,
    pointsLabel: null,
    action: `has ${top.pts}${captain ? ' as captain' : ''}`,
  })
}

function waitingStory(gameweek) {
  const gw = Number(gameweek)
  const label = Number.isFinite(gw) ? `GW ${gw}` : 'This gameweek'
  return story({
    id: 'waiting',
    big: false,
    points: 0,
    accentEntryId: null,
    parts: [text(`${label} is quiet so far`)],
  })
}

/**
 * @param {{ gameweek?: number, squads?: object[], fixtures?: object[], contributionLiveContext?: object | null }} input
 * @returns {{ items: object[], flashing: boolean }}
 */
export function buildBreakingTicker(input) {
  if (!squadReady(input?.squads)) return { items: [], flashing: false }
  const ctx = input?.contributionLiveContext
  const sortCtx =
    ctx?.liveFullByElementId && (ctx.gwFixtures || []).length
      ? {
          liveFullByElementId: ctx.liveFullByElementId,
          elementById: ctx.elementById || {},
          gwFixtures: ctx.gwFixtures,
        }
      : null
  const scoring = ctx?.draftScoring ?? null
  const events = []
  const facts = []
  const seen = new Set()
  const push = (list, item) => {
    if (!item || seen.has(item.text)) return
    seen.add(item.text)
    list.push(item)
  }
  for (const item of actionStories(input?.squads, scoring, sortCtx)) push(events, item)
  for (const item of matchStories(input?.fixtures)) push(facts, item)
  push(facts, haulStory(input?.squads))
  const factSlots = Math.min(facts.length, MAX_TICKER_ITEMS)
  const eventSlots = MAX_TICKER_ITEMS - factSlots
  const items = [...events.slice(0, eventSlots), ...facts.slice(0, factSlots)]
  if (!items.length) items.push(waitingStory(input?.gameweek))
  return { items, flashing: items.some((item) => item.big) }
}
