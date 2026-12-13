/**
 * Extra league points on top of the head-to-head table, for completed
 * gameweeks only.
 *
 * A gameweek counts when it has at least one match and every match is
 * finished. The live week is left out until then, even if some scores
 * have already started.
 *
 * Per manager, per completed gameweek, on top of win 3 / draw 1 / loss 0:
 *   +1  highest score of the week (every team tied on that score)
 *   +1  strictly over 65
 *   −1  Villains Victory
 *   +1  Heroes Defeat
 *   −1  strictly under 22
 *
 * Villains Victory and Heroes Defeat are the same sets the Schedule
 * type filter paints: {@link villainVictoryEntryIdsFromGwFixtures} and
 * {@link heroDefeatEntryIdsFromGwFixtures}. A Villains Victory is a win
 * at 7th in that week's raw scores, or both sides of a draw at the
 * bottom of a full 8-team week ("couple of villains"). A Heroes Defeat
 * is a loss at 2nd. Ordinals break score ties by lower entry id, which
 * is how those two helpers already rank a week.
 */

import { compareH2hStandingsKeys } from './h2hEffectiveFinished.js'
import {
  fplGwScoreOrdinalFromPointsMap,
  heroDefeatEntryIdsFromGwFixtures,
  villainVictoryEntryIdsFromGwFixtures,
} from './gwRawPointsRankSeason.js'

/** Strictly over this score earns +1. 65 itself does not. */
export const BONUS_OVER_POINTS = 65
/** Strictly under this score costs 1. 22 itself does not. */
export const BONUS_UNDER_POINTS = 22

/**
 * @param {object[] | null | undefined} matches
 * @returns {number[]} ascending gameweeks whose every match is finished
 */
export function completedGameweekNumbers(matches) {
  /** @type {Map<number, { any: boolean, all: boolean }>} */
  const byGw = new Map()
  for (const m of matches || []) {
    const gw = Number(m?.event)
    if (!Number.isFinite(gw) || gw < 1) continue
    const fin = m?.finished === true
    const prev = byGw.get(gw)
    if (!prev) byGw.set(gw, { any: true, all: fin })
    else prev.all = prev.all && fin
  }
  return [...byGw.entries()]
    .filter(([, v]) => v.any && v.all)
    .map(([gw]) => gw)
    .sort((a, b) => a - b)
}

/**
 * @param {object} m
 * @returns {{ homeId: number, awayId: number, homePts: number, awayPts: number } | null}
 */
function fixtureFromMatch(m) {
  const homeId = Number(m?.league_entry_1)
  const awayId = Number(m?.league_entry_2)
  const homePts = Number(m?.league_entry_1_points ?? 0)
  const awayPts = Number(m?.league_entry_2_points ?? 0)
  if (!Number.isFinite(homeId) || !Number.isFinite(awayId)) return null
  if (!Number.isFinite(homePts) || !Number.isFinite(awayPts)) return null
  return { homeId, awayId, homePts, awayPts }
}

/**
 * @param {{ homeId: number, awayId: number, homePts: number, awayPts: number }[]} fixtures
 */
function pointsMap(fixtures) {
  const points = new Map()
  for (const fx of fixtures) {
    points.set(fx.homeId, fx.homePts)
    points.set(fx.awayId, fx.awayPts)
  }
  return points
}

/**
 * @param {Map<number, number>} points
 * @param {number} pts
 */
function scoreIsShared(points, pts) {
  let n = 0
  for (const p of points.values()) if (p === pts) n += 1
  return n > 1
}

/**
 * @param {{ homeId: number, awayId: number, homePts: number, awayPts: number }[]} fixtures
 */
function villainDetails(fixtures) {
  const set = villainVictoryEntryIdsFromGwFixtures(fixtures)
  if (set.size === 0) return []
  const points = pointsMap(fixtures)
  const ordinal = fplGwScoreOrdinalFromPointsMap(points)
  const out = []
  for (const fx of fixtures) {
    const { homeId, awayId, homePts, awayPts } = fx
    if (homePts > awayPts && set.has(homeId)) {
      out.push({
        id: homeId,
        kind: 'seventh',
        pts: homePts,
        opponentId: awayId,
        ordinal: ordinal.get(homeId) ?? null,
        sharedScore: scoreIsShared(points, homePts),
      })
    } else if (awayPts > homePts && set.has(awayId)) {
      out.push({
        id: awayId,
        kind: 'seventh',
        pts: awayPts,
        opponentId: homeId,
        ordinal: ordinal.get(awayId) ?? null,
        sharedScore: scoreIsShared(points, awayPts),
      })
    } else if (homePts === awayPts && set.has(homeId) && set.has(awayId)) {
      out.push({
        id: homeId,
        kind: 'couple',
        pts: homePts,
        opponentId: awayId,
        ordinal: ordinal.get(homeId) ?? null,
        sharedScore: true,
      })
      out.push({
        id: awayId,
        kind: 'couple',
        pts: awayPts,
        opponentId: homeId,
        ordinal: ordinal.get(awayId) ?? null,
        sharedScore: true,
      })
    }
  }
  return out
}

