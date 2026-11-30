import assert from 'node:assert/strict'
import test from 'node:test'
import {
  groupScheduleByGw,
  orderScheduleGwGroups,
  orderScheduleTeamRows,
  buildTeamScheduleRows,
  summarizeTeamSchedule,
  SCHEDULE_MATCH_TYPES,
  filterScheduleGroupsByType,
  filterScheduleTeamRowsByType,
} from './standingsScheduleDerivations.js'
import {
  douchebagSneakEntryIdsFromGwFixtures,
  heroDefeatEntryIdsFromGwFixtures,
  villainVictoryEntryIdsFromGwFixtures,
} from './gwRawPointsRankSeason.js'

const idToName = { 1: 'Alpha', 2: 'Bravo', 3: 'Charlie', 4: 'Delta' }

const matches = [
  {
    event: 1,
    finished: true,
    league_entry_1: 1,
    league_entry_2: 2,
    league_entry_1_points: 50,
    league_entry_2_points: 40,
  },
  {
    event: 1,
    finished: true,
    league_entry_1: 3,
    league_entry_2: 4,
    league_entry_1_points: 30,
    league_entry_2_points: 30,
  },
  {
    event: 2,
    finished: true,
    league_entry_1: 1,
    league_entry_2: 3,
    league_entry_1_points: 20,
    league_entry_2_points: 60,
  },
  {
    event: 2,
    finished: true,
    league_entry_1: 2,
    league_entry_2: 4,
    league_entry_1_points: 45,
    league_entry_2_points: 30,
  },
  {
    event: 3,
    finished: false,
    league_entry_1: 1,
    league_entry_2: 4,
  },
  {
    event: 3,
    finished: false,
    league_entry_1: 2,
    league_entry_2: 3,
  },
]

test('groupScheduleByGw — sorts GWs ascending and tags finished', () => {
  const groups = groupScheduleByGw(matches, idToName)
  assert.deepEqual(
    groups.map((g) => g.event),
    [1, 2, 3],
  )
  assert.equal(groups[0].finished, true)
  assert.equal(groups[1].finished, true)
  assert.equal(groups[2].finished, false)
  assert.equal(groups[0].fixtures.length, 2)
  assert.equal(groups[0].fixtures[0].homeName, 'Alpha')
  assert.equal(groups[0].fixtures[0].homePts, 50)
  assert.equal(groups[2].fixtures[0].homePts, null)
})

test('orderScheduleGwGroups — All/Fixtures keep 1–38; Results is latest first', () => {
  const groups = groupScheduleByGw(matches, idToName)
  assert.deepEqual(
    orderScheduleGwGroups(groups, 'all').map((g) => g.event),
    [1, 2, 3],
  )
  assert.deepEqual(
    orderScheduleGwGroups(groups, 'fixtures').map((g) => g.event),
    [1, 2, 3],
  )
  assert.deepEqual(
    orderScheduleGwGroups(groups, 'results').map((g) => g.event),
    [3, 2, 1],
  )
})

test('orderScheduleTeamRows — Results is latest GW first', () => {
  const rows = buildTeamScheduleRows(1, matches, idToName)
  assert.deepEqual(
    orderScheduleTeamRows(rows, 'all').map((r) => r.event),
    [1, 2, 3],
  )
  assert.deepEqual(
    orderScheduleTeamRows(rows, 'results').map((r) => r.event),
    [3, 2, 1],
  )
})

test('buildTeamScheduleRows — chronological with H/A and W/L/D', () => {
  const rows = buildTeamScheduleRows(1, matches, idToName)
  assert.equal(rows.length, 3)
  assert.deepEqual(
    rows.map((r) => r.event),
    [1, 2, 3],
  )
  assert.equal(rows[0].location, 'H')
  assert.equal(rows[0].opponentName, 'Bravo')
  assert.equal(rows[0].result, 'W')
  assert.equal(rows[1].location, 'H')
  assert.equal(rows[1].result, 'L')
  assert.equal(rows[2].finished, false)
  assert.equal(rows[2].result, null)
})

test('summarizeTeamSchedule — W/L/D + streak + avg from filtered rows only', () => {
  const aRows = buildTeamScheduleRows(1, matches, idToName)
  const aSummary = summarizeTeamSchedule(aRows)
  assert.equal(aSummary.wins, 1)
  assert.equal(aSummary.losses, 1)
  assert.equal(aSummary.draws, 0)
  assert.equal(aSummary.streakLabel, 'L1')
  assert.equal(aSummary.avgPoints, 35)
  assert.equal(aSummary.finishedCount, 2)
})

test('summarizeTeamSchedule — extends streak across consecutive same-result GWs', () => {
  const rows = [
    { event: 1, finished: true, result: 'W', myPoints: 50 },
    { event: 2, finished: true, result: 'W', myPoints: 60 },
    { event: 3, finished: true, result: 'W', myPoints: 70 },
    { event: 4, finished: false, result: null, myPoints: null },
  ]
  const s = summarizeTeamSchedule(rows)
  assert.equal(s.streakLabel, 'W3')
  assert.equal(s.wins, 3)
})

