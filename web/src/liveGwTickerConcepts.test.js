import test from 'node:test'
import assert from 'node:assert/strict'
import {
  buildBreakingStories,
  buildGwFunFacts,
  buildGwTickerEvents,
  buildLiveTickerModel,
  mixTickerItems,
  tickerConceptFromSearch,
} from './liveGwTickerConcepts.js'

function player(partial) {
  return {
    element: partial.element,
    displayName: partial.name,
    total_points: partial.pts ?? 0,
    minutes: partial.minutes ?? 0,
    goalsScored: partial.goals ?? 0,
    assists: partial.assists ?? 0,
    dcCount: partial.dc ?? 0,
    fplMultiplier: partial.mult ?? 1,
    elementTypeId: partial.et ?? 4,
    posSingular: partial.pos ?? 'FWD',
  }
}

function squad(id, name, starters, bench = [], extra = {}) {
  return {
    leagueEntryId: id,
    teamName: name,
    error: null,
    starters,
    bench,
    displayStarters: starters,
    displayBench: bench,
    ...extra,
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

test('tickerConceptFromSearch — only 1 to 4, off by default', () => {
  assert.equal(tickerConceptFromSearch(''), null)
  assert.equal(tickerConceptFromSearch('?festive=0'), null)
  assert.equal(tickerConceptFromSearch('?ticker=1'), 1)
  assert.equal(tickerConceptFromSearch('?festive=christmas&ticker=4'), 4)
  assert.equal(tickerConceptFromSearch('?ticker=3&festive=0'), 3)
  assert.equal(tickerConceptFromSearch('?ticker=0'), null)
  assert.equal(tickerConceptFromSearch('?ticker=5'), null)
  assert.equal(tickerConceptFromSearch('?ticker=facts'), null)
  assert.equal(tickerConceptFromSearch('?ticker='), null)
})

test('fun facts — lead, closest, haul, brace, blank and bench from live rows', () => {
  const squads = [
    squad(1, 'Toronto Gimli', [
      player({ element: 10, name: 'Haaland', pts: 16, minutes: 70, goals: 2, et: 4, pos: 'FWD' }),
      player({ element: 11, name: 'Watkins', pts: 1, minutes: 77, et: 4, pos: 'FWD' }),
    ], [
      player({ element: 12, name: 'Benchman', pts: 6, minutes: 20, et: 3, pos: 'MID' }),
    ]),
    squad(2, 'Brampton Balrogs', [
      player({ element: 20, name: 'Salah', pts: 5, minutes: 80, goals: 1, et: 3, pos: 'MID' }),
    ]),
    squad(3, 'Seoul Shire', [
      player({ element: 30, name: 'Gabriel', pts: 8, minutes: 80, dc: 11, et: 2, pos: 'DEF' }),
    ]),
    squad(4, 'Hackney Rohirrim', [
      player({ element: 40, name: 'Quiet', pts: 2, minutes: 10, et: 3, pos: 'MID' }),
    ]),
  ]
  const facts = buildGwFunFacts({ squads, fixtures, gameweek: 14 })
  const byId = Object.fromEntries(facts.map((f) => [f.factId, f]))
  assert.equal(byId.lead.text, 'Toronto Gimli lead Brampton Balrogs by 14')
  assert.equal(byId.lead.big, true)
  assert.equal(byId.closest.text, 'Seoul Shire 35–34 Hackney Rohirrim')
  assert.equal(byId.haul.kicker, 'HAUL')
  assert.equal(byId.haul.text, 'Haaland has 16 for Toronto Gimli')
  assert.equal(byId.brace.kicker, 'BRACE')
  assert.equal(byId.brace.text, 'Haaland has 2 goals for Toronto Gimli')
  assert.equal(byId.blank.kicker, 'BLANK')
  assert.match(byId.blank.text, /Watkins has 1 after 77'/)
  assert.equal(byId.dc.text, 'Gabriel has defensive contributions for Seoul Shire')
  assert.equal(byId.dc.pointsLabel, '+2')
  assert.equal(byId.bench.text, '6 pts still on the bench for Toronto Gimli')
  assert.equal(byId['captain-haul'], undefined)
})

test('fun facts — captain haul and captain blank when multiplier is 2', () => {
  const squads = [
    squad(1, 'Toronto Gimli', [
      player({ element: 10, name: 'Haaland', pts: 16, minutes: 70, goals: 1, mult: 2, et: 4, pos: 'FWD' }),
    ]),
    squad(2, 'Brampton Balrogs', [
      player({ element: 20, name: 'Salah', pts: 4, minutes: 80, mult: 2, et: 3, pos: 'MID' }),
    ]),
  ]
  const facts = buildGwFunFacts({
    squads,
    fixtures: [fixtures[0]],
    gameweek: 14,
  })
  const haul = facts.find((f) => f.factId === 'captain-haul')
  const blank = facts.find((f) => f.factId === 'captain-blank')
  assert.equal(haul.kicker, 'CAPTAIN HAUL')
  assert.match(haul.text, /Haaland has 16 as captain/)
  assert.equal(haul.big, true)
  assert.equal(blank.kicker, 'CAPTAIN BLANK')
  assert.match(blank.text, /Salah has 4 as captain/)
  assert.equal(facts.some((f) => f.factId === 'haul'), false)
})

test('fun facts — a goalless week does not invent a scorer', () => {
  const squads = [
    squad(1, 'Toronto Gimli', [player({ element: 10, name: 'Haaland', pts: 0, minutes: 0 })]),
  ]
  const facts = buildGwFunFacts({
    squads,
    fixtures: [
      { homeId: 1, awayId: 2, homeName: 'Toronto Gimli', awayName: 'Brampton Balrogs', homeLive: 0, awayLive: 0 },
    ],
  })
  assert.equal(facts.length, 1)
  assert.equal(facts[0].text, 'Every match is level on 0')
  assert.equal(facts.some((f) => f.factId === 'top' || f.factId === 'haul'), false)
})

test('events — goals, assists and DC for owned players, with draft scoring', () => {
  const squads = [
    squad(1, 'Toronto Gimli', [
      player({ element: 10, name: 'Haaland', pts: 9, minutes: 70, goals: 1, assists: 1, et: 4, pos: 'FWD' }),
      player({ element: 11, name: 'Gabriel', pts: 8, minutes: 80, dc: 10, et: 2, pos: 'DEF' }),
      player({ element: 12, name: 'Booked', pts: 1, minutes: 40, et: 3, pos: 'MID' }),
    ], [
      player({ element: 13, name: 'Palmer', pts: 5, minutes: 30, goals: 1, et: 3, pos: 'MID' }),
    ]),
  ]
  const events = buildGwTickerEvents({
    squads,
    gameweek: 14,
    contributionLiveContext: {
      draftScoring: { goals_scored_FWD: 5, goals_scored_MID: 6, assists: 4 },
      liveFullByElementId: {
        11: {
          stats: { minutes: 80 },
          explain: [{ fixture: 1, stats: [{ identifier: 'defensive_contribution', points: 2 }] }],
        },
      },
    },
  })
  const goal = events.find((e) => e.id === 'goal-10')
  const assist = events.find((e) => e.id === 'assist-10')
  const dc = events.find((e) => e.id === 'dc-11')
  const benchGoal = events.find((e) => e.id === 'goal-13')
  assert.equal(goal.pointsLabel, '+5')
  assert.equal(goal.text, "70' Haaland · Toronto Gimli")
  assert.equal(goal.big, false)
  assert.equal(assist.pointsLabel, '+4')
  assert.equal(dc.pointsLabel, '+2')
  assert.equal(dc.kicker, 'DEF CON')
  assert.match(benchGoal.text, /bench/)
  assert.equal(benchGoal.pointsLabel, '+6')
  assert.equal(events.some((e) => e.elementId === 12), false)
  assert.ok(events[0].minutes >= events[events.length - 1].minutes)
})

test('events — DC falls back to the on-pitch threshold when explain has no points', () => {
  const events = buildGwTickerEvents({
    squads: [
      squad(3, 'Seoul Shire', [
        player({ element: 30, name: 'Gabriel', pts: 6, minutes: 70, dc: 12, et: 3, pos: 'MID' }),
        player({ element: 31, name: 'Short', pts: 2, minutes: 70, dc: 9, et: 2, pos: 'DEF' }),
      ]),
    ],
  })
  assert.equal(events.find((e) => e.id === 'dc-30')?.points, 2)
  assert.equal(events.find((e) => e.id === 'dc-31'), undefined)
})

test('events — a defender goal is treated as big', () => {
  const events = buildGwTickerEvents({
    squads: [
      squad(1, 'Mordor SFG', [
        player({ element: 7, name: 'Gabriel', pts: 8, minutes: 55, goals: 1, et: 2, pos: 'DEF' }),
      ]),
    ],
  })
  assert.equal(events[0].pointsLabel, '+6')
  assert.equal(events[0].big, true)
})

test('mixed feed folds a fact in after every second event', () => {
  const facts = [{ id: 'f1' }, { id: 'f2' }]
  const events = [{ id: 'e1' }, { id: 'e2' }, { id: 'e3' }]
  assert.deepEqual(
    mixTickerItems(facts, events).map((item) => item.id),
    ['e1', 'e2', 'f1', 'e3', 'f2'],
  )
  assert.deepEqual(mixTickerItems(facts, []).map((item) => item.id), ['f1', 'f2'])
})

test('breaking stories flash for a big lead and a defender goal', () => {
  const squads = [
    squad(1, 'Toronto Gimli', [
      player({ element: 10, name: 'Haaland', pts: 16, minutes: 70, goals: 2, et: 4, pos: 'FWD' }),
    ]),
    squad(2, 'Brampton Balrogs', [
      player({ element: 20, name: 'Gabriel', pts: 8, minutes: 60, goals: 1, et: 2, pos: 'DEF' }),
    ]),
  ]
  const input = { squads, fixtures, gameweek: 14 }
  const model = buildLiveTickerModel(4, input)
  assert.equal(model.flashing, true)
  assert.equal(model.label, 'breaking stories')
  assert.ok(model.items.every((item) => item.kind === 'story'))
  assert.match(model.items.map((item) => item.text).join(' | '), /Gabriel scores for Brampton Balrogs, \+6/)
  assert.match(model.items.map((item) => item.text).join(' | '), /Toronto Gimli lead Brampton Balrogs by 14/)
  const quiet = buildBreakingStories(
    [{ id: 'c', factId: 'closest', kind: 'fact', text: 'Seoul Shire 35–34 Hackney Rohirrim', points: 69, big: false, pointsLabel: null }],
    [],
  )
  assert.equal(quiet[0].big, false)
  assert.equal(buildLiveTickerModel(4, {
    squads: [squad(1, 'Toronto Gimli', [player({ element: 1, name: 'A', pts: 2, minutes: 10 })])],
    fixtures: [{ homeId: 1, awayId: 2, homeName: 'A', awayName: 'B', homeLive: 2, awayLive: 2 }],
    gameweek: 14,
  }).flashing, false)
})

test('models stay empty until a squad has loaded, then a quiet week says so', () => {
  assert.deepEqual(buildLiveTickerModel(2, { squads: [], gameweek: 14 }).items, [])
  const waiting = buildLiveTickerModel(2, {
    squads: [squad(1, 'Toronto Gimli', [player({ element: 1, name: 'A' })])],
    fixtures: [],
    gameweek: 14,
  })
  assert.equal(waiting.items.length, 1)
  assert.equal(waiting.items[0].text, 'No goals, assists or defensive contributions yet')
  assert.equal(waiting.flashing, false)
  assert.equal(buildLiveTickerModel(null, { squads: [squad(1, 'Toronto Gimli', [])] }).items.length, 0)
})
