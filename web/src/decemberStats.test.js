import assert from 'node:assert/strict'
import test from 'node:test'
import {
  buildDecemberStats,
  decemberGameweeks,
  formatDecemberGwLabel,
  monthOfKickoffs,
  torontoMonth,
} from './decemberStats.js'

test('Toronto month follows America/Toronto, including the Dec 1 midnight boundary', () => {
  assert.equal(torontoMonth('2026-12-01T04:30:00Z'), 11)
  assert.equal(torontoMonth('2026-12-01T05:00:00Z'), 12)
  assert.equal(torontoMonth('2027-01-01T04:59:00Z'), 12)
  assert.equal(torontoMonth('2027-01-01T05:00:00Z'), 1)
  assert.equal(torontoMonth('not-a-date'), null)
})

test('a gameweek takes the month of most kickoffs, and a tie follows the earliest kickoff', () => {
  assert.equal(
    monthOfKickoffs([
      { month: 11, ms: 1 },
      { month: 12, ms: 2 },
      { month: 12, ms: 3 },
      { month: 12, ms: 4 },
    ]),
    12,
  )
  assert.equal(
    monthOfKickoffs([
      { month: 11, ms: 1 },
      { month: 11, ms: 2 },
      { month: 11, ms: 3 },
      { month: 12, ms: 4 },
    ]),
    11,
  )
  assert.equal(
    monthOfKickoffs([
      { month: 11, ms: 1 },
      { month: 11, ms: 2 },
      { month: 12, ms: 3 },
      { month: 12, ms: 4 },
    ]),
    11,
  )
  assert.equal(
    monthOfKickoffs([
      { month: 12, ms: 5 },
      { month: 12, ms: 6 },
      { month: 1, ms: 1 },
      { month: 1, ms: 2 },
    ]),
    1,
  )
})

test('december gameweeks come from fixture kickoffs, with a deadline fallback', () => {
  const fixtures = [
    { event: 12, kickoff_time: '2026-11-28T15:00:00Z' },
    { event: 12, kickoff_time: '2026-11-28T17:30:00Z' },
    { event: 13, kickoff_time: '2026-12-02T19:30:00Z' },
    { event: 18, kickoff_time: '2026-12-30T19:30:00Z' },
    { event: 19, kickoff_time: '2027-01-02T15:00:00Z' },
    { event: 9, kickoff_time: '2026-10-31T23:00:00Z' },
    { event: 9, kickoff_time: '2026-11-01T15:00:00Z' },
    { event: 9, kickoff_time: '2026-11-02T15:00:00Z' },
  ]
  const events = [
    { id: 12, deadline_time: '2026-11-28T13:30:00Z' },
    { id: 13, deadline_time: '2026-12-02T18:30:00Z' },
    { id: 20, deadline_time: '2026-12-15T18:30:00Z' },
    { id: 21, deadline_time: '2027-01-04T18:30:00Z' },
  ]
  const gws = decemberGameweeks(fixtures, events)
  assert.deepEqual([...gws].sort((a, b) => a - b), [13, 18, 20])
  assert.equal(formatDecemberGwLabel([...gws]), 'GW 13, GW 18, GW 20')
  assert.equal(formatDecemberGwLabel([13, 14, 15, 18]), 'GW 13–15, GW 18')
})

const teams = [
  { id: 1, teamName: 'Alpha', manager: 'Ann', fplEntryId: 101 },
  { id: 2, teamName: 'Bravo', manager: 'Ben', fplEntryId: 102 },
  { id: 3, teamName: 'Charlie', manager: 'Cara', fplEntryId: 103 },
  { id: 4, teamName: 'Delta', manager: 'Dee', fplEntryId: 104 },
]

const fixtures = [
  { event: 12, kickoff_time: '2026-11-28T15:00:00Z' },
  { event: 13, kickoff_time: '2026-12-05T15:00:00Z' },
  { event: 14, kickoff_time: '2026-12-12T15:00:00Z' },
]

