import assert from 'node:assert/strict'
import test from 'node:test'
import {
  buildWaiverGroupsForGameweek,
  buildWaiverTeamsAllGameweeks,
} from '../src/waiverGroups.js'

const rows = [
  {
    transactionId: 1,
    entry: 10,
    gameweek: 12,
    transactionKind: 'w',
    waiverWireIndex: 2,
    added: '2026-01-02T00:00:00Z',
    teamName: 'Bravo',
  },
  {
    transactionId: 2,
    entry: 20,
    gameweek: 12,
    transactionKind: 'w',
    waiverWireIndex: 1,
    added: '2026-01-02T00:00:00Z',
    teamName: 'Alpha',
  },
  {
    transactionId: 3,
    entry: 10,
    gameweek: 13,
    transactionKind: 'f',
    waiverWireIndex: null,
    added: '2026-01-09T00:00:00Z',
    teamName: 'Bravo',
  },
  {
    transactionId: 4,
    entry: 10,
    gameweek: 13,
    transactionKind: 'w',
    waiverWireIndex: 1,
    added: '2026-01-08T00:00:00Z',
    teamName: 'Bravo',
  },
  {
    transactionId: 5,
    entry: 30,
    gameweek: 11,
    transactionKind: 'w',
    waiverWireIndex: 1,
    added: '2026-01-01T00:00:00Z',
    teamName: 'Charlie',
  },
]

const fplToLeague = new Map([
  [10, 100],
  [20, 200],
  [30, 300],
])
const rankByFpl = new Map([
  [10, 2],
  [20, 1],
  [30, 3],
])

test('buildWaiverGroupsForGameweek — league run order, waivers before free agency', () => {
  const gw12 = buildWaiverGroupsForGameweek(rows, 12, fplToLeague)
  assert.deepEqual(
    gw12.map((g) => g.teamName),
    ['Alpha', 'Bravo'],
  )
  assert.equal(gw12[0].moves[0].waiverProcessOrder, 1)
  assert.equal(gw12[1].moves[0].waiverProcessOrder, 2)
  assert.equal(gw12[0].leagueEntryId, 200)

  const gw13 = buildWaiverGroupsForGameweek(rows, 13, fplToLeague)
  assert.equal(gw13.length, 1)
  assert.deepEqual(
    gw13[0].moves.map((m) => m.transactionKind),
    ['w', 'f'],
  )
  assert.equal(gw13[0].moves[0].waiverProcessOrder, 1)
  assert.equal(gw13[0].moves[1].waiverProcessOrder, null)
})

test('buildWaiverTeamsAllGameweeks — totals, newest gameweek first, standings order', () => {
  const teams = buildWaiverTeamsAllGameweeks(rows, fplToLeague, rankByFpl)
  assert.deepEqual(
    teams.map((t) => [t.teamName, t.moves.length]),
    [
      ['Alpha', 1],
      ['Bravo', 3],
      ['Charlie', 1],
    ],
  )
  const bravo = teams[1]
  assert.deepEqual(
    bravo.gameweeks.map((s) => [s.gw, s.moves.length]),
    [
      [13, 2],
      [12, 1],
    ],
  )
  assert.equal(bravo.gameweeks[1].moves[0].waiverProcessOrder, 2)
  assert.equal(buildWaiverTeamsAllGameweeks([], fplToLeague).length, 0)
})
