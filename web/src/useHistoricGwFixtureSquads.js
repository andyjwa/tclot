import { useEffect, useMemo, useRef, useState } from 'react'
import { mottyEntryIdsFromFixtures } from './mottyAward.js'
import { buildEffectiveLineup } from './fplAutosubProjection'
import { draftEntryEventUrl, draftResourceUrl } from './fplDraftUrl'
import { fetchFplJsonCached } from './fplFetchCache.js'
import {
  enrichElementWithKnownName,
  fetchKnownNameMap,
} from './fplElementNames.js'
import { applyBonusColumn, officialGwBonusByElementId } from './fplBonusFromBps'
import { classicToDraftIdMap } from './reconcilePlayerIds.js'
import {
  classicResourceUrl,
  liveFullByElementId,
  liveStatsByElementId,
  mapPickRows,
} from './useLiveScores'

/**
 * On-demand loader for **finished** gameweek fixture squads — powers the
 * expandable rows in the Standings → Schedule sub-tab.
 *
 * Lighter than {@link useLiveScores}: skips ESPN/Pulselive Prem-window
 * fetches (they only matter for in-flight bonus / autosub projection) and
 * trusts the FPL API bonus + `automatic_subs` since the GW is finalised.
 *
 * Caching:
 *   - Per-GW bootstrap + live + PL fixtures are memoised in a module-level
 *     map (`gwContextCache`), so expanding multiple fixtures in the same
 *     GW reuses one set of fetches.
 *   - Per-(GW, fplEntryId) squads are memoised in `entrySquadCache`,
 *     so collapsing then re-expanding the same row is instant.
 *   - Failed fetches are evicted so the next attempt retries.
 *
 * @typedef {{
 *   leagueEntryId: number,
 *   teamName: string,
 *   fplEntryId: number | null,
 *   error: string | null,
 *   starters: object[],
 *   bench: object[],
 *   displayStarters: object[],
 *   displayBench: object[],
 *   gwPoints: number | null,
 *   pointsOnBench: number | null,
 *   autoSubs: Array<{ element_in: number, element_out: number }>,
 *   autosubSource: 'official' | 'projected' | 'none',
 *   projectedAutoSubs: Array<{ element_in: number, element_out: number }>,
 * }} HistoricSquad
 */

/** @type {Map<string, Promise<object>>} */
const gwContextCache = new Map()
/** @type {Map<string, Promise<HistoricSquad>>} */
const entrySquadCache = new Map()

function emptySquad(leagueEntryId, teamName, fplEntryId, errorMsg) {
  return {
    leagueEntryId,
    teamName,
    fplEntryId,
    error: errorMsg,
    starters: [],
    bench: [],
    displayStarters: [],
    displayBench: [],
    gwPoints: null,
    pointsOnBench: null,
    autoSubs: [],
    autosubSource: 'none',
    projectedAutoSubs: [],
  }
}

async function loadGwContext(gw) {
  const key = String(gw)
  if (gwContextCache.has(key)) return gwContextCache.get(key)
  const p = (async () => {
    const [boot, liveJson, knownMap, classicBoot] = await Promise.all([
      fetchFplJsonCached(draftResourceUrl('bootstrap-static'), {
        label: 'draft bootstrap-static (historic)',
      }),
      fetchFplJsonCached(draftResourceUrl(`event/${gw}/live`), {
        label: 'draft event/live (historic)',
      }),
      fetchKnownNameMap(),
      fetchFplJsonCached(classicResourceUrl('bootstrap-static/'), {
        label: 'classic bootstrap-static (historic)',
      }).catch(() => null),
    ])
    let gwFixtures = []
    try {
      const fxRaw = await fetchFplJsonCached(
        classicResourceUrl(`fixtures/?event=${gw}`),
        { label: 'classic fixtures (historic)' },
      )
      gwFixtures = Array.isArray(fxRaw)
        ? fxRaw.filter((f) => Number(f.event) === Number(gw))
        : []
    } catch {
      /* Classic fixtures occasionally 503s; expanded view still works without opponent labels. */
      gwFixtures = []
    }
    const elements = (boot.elements || []).map((e) =>
      enrichElementWithKnownName(e, knownMap),
    )
    const elementById = Object.fromEntries(
      elements.map((e) => [Number(e.id), e]),
    )
    const teamById = Object.fromEntries(
      (boot.teams || []).map((t) => [Number(t.id), t]),
    )
    const typeById = Object.fromEntries(
      (boot.element_types || []).map((t) => [Number(t.id), t]),
    )
    const liveByEl = liveStatsByElementId(liveJson)
    const liveFull = liveFullByElementId(liveJson)
    const liveFullNumeric = {}
    for (const [k, v] of Object.entries(liveFull)) {
      const id = Number(k)
      if (Number.isFinite(id)) liveFullNumeric[id] = v
    }
    return {
      elementById,
      teamById,
      typeById,
      liveByElementId: liveByEl,
      liveFullNumeric,
      gwFixtures,
      classicToDraftId: classicToDraftIdMap(classicBoot?.elements, elements),
    }
  })()
  gwContextCache.set(key, p)
  try {
    await p
  } catch (err) {
    gwContextCache.delete(key)
    throw err
  }
  return p
}