/**
 * @param {{ homeId: number, awayId: number, homePts: number, awayPts: number }[]} fixtures
 */
function heroDetails(fixtures) {
  const set = heroDefeatEntryIdsFromGwFixtures(fixtures)
  if (set.size === 0) return []
  const points = pointsMap(fixtures)
  const ordinal = fplGwScoreOrdinalFromPointsMap(points)
  const out = []
  for (const fx of fixtures) {
    const { homeId, awayId, homePts, awayPts } = fx
    if (homePts < awayPts && set.has(homeId)) {
      out.push({
        id: homeId,
        pts: homePts,
        opponentId: awayId,
        ordinal: ordinal.get(homeId) ?? null,
        sharedScore: scoreIsShared(points, homePts),
      })
    } else if (awayPts < homePts && set.has(awayId)) {
      out.push({
        id: awayId,
        pts: awayPts,
        opponentId: homeId,
        ordinal: ordinal.get(awayId) ?? null,
        sharedScore: scoreIsShared(points, awayPts),
      })
    }
  }
  return out
}

/**
 * Awards for one gameweek of matches. Callers decide whether the week
 * is completed; this only reads the rows it is given.
 *
 * @param {number} gw
 * @param {object[]} matches
 */
export function gameweekBonusAwards(gw, matches) {
  const fixtures = []
  for (const m of matches || []) {
    if (Number(m?.event) !== Number(gw)) continue
    const fx = fixtureFromMatch(m)
    if (fx) fixtures.push(fx)
  }
  /** @type {{ id: number, pts: number }[]} */
  const scores = []
  for (const fx of fixtures) {
    scores.push({ id: fx.homeId, pts: fx.homePts })
    scores.push({ id: fx.awayId, pts: fx.awayPts })
  }
  scores.sort((a, b) => b.pts - a.pts || a.id - b.id)
  const highScore = scores.length ? scores[0].pts : null
  const highScoreIds =
    highScore == null ? [] : scores.filter((s) => s.pts === highScore).map((s) => s.id)
  const villains = villainDetails(fixtures)
  const heroes = heroDetails(fixtures)
  return {
    gw: Number(gw),
    scores,
    highScore,
    highScoreTied: highScoreIds.length > 1,
    highScoreIds,
    over65Ids: scores.filter((s) => s.pts > BONUS_OVER_POINTS).map((s) => s.id),
    under22Ids: scores.filter((s) => s.pts < BONUS_UNDER_POINTS).map((s) => s.id),
    villains,
    heroes,
  }
}

function emptyBonus() {
  return { high: 0, over65: 0, villain: 0, hero: 0, under22: 0, total: 0 }
}

/**
 * @param {ReturnType<typeof emptyBonus>} rec
 * @param {'high' | 'over65' | 'villain' | 'hero' | 'under22'} key
 * @param {number} pts
 */
function addAward(rec, key, pts) {
  rec[key] += pts
  rec.total += pts
}

/**
 * @param {Map<number, ReturnType<typeof emptyBonus>>} bonusById
 * @param {number[]} ids
 * @param {'high' | 'over65' | 'villain' | 'hero' | 'under22'} key
 * @param {number} pts
 */
function bump(bonusById, ids, key, pts) {
  for (const id of new Set(ids)) {
    if (!Number.isFinite(id)) continue
    if (!bonusById.has(id)) bonusById.set(id, emptyBonus())
    addAward(bonusById.get(id), key, pts)
  }
}

function entryIdOf(row) {
  const id = Number(row?.league_entry ?? row?.leagueEntryId ?? row?.id)
  return Number.isFinite(id) ? id : null
}

function nameOf(row, fallback) {
  const name = row?.teamName ?? row?.entry_name ?? row?.name
  return name != null && String(name).trim() ? String(name) : fallback
}

/**
 * @param {{
 *   matches?: object[] | null,
 *   entries?: object[] | null,
 *   standings?: object[] | null,
 * }} [input]
 *   `standings` is the league table already on screen (`total`, `rank`,
 *   `points_for` / `gf`). Normal points and the old rank come from it.
 *   When it is omitted, normal points are win 3 / draw 1 / loss 0 from
 *   completed gameweeks only.
 */
