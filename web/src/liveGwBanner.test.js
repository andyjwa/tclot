import test from 'node:test'
import assert from 'node:assert/strict'
import {
  buildBreakingTicker,
  liveTickerHidden,
  tickerStyleFromSearch,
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

test('ticker is on unless ?ticker=0, and style defaults to 1', () => {
  assert.equal(liveTickerHidden(''), false)
  assert.equal(liveTickerHidden('?festive=0'), false)
  assert.equal(liveTickerHidden('?ticker=0'), true)
  assert.equal(liveTickerHidden('?ticker=off'), true)
  assert.equal(liveTickerHidden('?tickerstyle=2'), false)
  assert.equal(tickerStyleFromSearch(''), 1)
  assert.equal(tickerStyleFromSearch('?tickerstyle=1'), 1)
  assert.equal(tickerStyleFromSearch('?tickerstyle=4'), 4)
  assert.equal(tickerStyleFromSearch('?tickerstyle=9'), 1)
  assert.equal(tickerStyleFromSearch('?festive=christmas&tickerstyle=2'), 2)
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
  assert.equal(lead.text, 'Toronto Gimli lead Brampton Balrogs by 14')
  assert.equal(lead.big, true)
  assert.deepEqual(crests(lead), [1, 2])
  assert.equal(close.text, 'Seoul Shire 35–34 Hackney Rohirrim')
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
  assert.match(goal.text, /Barnes has 2 goals for Brampton Balrogs/)
  const pl = pls(goal)
  assert.equal(pl.length, 1)
  assert.equal(pl[0].src, badge)
  assert.equal(pl[0].label, 'NEW')
  const nameAt = goal.parts.findIndex((p) => p.t === 'name' && p.v === 'Barnes')
  const plAt = goal.parts.findIndex((p) => p.t === 'pl')
  assert.equal(plAt, nameAt - 1)
  const teamAt = goal.parts.findIndex((p) => p.t === 'name' && p.v === 'Brampton Balrogs')
  const crestAt = goal.parts.findIndex((p) => p.t === 'tclot')
  assert.equal(crestAt, teamAt - 1)
  assert.equal(crests(goal)[0], 1)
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
  assert.match(haul.text, /Haaland has 16 as captain for Toronto Gimli/)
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
