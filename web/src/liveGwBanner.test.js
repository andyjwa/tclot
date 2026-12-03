import test from 'node:test'
import assert from 'node:assert/strict'
import {
  bannerTeamWord,
  buildBreakingTicker,
  liveTickerHidden,
  MAX_TICKER_ITEMS,
} from './liveGwBanner.js'

function player(partial) {
  return {
    element: partial.element,
    displayName: partial.name,
    total_points: partial.pts ?? 0,
    minutes: partial.minutes ?? 0,
    goalsScored: partial.goals ?? 0,
    assists: partial.assists ?? 0,
    fplMultiplier: partial.mult ?? 1,
    elementTypeId: partial.et ?? 4,
    posSingular: partial.pos ?? 'FWD',
    badgeUrl: partial.badge ?? `https://resources.premierleague.com/premierleague/badges/50/t${partial.code ?? 43}.png`,
    teamShort: partial.club ?? 'MCI',
  }
}

function squad(id, name, starters, bench = []) {
  return {
    leagueEntryId: id,
    teamName: name,
    error: null,
    starters,
    bench,
    displayStarters: starters,
    displayBench: bench,
  }
}

const fixtures = [
  {
    homeId: 1,
    awayId: 2,
    homeName: 'Toronto Gimli',
    awayName: 'Brampton Balrogs',
    homeLive: 42,
    awayLive: 28,
  },
  {
    homeId: 3,
    awayId: 4,
    homeName: 'Seoul Shire',
    awayName: 'Hackney Rohirrim',
    homeLive: 35,
    awayLive: 34,
  },
]

function crests(item) {
  return item.parts.filter((p) => p.t === 'tclot').map((p) => p.entryId)
}

function pls(item) {
  return item.parts.filter((p) => p.t === 'pl')
}

test('banner team word prefers the second word unless it is generic', () => {
  assert.equal(bannerTeamWord('Hackney Rohirrim'), 'Rohirrim')
  assert.equal(bannerTeamWord('Toronto Gimli'), 'Gimli')
  assert.equal(bannerTeamWord('Mordor SFG'), 'SFG')
  assert.equal(bannerTeamWord('Manchester United'), 'Manchester')
  assert.equal(bannerTeamWord('Bristol City'), 'Bristol')
  assert.equal(bannerTeamWord('Something XI'), 'Something')
  assert.equal(bannerTeamWord('Arsenal'), 'Arsenal')
  assert.equal(bannerTeamWord(''), '')
})

test('ticker is on unless ?ticker=0', () => {
  assert.equal(liveTickerHidden(''), false)
  assert.equal(liveTickerHidden('?festive=0'), false)
  assert.equal(liveTickerHidden('?ticker=0'), true)
  assert.equal(liveTickerHidden('?ticker=off'), true)
})

test('lead and closest matches carry both fantasy crests', () => {
  const model = buildBreakingTicker({
    gameweek: 13,
    squads: [
      squad(1, 'Toronto Gimli', [player({ element: 1, name: 'Quiet', pts: 2, minutes: 10 })]),
      squad(2, 'Brampton Balrogs', []),
      squad(3, 'Seoul Shire', []),
      squad(4, 'Hackney Rohirrim', []),
    ],
    fixtures,
  })
  const lead = model.items.find((item) => item.id.startsWith('lead-'))
  const close = model.items.find((item) => item.id.startsWith('close-'))
  assert.equal(lead.text, 'Gimli lead Balrogs by a week-high 14')
  assert.equal(lead.big, true)
  assert.deepEqual(crests(lead), [1, 2])
  assert.equal(close.text, "Shire edge Rohirrim in the week's closest match")
  assert.deepEqual(crests(close), [3, 4])
  assert.equal(model.flashing, true)
})

