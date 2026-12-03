/**
 * Opt-in Live Scores tickers (`?ticker=1..4`). Hidden when the param is absent.
 *
 * Every line is derived from data the Live Scores page already holds:
 *   - head-to-head totals on the match cards (`fixtures`)
 *   - live squad rows (goals, assists, minutes, bench, draft multiplier)
 *   - defensive-contribution points from the same `event/live` explain block
 *     the Points Feed uses, with the on-pitch threshold as a fallback
 *
 * Nothing here is sample or placeholder scoring. An empty gameweek produces
 * one honest “nothing yet” line instead of invented returns.
 *
 *   1 fun facts     top scorer / haul, lead, closest match, bench, blank, DC
 *   2 event feed    goals, assists and defensive contributions for owned players
 *   3 mixed         those events, with a fact folded in every couple of items
 *   4 breaking      a news line. The cap flashes only when something is big
 *                   (a defensive or keeper goal, a 12+ haul, a 12+ lead)
 *
 * Draft H2H usually has no captaincy (`multiplier` stays 1). Captain haul /
 * blank lines appear only when a pick’s multiplier is 2 or more. Otherwise
 * a 12+ starter is a haul and a 60'+ starter on appearance points is a blank.
 */

import { defensiveContributionPointsFromLiveRow } from './fplBonusFromBps.js'
import { dcThresholdReached } from './liveScoresDerivations.js'
import { effectiveStartersForDisplay } from './liveGwTotals.js'
import { pointsPerGoal } from './livePlayerPoints.js'
import { compareContributionEventsDescWithContext } from './playerContributionEvents.js'

const LABELS = {
  1: 'fun facts',
  2: 'goals, assists and defensive contributions',
  3: 'mixed live feed',
  4: 'breaking stories',
}

/**
 * @param {string} search `window.location.search`
 * @returns {1 | 2 | 3 | 4 | null}
 */