export function buildBonusStandings({ matches, entries, standings } = {}) {
  const nameById = new Map()
  const pfById = new Map()
  const normalById = new Map()
  const oldRankById = new Map()
  const ids = new Set()

  for (const e of entries || []) {
    const id = entryIdOf(e)
    if (id == null) continue
    ids.add(id)
    nameById.set(id, nameOf(e, `Team ${id}`))
  }

  const standingRows = Array.isArray(standings) ? standings : []
  const useStandings = standingRows.some(
    (s) => entryIdOf(s) != null && s?.total != null && Number.isFinite(Number(s.total)),
  )
  if (useStandings) {
    for (const s of standingRows) {
      const id = entryIdOf(s)
      if (id == null) continue
      ids.add(id)
      if (s.teamName || s.entry_name) nameById.set(id, nameOf(s, `Team ${id}`))
      normalById.set(id, Number(s.total) || 0)
      const pf = s.points_for ?? s.gf
      if (pf != null && Number.isFinite(Number(pf))) pfById.set(id, Number(pf) || 0)
      if (s.rank != null && Number.isFinite(Number(s.rank))) {
        oldRankById.set(id, Number(s.rank))
      }
    }
  }

  const completed = completedGameweekNumbers(matches)
  /** @type {Map<number, { w: number, d: number, l: number, pf: number, pa: number }>} */
  const derived = new Map()
  if (!useStandings) {
    for (const id of ids) derived.set(id, { w: 0, d: 0, l: 0, pf: 0, pa: 0 })
  }

  /** @type {Map<number, ReturnType<typeof emptyBonus>>} */
  const bonusById = new Map()
  for (const id of ids) bonusById.set(id, emptyBonus())

  /** @type {ReturnType<typeof gameweekBonusAwards>[]} */
  const byGw = []
  for (const gw of completed) {
    const gwMatches = (matches || []).filter(
      (m) => Number(m?.event) === gw && m?.finished === true,
    )
    const awards = gameweekBonusAwards(gw, gwMatches)
    byGw.push(awards)
    for (const s of awards.scores) {
      if (!ids.has(s.id)) {
        ids.add(s.id)
        if (!nameById.has(s.id)) nameById.set(s.id, `Team ${s.id}`)
        if (!bonusById.has(s.id)) bonusById.set(s.id, emptyBonus())
        if (!useStandings && !derived.has(s.id)) {
          derived.set(s.id, { w: 0, d: 0, l: 0, pf: 0, pa: 0 })
        }
      }
    }
    bump(bonusById, awards.highScoreIds, 'high', 1)
    bump(bonusById, awards.over65Ids, 'over65', 1)
    bump(
      bonusById,
      awards.villains.map((v) => v.id),
      'villain',
      -1,
    )
    bump(
      bonusById,
      awards.heroes.map((h) => h.id),
      'hero',
      1,
    )
    bump(bonusById, awards.under22Ids, 'under22', -1)

    if (!useStandings) {
      for (const m of gwMatches) {
        const fx = fixtureFromMatch(m)
        if (!fx) continue
        const a = derived.get(fx.homeId)
        const b = derived.get(fx.awayId)
        if (a) {
          a.pf += fx.homePts
          a.pa += fx.awayPts
        }
        if (b) {
          b.pf += fx.awayPts
          b.pa += fx.homePts
        }
        if (fx.homePts > fx.awayPts) {
          if (a) a.w += 1
          if (b) b.l += 1
        } else if (fx.awayPts > fx.homePts) {
          if (b) b.w += 1
          if (a) a.l += 1
        } else {
          if (a) a.d += 1
          if (b) b.d += 1
        }
      }
    }
  }

  if (!useStandings) {
    for (const id of ids) {
      const s = derived.get(id) || { w: 0, d: 0, l: 0, pf: 0, pa: 0 }
      normalById.set(id, s.w * 3 + s.d)
      if (!pfById.has(id)) pfById.set(id, s.pf)
    }
  }

  const idList = [...ids].filter((id) => Number.isFinite(id))
  if ([...idList].some((id) => !oldRankById.has(id))) {
    const base = idList.map((id) => ({
      id,
      total: normalById.get(id) || 0,
      pf: pfById.get(id) || 0,
      name: nameById.get(id) || '',
    }))
    base.sort((a, b) =>
      compareH2hStandingsKeys(a.total, b.total, a.pf, b.pf, a.name, b.name),
    )
    oldRankById.clear()
    base.forEach((r, i) => oldRankById.set(r.id, i + 1))
  }

  const rows = idList.map((id) => {
    const bonus = bonusById.get(id) || emptyBonus()
    const normal = normalById.get(id) || 0
    return {
      leagueEntryId: id,
      teamName: nameById.get(id) || `Team ${id}`,
      pointsFor: pfById.get(id) || 0,
      normalPoints: normal,
      high: bonus.high,
      over65: bonus.over65,
      villain: bonus.villain,
      hero: bonus.hero,
      under22: bonus.under22,
      bonus: bonus.total,
      total: normal + bonus.total,
      oldRank: oldRankById.get(id) ?? null,
    }
  })

  rows.sort((a, b) =>
    compareH2hStandingsKeys(
      a.total,
      b.total,
      a.pointsFor,
      b.pointsFor,
      a.teamName,
      b.teamName,
    ),
  )
  rows.forEach((r, i) => {
    r.rank = i + 1
    r.rankChange = r.oldRank == null ? 0 : r.oldRank - r.rank
  })

  return { completedGameweeks: completed, byGw, rows }
}