test('december table ignores other months and ranks by points, then points for, then name', () => {
  const matches = [
    {
      event: 12,
      finished: true,
      league_entry_1: 1,
      league_entry_2: 2,
      league_entry_1_points: 100,
      league_entry_2_points: 0,
    },
    {
      event: 13,
      finished: true,
      league_entry_1: 1,
      league_entry_2: 2,
      league_entry_1_points: 50,
      league_entry_2_points: 40,
    },
    {
      event: 13,
      finished: true,
      league_entry_1: 3,
      league_entry_2: 4,
      league_entry_1_points: 30,
      league_entry_2_points: 30,
    },
    {
      event: 14,
      finished: true,
      league_entry_1: 1,
      league_entry_2: 3,
      league_entry_1_points: 10,
      league_entry_2_points: 70,
    },
    {
      event: 14,
      finished: true,
      league_entry_1: 2,
      league_entry_2: 4,
      league_entry_1_points: 20,
      league_entry_2_points: 25,
    },
    {
      event: 15,
      finished: false,
      started: false,
      league_entry_1: 1,
      league_entry_2: 4,
      league_entry_1_points: 0,
      league_entry_2_points: 0,
    },
  ]
  const stats = buildDecemberStats({ matches, fixtures, teams, waiverRows: [] })
  assert.deepEqual(stats.gameweeks, [13, 14])
  assert.equal(stats.finishedCount, 4)
  assert.deepEqual(
    stats.rows.map((row) => [row.teamName, row.total, row.gf, row.matches_won, row.matches_drawn, row.matches_lost, row.gd]),
    [
      ['Charlie', 4, 100, 1, 1, 0, 60],
      ['Delta', 4, 55, 1, 1, 0, 5],
      ['Alpha', 3, 60, 1, 0, 1, -50],
      ['Bravo', 0, 60, 0, 0, 2, -15],
    ],
  )
  const alpha = stats.rows.find((row) => row.teamName === 'Alpha')
  assert.equal(alpha.form.filter(Boolean).map((item) => item.result).join(''), 'WL')
  assert.equal(alpha.next, null)
  assert.equal(stats.highlights.highestScore.points, 70)
  assert.equal(stats.highlights.highestScore.entries[0].teamName, 'Charlie')
  assert.equal(stats.highlights.biggestWin.margin, 60)
  assert.equal(stats.highlights.biggestWin.entries[0].teamName, 'Charlie')
  assert.equal(stats.highlights.longestWinStreak.length, 1)
  assert.deepEqual(stats.highlights.longestWinStreak.teams.sort(), ['Alpha', 'Charlie', 'Delta'])
  assert.equal(stats.highlights.longestUnbeaten.length, 2)
  assert.deepEqual(stats.highlights.longestUnbeaten.teams.sort(), ['Charlie', 'Delta'])
  assert.deepEqual(stats.highlights.mostPoints, { points: 100, teams: ['Charlie'] })
  assert.deepEqual(stats.highlights.grinch.teams, ['Bravo'])
  assert.equal(stats.highlights.grinch.losses, 2)
  assert.equal(stats.highlights.grinch.lowestScore, 20)
})

test('waivers count only successful rows in december gameweeks', () => {
  const stats = buildDecemberStats({
    matches: [],
    fixtures,
    teams,
    waiverRows: [
      {
        entry: 101,
        gameweek: 12,
        pickedName: 'Haaland',
        droppedName: 'Watkins',
        transactionKind: 'w',
      },
      {
        entry: 101,
        gameweek: 13,
        pickedName: 'Salah',
        droppedName: 'Kane',
        transactionKind: 'w',
      },
      {
        entry: 103,
        gameweek: 14,
        pickedName: 'Saka',
        droppedName: 'Martinelli',
        transactionKind: 'f',
      },
      {
        entry: 103,
        gameweek: 14,
        pickedName: 'Palmer',
        droppedName: 'Mbeumo',
        transactionKind: 'w',
      },
    ],
  })
  const alpha = stats.rows.find((row) => row.teamName === 'Alpha')
  const charlie = stats.rows.find((row) => row.teamName === 'Charlie')
  const bravo = stats.rows.find((row) => row.teamName === 'Bravo')
  assert.deepEqual(alpha.added.map((move) => move.name), ['Salah'])
  assert.deepEqual(alpha.dropped.map((move) => move.name), ['Kane'])
  assert.equal(alpha.added[0].kind, 'w')
  assert.deepEqual(charlie.added.map((move) => `${move.name}:${move.kind}`), ['Palmer:w', 'Saka:f'])
  assert.equal(bravo.addedCount, 0)
  assert.equal(bravo.droppedCount, 0)
  assert.equal(stats.finishedCount, 0)
  assert.equal(stats.highlights.highestScore, null)
  assert.equal(stats.highlights.grinch, null)
  assert.equal(stats.rows.every((row) => row.total === 0 && row.pl === 0), true)
})

test('an empty december still lists every team at zero', () => {
  const stats = buildDecemberStats({
    matches: [
      {
        event: 13,
        finished: false,
        started: true,
        league_entry_1: 1,
        league_entry_2: 2,
      },
    ],
    fixtures,
    teams,
    waiverRows: [],
    now: new Date('2026-12-01T18:00:00Z'),
  })
  assert.equal(stats.kickedOff, false)
  assert.equal(stats.rows.length, 4)
  assert.equal(stats.rows.every((row) => row.total === 0 && row.gf === 0), true)
  assert.equal(stats.rows.find((row) => row.teamName === 'Alpha').next?.name, 'Bravo')
})

test('kickoff, not the H2H started flag, decides that December football is underway', () => {
  const before = buildDecemberStats({
    matches: [],
    fixtures,
    teams,
    now: new Date('2026-12-01T18:00:00Z'),
  })
  const after = buildDecemberStats({
    matches: [],
    fixtures,
    teams,
    now: new Date('2026-12-05T16:00:00Z'),
  })
  assert.equal(before.kickedOff, false)
  assert.equal(before.finishedCount, 0)
  assert.equal(after.kickedOff, true)
  assert.equal(after.finishedCount, 0)
})