test('SCHEDULE_MATCH_TYPES — awards already shown on fixtures', () => {
  assert.deepEqual(
    SCHEDULE_MATCH_TYPES.map((t) => t.label),
    ['Villains Victory', 'Heroes Defeat', 'The Motty', 'Douchebag Sneak'],
  )
})

test('filterScheduleGroupsByType — either side of the award keeps the fixture', () => {
  const groups = [
    {
      event: 5,
      finished: true,
      fixtures: [
        { event: 5, homeId: 1, awayId: 2 },
        { event: 5, homeId: 3, awayId: 4 },
      ],
    },
    {
      event: 6,
      finished: false,
      fixtures: [{ event: 6, homeId: 1, awayId: 3 }],
    },
  ]
  const awards = new Map([
    [
      5,
      {
        villain: new Set([2]),
        hero: new Set([1]),
        sneak: new Set(),
        motty: new Set([3]),
      },
    ],
    [6, { villain: new Set(), hero: new Set(), sneak: new Set(), motty: new Set() }],
  ])
  const villains = filterScheduleGroupsByType(groups, 'villain', awards)
  assert.equal(villains.length, 1)
  assert.deepEqual(
    villains[0].fixtures.map((f) => f.homeId),
    [1],
  )
  const heroes = filterScheduleGroupsByType(groups, 'hero', awards)
  assert.deepEqual(
    heroes[0].fixtures.map((f) => f.awayId),
    [2],
  )
  const motty = filterScheduleGroupsByType(groups, 'motty', awards)
  assert.deepEqual(
    motty[0].fixtures.map((f) => f.homeId),
    [3],
  )
  const all = filterScheduleGroupsByType(groups, 'all', awards)
  assert.equal(all.length, 2)
  assert.equal(all[1].event, 6)
})

test('filterScheduleTeamRowsByType — opponent award still counts', () => {
  const rows = [
    { event: 5, location: 'H', opponentId: 2 },
    { event: 8, location: 'A', opponentId: 9 },
  ]
  const awards = new Map([
    [5, { villain: new Set([2]) }],
    [8, { sneak: new Set([1]) }],
  ])
  const villains = filterScheduleTeamRowsByType(rows, 1, 'villain', awards)
  assert.equal(villains.length, 1)
  assert.equal(villains[0].event, 5)
  const sneaks = filterScheduleTeamRowsByType(rows, 1, 'sneak', awards)
  assert.equal(sneaks.length, 1)
  assert.equal(sneaks[0].event, 8)
  assert.equal(filterScheduleTeamRowsByType(rows, 1, 'hero', awards).length, 0)
})

function eightTeamGw(scores) {
  const ids = Object.keys(scores).map(Number)
  const fixtures = []
  for (let i = 0; i < ids.length; i += 2) {
    const homeId = ids[i]
    const awayId = ids[i + 1]
    fixtures.push({
      event: 1,
      finished: true,
      homeId,
      awayId,
      homePts: scores[homeId],
      awayPts: scores[awayId],
    })
  }
  return fixtures
}

test('type filter uses the same villain, hero, and sneak rules as the banners', () => {
  // 1st 80 beats 2nd 70 (hero), 5th 50 beats 6th 40 (sneak),
  // 7th 30 beats 8th 20 (villain).
  const fixtures = eightTeamGw({
    1: 80,
    2: 70,
    3: 60,
    4: 55,
    5: 50,
    6: 40,
    7: 30,
    8: 20,
  })
  const awards = new Map([
    [
      1,
      {
        villain: villainVictoryEntryIdsFromGwFixtures(fixtures),
        hero: heroDefeatEntryIdsFromGwFixtures(fixtures),
        sneak: douchebagSneakEntryIdsFromGwFixtures(fixtures),
        motty: new Set(),
      },
    ],
  ])
  const groups = [{ event: 1, finished: true, fixtures }]
  assert.deepEqual(
    filterScheduleGroupsByType(groups, 'villain', awards)[0].fixtures.map(
      (f) => f.homeId,
    ),
    [7],
  )
  assert.deepEqual(
    filterScheduleGroupsByType(groups, 'hero', awards)[0].fixtures.map(
      (f) => f.homeId,
    ),
    [1],
  )
  assert.deepEqual(
    filterScheduleGroupsByType(groups, 'sneak', awards)[0].fixtures.map(
      (f) => f.homeId,
    ),
    [5],
  )
})

test('summarizeTeamSchedule — empty/all-upcoming returns nulls', () => {
  const s = summarizeTeamSchedule([
    { event: 1, finished: false, result: null, myPoints: null },
  ])
  assert.equal(s.wins, 0)
  assert.equal(s.streakLabel, null)
  assert.equal(s.avgPoints, null)
})