export async function loadEntrySquad(gw, fplEntryId, leagueEntryId, teamName) {
  if (fplEntryId == null) {
    return emptySquad(
      leagueEntryId,
      teamName,
      null,
      'Missing FPL entry id for this team — historic lineup unavailable.',
    )
  }
  const cacheKey = `${gw}-${fplEntryId}`
  if (entrySquadCache.has(cacheKey)) return entrySquadCache.get(cacheKey)
  const p = (async () => {
    const ctx = await loadGwContext(gw)
    let picksPayload
    try {
      picksPayload = await fetchFplJsonCached(
        draftEntryEventUrl(fplEntryId, gw),
        { label: 'draft picks (historic)' },
      )
    } catch (err) {
      return emptySquad(
        leagueEntryId,
        teamName,
        fplEntryId,
        err?.message || String(err),
      )
    }
    const picks = picksPayload.picks || []
    const rows = mapPickRows(
      picks,
      ctx.liveByElementId,
      ctx.liveFullNumeric,
      ctx.elementById,
      ctx.teamById,
      ctx.typeById,
      ctx.gwFixtures,
      [],
    )
    const withBonus = applyBonusColumn(
      rows,
      new Map(),
      ctx.elementById,
      ctx.gwFixtures,
      officialGwBonusByElementId(ctx.gwFixtures, {
        classicToDraftId: ctx.classicToDraftId,
        elementById: ctx.elementById,
      }),
    )
    const withCaptain = withBonus.map((r) => ({
      ...r,
      total_points: Number(r.total_points) * (Number(r.fplMultiplier) || 1),
      /* Force finalised-fixture semantics so playerLiveState reads FT/DNP
       * even when classic `fixtures?event=…` couldn't be fetched (it'll
       * fall back to 'pre' otherwise, which would lie about a finished GW). */
      clubGwFixturesFinished: true,
      stillYetToPlayPl: false,
      leftToPlayStarter: false,
      leftToPlayFixtureCount: 0,
      playerGamesLeftToPlay: 0,
    }))
    const starters = withCaptain.filter((r) => r.pickPosition <= 11)
    const bench = withCaptain.filter((r) => r.pickPosition > 11)
    const autoSubs =
      picksPayload.automatic_subs ?? picksPayload.subs ?? []
    const {
      displayStarters,
      displayBench,
      autosubSource,
      projectedAutoSubs,
    } = buildEffectiveLineup({ starters, bench, autoSubs })
    const eh = picksPayload.entry_history
    const gwPoints = eh && typeof eh.points === 'number' ? eh.points : null
    const pointsOnBench =
      eh && typeof eh.points_on_bench === 'number' ? eh.points_on_bench : null
    return {
      leagueEntryId,
      teamName,
      fplEntryId,
      error: null,
      starters,
      bench,
      displayStarters,
      displayBench,
      gwPoints,
      pointsOnBench,
      autoSubs,
      autosubSource,
      projectedAutoSubs,
    }
  })()
  entrySquadCache.set(cacheKey, p)
  try {
    await p
  } catch (err) {
    entrySquadCache.delete(cacheKey)
    throw err
  }
  return p
}

/**
 * Hook: lazily load the home + away squads for a finished GW fixture
 * (typically when an accordion row opens). Mounted only when the row
 * is expanded — callers conditionally render the consumer component
 * so there's no `enabled` flag to toggle.
 *
 * @param {{
 *   gw: number | null,
 *   homeFplEntryId: number | null,
 *   awayFplEntryId: number | null,
 *   homeLeagueEntryId: number,
 *   awayLeagueEntryId: number,
 *   homeName: string,
 *   awayName: string,
 * }} params
 * @returns {{
 *   status: 'loading' | 'ready' | 'error',
 *   homeSquad: HistoricSquad | null,
 *   awaySquad: HistoricSquad | null,
 *   error: string | null,
 * }}
 */