test('a goal line has the club badge beside the player and the fantasy crest beside the team', () => {
  const badge = 'https://resources.premierleague.com/premierleague/badges/50/t43.png'
  const model = buildBreakingTicker({
    gameweek: 13,
    squads: [
      squad(1, 'Brampton Balrogs', [
        player({ element: 10, name: 'Barnes', pts: 15, minutes: 70, goals: 2, et: 4, badge, club: 'NEW' }),
      ]),
    ],
    fixtures: [],
  })
  const goal = model.items.find((item) => item.id === 'goal-10')
  assert.ok(goal)
  assert.equal(goal.text, 'Barnes has 2 goals for Balrogs')
  assert.equal(/[+-]\d/.test(goal.text), false)
  const pl = pls(goal)
  assert.equal(pl.length, 1)
  assert.equal(pl[0].src, badge)
  assert.equal(pl[0].label, 'NEW')
  const nameAt = goal.parts.findIndex((p) => p.t === 'name' && p.v === 'Barnes')
  const plAt = goal.parts.findIndex((p) => p.t === 'pl')
  assert.equal(plAt, nameAt - 1)
  const teamAt = goal.parts.findIndex((p) => p.t === 'name' && p.v.startsWith('Balrogs'))
  const crestAt = goal.parts.findIndex((p) => p.t === 'tclot')
  assert.equal(crestAt, teamAt - 1)
  assert.equal(crests(goal)[0], 1)
})

test('a bench goal or assist says on the bench', () => {
  const model = buildBreakingTicker({
    gameweek: 13,
    squads: [
      squad(1, 'Hackney Rohirrim', [], [
        player({ element: 21, name: 'Isidor', pts: 4, minutes: 90, goals: 1, et: 4 }),
        player({ element: 22, name: 'Saka', pts: 3, minutes: 90, assists: 1, et: 3 }),
      ]),
    ],
    fixtures: [],
  })
  const goal = model.items.find((item) => item.id === 'goal-21')
  const assist = model.items.find((item) => item.id === 'assist-22')
  assert.equal(goal.text, 'Isidor scores on the bench for Rohirrim')
  assert.equal(assist.text, 'Saka assists on the bench for Rohirrim')
})

test('a defender goal and a captain haul are big', () => {
  const model = buildBreakingTicker({
    gameweek: 13,
    squads: [
      squad(1, 'Mordor SFG', [
        player({ element: 7, name: 'Gabriel', pts: 8, minutes: 55, goals: 1, et: 2, pos: 'DEF' }),
      ]),
      squad(2, 'Toronto Gimli', [
        player({ element: 8, name: 'Haaland', pts: 16, minutes: 70, goals: 1, mult: 2, et: 4 }),
      ]),
    ],
    fixtures: [],
  })
  const gabriel = model.items.find((item) => item.text.includes('Gabriel'))
  const haul = model.items.find((item) => item.id === 'haul-8')
  assert.equal(gabriel.big, true)
  assert.match(gabriel.text, /Gabriel scores/)
  assert.equal(haul.big, true)
  assert.match(haul.text, /Haaland leads the week with 16 as captain for Gimli/)
  assert.equal(model.flashing, true)
})

test('a goalless week does not invent a scorer', () => {
  const model = buildBreakingTicker({
    gameweek: 13,
    squads: [squad(1, 'Toronto Gimli', [player({ element: 1, name: 'Haaland', pts: 0, minutes: 0 })])],
    fixtures: [
      { homeId: 1, awayId: 2, homeName: 'Toronto Gimli', awayName: 'Brampton Balrogs', homeLive: 0, awayLive: 0 },
    ],
  })
  assert.equal(model.items.length, 1)
  assert.equal(model.items[0].id, 'waiting')
  assert.equal(model.flashing, false)
  assert.equal(buildBreakingTicker({ squads: [], gameweek: 13 }).items.length, 0)
})

test('the loop keeps at most 12 lines, newest events before the facts', () => {
  const starters = Array.from({ length: 14 }, (_, i) =>
    player({
      element: 100 + i,
      name: `P${i}`,
      pts: 6,
      minutes: 10 + i,
      goals: 1,
      et: 4,
    }),
  )
  const model = buildBreakingTicker({
    gameweek: 13,
    squads: [squad(1, 'Hackney Rohirrim', starters)],
    fixtures: [
      { homeId: 1, awayId: 2, homeName: 'Hackney Rohirrim', awayName: 'Toronto Gimli', homeLive: 40, awayLive: 10 },
    ],
  })
  assert.equal(model.items.length, MAX_TICKER_ITEMS)
  assert.equal(MAX_TICKER_ITEMS, 12)
  const goalIds = model.items.filter((item) => item.id.startsWith('goal-')).map((item) => item.id)
  assert.ok(goalIds.length >= 9)
  assert.deepEqual(goalIds, [...goalIds].sort((a, b) => Number(b.slice(5)) - Number(a.slice(5))))
  assert.equal(model.items.at(-1).id.startsWith('lead-'), true)
  assert.match(model.items.at(-1).text, /Rohirrim lead Gimli/)
})