export function tickerConceptFromSearch(search) {
  const raw = new URLSearchParams(search || '').get('ticker')
  if (raw == null || raw === '') return null
  const n = Number(raw)
  if (n === 1 || n === 2 || n === 3 || n === 4) return n
  return null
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

/** Clock worth printing. Full time is the same for everyone, so drop it. */
function liveMinute(row) {
  const m = Number(row?.minutes)
  if (!Number.isFinite(m) || m <= 0 || m >= 90) return null
  return Math.min(120, Math.floor(m))
}

/**
 * One record per owned player, XI first. Bench-only ids stay marked.
 * @param {object[]} squads
 */
function eachOwnedPlayer(squads) {
  /** @type {Array<{ squad: object, row: object, elementId: number, onBench: boolean, inXi: boolean, teamName: string, entryId: number }>} */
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
        squad,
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

function liveRowFor(ctx, elementId) {
  const full = ctx?.liveFullByElementId
  if (!full) return null
  return full[elementId] ?? full[String(elementId)] ?? null
}

function dcPointsFor(row, liveRow) {
  const explained = defensiveContributionPointsFromLiveRow(liveRow)
  if (explained > 0) return explained
  if (dcThresholdReached(row?.posSingular, row?.dcCount)) return 2
  return 0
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

function leadFact(f) {
  const homeLeads = f.home > f.away
  const leader = homeLeads ? f.homeName : f.awayName
  const trailer = homeLeads ? f.awayName : f.homeName
  return {
    id: `lead-${f.homeId}-${f.awayId}`,
    factId: 'lead',
    kind: 'fact',
    kicker: 'BIGGEST LEAD',
    emoji: '',
    text: `${leader} lead ${trailer} by ${f.gap}`,
    points: f.gap,
    pointsLabel: null,
    entryId: homeLeads ? f.homeId : f.awayId,
    teamName: leader,
    elementId: null,
    big: f.gap >= 12,
    gap: f.gap,
  }
}

function closeFact(f) {
  const level = f.gap === 0
  return {
    id: `close-${f.homeId}-${f.awayId}`,
    factId: level ? 'level' : 'closest',
    kind: 'fact',
    kicker: level ? 'LEVEL' : 'CLOSEST',
    emoji: '',
    text: level
      ? `${f.homeName} and ${f.awayName} are level on ${f.home}`
      : `${f.homeName} ${f.home}–${f.away} ${f.awayName}`,
    points: f.combined,
    pointsLabel: null,
    entryId: null,
    teamName: null,
    elementId: null,
    big: false,
    gap: f.gap,
  }
}

/**
 * @param {{ squads?: object[], fixtures?: object[], gameweek?: number }} input
 */
export function buildGwFunFacts(input) {
  const squads = input?.squads || []
  const fixtures = scoredFixtures(input?.fixtures)
  /** @type {object[]} */
  const facts = []

  if (fixtures.length) {
    const allLevel = fixtures.every((f) => f.gap === 0)
    if (allLevel) {
      const allZero = fixtures.every((f) => f.combined === 0)
      if (allZero) {
        facts.push({
          id: 'level-zero',
          factId: 'level',
          kind: 'fact',
          kicker: 'LEVEL',
          emoji: '',
          text: 'Every match is level on 0',
          points: 0,
          pointsLabel: null,
          entryId: null,
          teamName: null,
          elementId: null,
          big: false,
          gap: 0,
        })
      } else {
        const top = [...fixtures].sort((a, b) => b.combined - a.combined)[0]
        facts.push(closeFact(top))
      }
    } else {
      const biggest = [...fixtures].sort((a, b) => b.gap - a.gap || b.combined - a.combined)[0]
      const closest = [...fixtures].sort((a, b) => a.gap - b.gap || b.combined - a.combined)[0]
      if (biggest.gap > 0) facts.push(leadFact(biggest))
      const same =
        biggest.homeId === closest.homeId && biggest.awayId === closest.awayId
      if (!same) facts.push(closeFact(closest))
    }
  }

  const owned = eachOwnedPlayer(squads)
  const scoring = input?.contributionLiveContext?.draftScoring ?? null

  const ranked = owned
    .map((p) => ({ ...p, pts: Number(p.row.total_points) || 0 }))
    .filter((p) => p.pts > 0)
    .sort((a, b) => b.pts - a.pts || Number(a.onBench) - Number(b.onBench))
  const top = ranked[0]
  if (top) {
    const captain = !top.onBench && isCaptain(top.row)
    const kicker = captain && top.pts >= 8
      ? 'CAPTAIN HAUL'
      : !top.onBench && top.pts >= 12
        ? 'HAUL'
        : 'TOP SCORER'
    const where = top.onBench ? ' on the bench' : captain ? ' as captain' : ''
    facts.push({
      id: `top-${top.elementId}`,
      factId: captain ? 'captain-haul' : kicker === 'HAUL' ? 'haul' : 'top',
      kind: 'fact',
      kicker,
      emoji: '',
      text: `${playerName(top.row, top.elementId)} has ${top.pts}${where} for ${top.teamName}`,
      points: top.pts,
      pointsLabel: null,
      entryId: top.entryId,
      teamName: top.teamName,
      elementId: top.elementId,
      big: (!top.onBench && top.pts >= 12) || (captain && top.pts >= 10),
      gap: null,
    })
  }

  const byGoals = owned
    .map((p) => ({ ...p, goals: Number(p.row.goalsScored) || 0, pts: Number(p.row.total_points) || 0 }))
    .filter((p) => p.goals >= 2)
    .sort((a, b) => b.goals - a.goals || b.pts - a.pts)
  const hottest = byGoals[0]
  if (hottest) {
    facts.push({
      id: `goals-${hottest.elementId}`,
      factId: 'brace',
      kind: 'fact',
      kicker: hottest.goals >= 3 ? 'HAT-TRICK' : 'BRACE',
      emoji: '⚽',
      text: `${playerName(hottest.row, hottest.elementId)} has ${hottest.goals} goals for ${hottest.teamName}`,
      points: hottest.goals * pointsPerGoal(scoring, hottest.row.elementTypeId),
      pointsLabel: null,
      entryId: hottest.entryId,
      teamName: hottest.teamName,
      elementId: hottest.elementId,
      big: hottest.goals >= 2 && (hottest.row.elementTypeId === 1 || hottest.row.elementTypeId === 2),
      gap: null,
    })
  }

  const dcRanked = owned
    .map((p) => ({
      ...p,
      dcPts: dcPointsFor(p.row, liveRowFor(input?.contributionLiveContext, p.elementId)),
      dcCount: Number(p.row.dcCount) || 0,
    }))
    .filter((p) => p.dcPts > 0)
    .sort((a, b) => b.dcCount - a.dcCount || b.dcPts - a.dcPts)
  const dc = dcRanked[0]
  if (dc) {
    facts.push({
      id: `dc-${dc.elementId}`,
      factId: 'dc',
      kind: 'fact',
      kicker: 'DEF CON',
      emoji: '🛡',
      text: `${playerName(dc.row, dc.elementId)} has defensive contributions for ${dc.teamName}`,
      points: dc.dcPts,
      pointsLabel: formatSigned(dc.dcPts),
      entryId: dc.entryId,
      teamName: dc.teamName,
      elementId: dc.elementId,
      big: false,
      gap: null,
    })
  }

  const blanks = owned
    .filter((p) => p.inXi)
    .map((p) => ({
      ...p,
      pts: Number(p.row.total_points) || 0,
      minutes: Number(p.row.minutes) || 0,
      captain: isCaptain(p.row),
    }))
    .filter((p) => p.minutes >= 60 && p.pts <= (p.captain ? 4 : 2))
    .sort((a, b) => a.pts - b.pts || b.minutes - a.minutes)
  const blank = blanks[0]
  if (blank) {
    const minute = liveMinute(blank.row)
    const clock = minute != null ? ` after ${minute}'` : ''
    facts.push({
      id: `blank-${blank.elementId}`,
      factId: blank.captain ? 'captain-blank' : 'blank',
      kind: 'fact',
      kicker: blank.captain ? 'CAPTAIN BLANK' : 'BLANK',
      emoji: '',
      text: `${playerName(blank.row, blank.elementId)} has ${blank.pts}${blank.captain ? ' as captain' : ''}${clock} for ${blank.teamName}`,
      points: blank.pts,
      pointsLabel: null,
      entryId: blank.entryId,
      teamName: blank.teamName,
      elementId: blank.elementId,
      big: false,
      gap: null,
    })
  }

  let bestBench = null
  for (const squad of squads) {
    if (!squad || squad.error) continue
    const summed = benchRows(squad).reduce((n, r) => n + (Number(r?.total_points) || 0), 0)
    const official = finite(squad.pointsOnBench)
    const pts = official == null ? summed : Math.max(summed, official)
    if (pts <= 0) continue
    if (!bestBench || pts > bestBench.pts) {
      bestBench = {
        pts,
        teamName: String(squad.teamName || `Team ${squad.leagueEntryId}`),
        entryId: Number(squad.leagueEntryId),
      }
    }
  }
  if (bestBench) {
    facts.push({
      id: `bench-${bestBench.entryId}`,
      factId: 'bench',
      kind: 'fact',
      kicker: 'BENCH',
      emoji: '',
      text: `${bestBench.pts} pts still on the bench for ${bestBench.teamName}`,
      points: bestBench.pts,
      pointsLabel: null,
      entryId: bestBench.entryId,
      teamName: bestBench.teamName,
      elementId: null,
      big: false,
      gap: null,
    })
  }

  return facts
}

function eventEmoji(kind) {
  if (kind === 'goal') return '⚽'
  if (kind === 'assist') return '🅰'
  if (kind === 'dc_points') return '🛡'
  return ''
}

function eventKicker(kind, delta) {
  if (kind === 'goal') return delta > 1 ? `${delta} GOALS` : 'GOAL'
  if (kind === 'assist') return delta > 1 ? `${delta} ASSISTS` : 'ASSIST'
  return 'DEF CON'
}

/**
 * Current goal, assist and DC tallies for players a TCLOT team owns.
 * Ordered like the Points Feed (kickoff + minute) when that context is loaded,
 * otherwise by the live minute the squad row is already showing.
 *
 * @param {{ squads?: object[], contributionLiveContext?: object | null, gameweek?: number }} input
 */
export function buildGwTickerEvents(input) {
  const scoring = input?.contributionLiveContext?.draftScoring ?? null
  const owned = eachOwnedPlayer(input?.squads)
  /** @type {object[]} */
  const events = []

  for (const p of owned) {
    const liveRow = liveRowFor(input?.contributionLiveContext, p.elementId)
    const name = playerName(p.row, p.elementId)
    const minute = liveMinute(p.row)
    const minutePrefix = minute != null ? `${minute}' ` : ''
    const bench = p.onBench ? ' bench' : ''
    const playerPoints = Number(p.row.total_points) || 0
    const base = {
      playerName: name,
      teamName: p.teamName,
      entryId: p.entryId,
      elementId: p.elementId,
      elementTypeId: p.row.elementTypeId != null ? Number(p.row.elementTypeId) : null,
      onBench: p.onBench,
      minutes: Number(p.row.minutes) || 0,
      playerPoints,
      kind: 'event',
    }

    const goals = Number(p.row.goalsScored) || 0
    if (goals > 0) {
      const pts = goals * pointsPerGoal(scoring, p.row.elementTypeId)
      events.push({
        ...base,
        id: `goal-${p.elementId}`,
        eventKind: 'goal',
        delta: goals,
        kicker: eventKicker('goal', goals),
        emoji: eventEmoji('goal'),
        text: `${minutePrefix}${name} · ${p.teamName}${bench}`,
        points: pts,
        pointsLabel: formatSigned(pts),
        big: pts >= 6 || playerPoints >= 12 || p.row.elementTypeId === 1 || p.row.elementTypeId === 2,
        stableId: `${String(base.minutes).padStart(4, '0')}:${p.elementId}:goal`,
      })
    }

    const assists = Number(p.row.assists) || 0
    if (assists > 0) {
      const pts = assists * pointsPerAssist(scoring)
      events.push({
        ...base,
        id: `assist-${p.elementId}`,
        eventKind: 'assist',
        delta: assists,
        kicker: eventKicker('assist', assists),
        emoji: eventEmoji('assist'),
        text: `${minutePrefix}${name} · ${p.teamName}${bench}`,
        points: pts,
        pointsLabel: formatSigned(pts),
        big: playerPoints >= 12,
        stableId: `${String(base.minutes).padStart(4, '0')}:${p.elementId}:assist`,
      })
    }

    const dcPts = dcPointsFor(p.row, liveRow)
    if (dcPts > 0) {
      events.push({
        ...base,
        id: `dc-${p.elementId}`,
        eventKind: 'dc_points',
        delta: dcPts,
        kicker: eventKicker('dc_points', 1),
        emoji: eventEmoji('dc_points'),
        text: `${minutePrefix}${name} · ${p.teamName}${bench}`,
        points: dcPts,
        pointsLabel: formatSigned(dcPts),
        big: false,
        stableId: `${String(base.minutes).padStart(4, '0')}:${p.elementId}:dc`,
      })
    }
  }

  return sortEvents(events, input?.contributionLiveContext).slice(0, 24)
}

function sortEvents(events, ctx) {
  const fixtures = ctx?.gwFixtures || []
  if (ctx?.liveFullByElementId && fixtures.length) {
    const sortCtx = {
      liveFullByElementId: ctx.liveFullByElementId,
      elementById: ctx.elementById || {},
      gwFixtures: fixtures,
    }
    return [...events].sort(compareContributionEventsDescWithContext(sortCtx))
  }
  return [...events].sort(
    (a, b) =>
      (b.minutes || 0) - (a.minutes || 0) ||
      (b.points || 0) - (a.points || 0) ||
      String(a.playerName).localeCompare(String(b.playerName)),
  )
}

/**
 * @param {object[]} facts
 * @param {object[]} events
 */
export function mixTickerItems(facts, events) {
  if (!facts?.length) return events || []
  if (!events?.length) return facts
  const out = []
  let fi = 0
  for (let i = 0; i < events.length; i++) {
    out.push(events[i])
    if (i % 2 === 1 && fi < facts.length) out.push(facts[fi++])
  }
  while (fi < facts.length) out.push(facts[fi++])
  return out
}

function storyFromEvent(ev) {
  const where = ev.onBench ? ' off the bench' : ''
  const points = ev.pointsLabel ? `, ${ev.pointsLabel}` : ''
  const minute = ev.minutes > 0 && ev.minutes < 90 ? `${Math.floor(ev.minutes)}' ` : ''
  let action = 'scores'
  if (ev.eventKind === 'goal' && ev.delta > 1) action = `has ${ev.delta} goals`
  else if (ev.eventKind === 'assist' && ev.delta > 1) action = `has ${ev.delta} assists`
  else if (ev.eventKind === 'assist') action = 'assists'
  else if (ev.eventKind === 'dc_points') action = 'hits defensive contributions'
  return {
    ...ev,
    id: `story-${ev.id}`,
    kind: 'story',
    kicker: ev.big ? 'BREAKING' : ev.kicker,
    emoji: '',
    text: `${minute}${ev.playerName} ${action}${where} for ${ev.teamName}${points}`,
    pointsLabel: null,
  }
}

/**
 * @param {object[]} facts
 * @param {object[]} events
 */
export function buildBreakingStories(facts, events) {
  const stories = []
  for (const ev of events || []) {
    if (ev.eventKind === 'dc_points' && !ev.big) continue
    stories.push(storyFromEvent(ev))
  }
  for (const fact of facts || []) {
    if (fact.factId !== 'lead' && fact.factId !== 'closest' && fact.factId !== 'haul' && fact.factId !== 'captain-haul' && fact.factId !== 'level') {
      continue
    }
    if (fact.factId === 'level' && fact.id === 'level-zero') continue
    stories.push({ ...fact, id: `story-${fact.id}`, kind: 'story', pointsLabel: null })
  }
  stories.sort((a, b) => Number(b.big) - Number(a.big) || (b.points || 0) - (a.points || 0))
  const seen = new Set()
  const unique = []
  for (const story of stories) {
    if (seen.has(story.text)) continue
    seen.add(story.text)
    unique.push(story)
  }
  return unique.slice(0, 8)
}

function waitingNote(gameweek, concept) {
  const gw = Number(gameweek)
  const gwLabel = Number.isFinite(gw) ? `GW ${gw}` : 'GW'
  const text = concept === 1
    ? 'Nothing on the board yet'
    : 'No goals, assists or defensive contributions yet'
  return {
    id: 'waiting',
    factId: 'waiting',
    kind: concept === 4 ? 'story' : 'note',
    kicker: gwLabel,
    emoji: '',
    text,
    points: null,
    pointsLabel: null,
    entryId: null,
    teamName: null,
    elementId: null,
    big: false,
    gap: null,
  }
}

/**
 * @param {1 | 2 | 3 | 4 | null} concept
 * @param {{ gameweek?: number, squads?: object[], fixtures?: object[], contributionLiveContext?: object | null }} input
 * @returns {{ items: object[], flashing: boolean, label: string }}
 */
export function buildLiveTickerModel(concept, input) {
  if (concept !== 1 && concept !== 2 && concept !== 3 && concept !== 4) {
    return { items: [], flashing: false, label: '' }
  }
  if (!squadReady(input?.squads)) {
    return { items: [], flashing: false, label: LABELS[concept] }
  }
  const facts = buildGwFunFacts(input)
  const events = buildGwTickerEvents(input)
  let items = []
  if (concept === 1) items = facts.length ? facts : [waitingNote(input?.gameweek, 1)]
  if (concept === 2) items = events.length ? events : [waitingNote(input?.gameweek, 2)]
  if (concept === 3) {
    const mixed = mixTickerItems(facts, events)
    items = mixed.length ? mixed : [waitingNote(input?.gameweek, 3)]
  }
  if (concept === 4) {
    const stories = buildBreakingStories(facts, events)
    items = stories.length ? stories : [waitingNote(input?.gameweek, 4)]
  }
  return {
    items,
    flashing: concept === 4 && items.some((item) => item.big),
    label: LABELS[concept],
  }
}