export function useHistoricGwFixtureSquads({
  gw,
  homeFplEntryId,
  awayFplEntryId,
  homeLeagueEntryId,
  awayLeagueEntryId,
  homeName,
  awayName,
}) {
  const [state, setState] = useState({
    status: 'loading',
    homeSquad: null,
    awaySquad: null,
    error: null,
  })
  const reqRef = useRef(0)

  useEffect(() => {
    if (gw == null || !Number.isFinite(Number(gw))) return undefined
    const reqId = (reqRef.current += 1)
    const gwNum = Number(gw)
    Promise.all([
      loadEntrySquad(gwNum, homeFplEntryId, homeLeagueEntryId, homeName),
      loadEntrySquad(gwNum, awayFplEntryId, awayLeagueEntryId, awayName),
    ])
      .then(([homeSquad, awaySquad]) => {
        if (reqRef.current !== reqId) return
        setState({
          status: 'ready',
          homeSquad,
          awaySquad,
          error: null,
        })
      })
      .catch((err) => {
        if (reqRef.current !== reqId) return
        setState({
          status: 'error',
          homeSquad: null,
          awaySquad: null,
          error: err?.message || String(err),
        })
      })
    return undefined
  }, [
    gw,
    homeFplEntryId,
    awayFplEntryId,
    homeLeagueEntryId,
    awayLeagueEntryId,
    homeName,
    awayName,
  ])

  return state
}

/**
 * Season Motty index for the schedule type filter. Squads load only while
 * the Motty option is selected, one finished gameweek at a time, and the
 * result fills in as each week resolves. Shares {@link loadEntrySquad}
 * with the expandable fixture rows.
 *
 * @param {Array<{ event: number, finished: boolean, fixtures: object[] }>} groups
 * @param {Array<{ id: number, fplEntryId?: number | null }>} teams
 * @param {boolean} enabled
 * @returns {{ byGw: Map<number, Set<number>>, status: 'idle' | 'loading' | 'ready' | 'error' }}
 */
export function useScheduleMottyByGw(groups, teams, enabled) {
  const [byGw, setByGw] = useState(() => new Map())
  const [status, setStatus] = useState(/** @type {'idle' | 'loading' | 'ready' | 'error'} */ ('idle'))
  const doneKeyRef = useRef('')

  const jobKey = useMemo(() => {
    const parts = []
    for (const g of groups || []) {
      if (!g?.finished) continue
      const ids = (g.fixtures || [])
        .map((fx) => `${fx.homeId}-${fx.awayId}`)
        .join(',')
      parts.push(`${g.event}:${ids}`)
    }
    return parts.join('|')
  }, [groups])

  const teamKey = useMemo(
    () =>
      (teams || [])
        .map((t) => `${Number(t?.id)}:${t?.fplEntryId ?? ''}`)
        .join(','),
    [teams],
  )

  useEffect(() => {
    if (!enabled || !jobKey) return undefined
    const key = `${jobKey}::${teamKey}`
    if (doneKeyRef.current === key) return undefined

    let cancelled = false
    const fplByLeague = new Map()
    for (const t of teams || []) {
      const id = Number(t?.id)
      if (!Number.isFinite(id)) continue
      const fpl = Number(t?.fplEntryId)
      fplByLeague.set(id, Number.isFinite(fpl) ? fpl : null)
    }

    const finished = (groups || []).filter((g) => g?.finished)
    ;(async () => {
      setStatus('loading')
      setByGw(new Map())
      const map = new Map()
      let failed = false
      for (const g of finished) {
        if (cancelled) return
        try {
          const loaded = await Promise.all(
            (g.fixtures || []).map(async (fx) => {
              const homeId = Number(fx.homeId)
              const awayId = Number(fx.awayId)
              const [homeSquad, awaySquad] = await Promise.all([
                loadEntrySquad(
                  g.event,
                  fplByLeague.get(homeId) ?? null,
                  homeId,
                  fx.homeName,
                ).catch(() => null),
                loadEntrySquad(
                  g.event,
                  fplByLeague.get(awayId) ?? null,
                  awayId,
                  fx.awayName,
                ).catch(() => null),
              ])
              return {
                homeId,
                awayId,
                homePts: fx.homePts,
                awayPts: fx.awayPts,
                homeSquad,
                awaySquad,
              }
            }),
          )
          map.set(g.event, mottyEntryIdsFromFixtures(loaded))
        } catch {
          failed = true
          map.set(g.event, new Set())
        }
        if (cancelled) return
        setByGw(new Map(map))
      }
      if (cancelled) return
      doneKeyRef.current = key
      setStatus(failed ? 'error' : 'ready')
    })()

    return () => {
      cancelled = true
    }
  }, [enabled, jobKey, teamKey, groups, teams])

  return {
    byGw: enabled && jobKey ? byGw : new Map(),
    status: !enabled ? 'idle' : !jobKey ? 'ready' : status,
  }
}
