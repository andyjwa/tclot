import assert from 'node:assert/strict'
import test from 'node:test'
import {
  firstWaiverDelta,
  firstWaiverGameweeks,
  firstWaiverSeasonTotals,
  firstWaiversForGameweek,
  firstWaiversNewestFirst,
  formatSignedPoints,
  latestFirstWaiverGameweek,
} from './firstWaivers.js'

function waiver(overrides) {
  return {
    transactionKind: 'w',
    gameweek: 14,
    entry: 1,
    teamName: 'Mordor S.F.G',
    leagueEntryId: 10,
    transactionId: 1,
    waiverPriority: 1,
    waiverWireIndex: 1,
    added: '2026-12-01T00:00:00Z',
    pickedUpPlayerGwPoints: 6,
    droppedPlayerGwPoints: 2,
    ...overrides,
  }
}

test('first waiver is the best successful priority, not a later claim', () => {
  const rows = [
    waiver({ transactionId: 2, waiverPriority: 2, waiverWireIndex: 4, pickedUpPlayerGwPoints: 9, droppedPlayerGwPoints: 1 }),
    waiver({ transactionId: 1, waiverPriority: 1, waiverWireIndex: 8, pickedUpPlayerGwPoints: 6, droppedPlayerGwPoints: 2 }),
    waiver({ transactionId: 9, entry: 2, teamName: 'Brampton Balrogs', waiverPriority: 1, waiverWireIndex: 2 }),
    waiver({ transactionId: 8, transactionKind: 'f', entry: 3, waiverPriority: null, waiverWireIndex: null }),
    waiver({ transactionId: 7, failed: true, entry: 4, waiverPriority: 1, waiverWireIndex: 1 }),
    waiver({ transactionId: 6, gameweek: 13, entry: 1, waiverPriority: 1 }),
  ]
  const picked = firstWaiversForGameweek(rows, 14)
  assert.deepEqual(
    picked.map((r) => r.transactionId),
    [9, 1],
  )
})

test('a failed top priority leaves the next successful claim as first', () => {
  const rows = [
    waiver({ transactionId: 2, waiverPriority: 2, waiverWireIndex: 5 }),
  ]
  assert.equal(firstWaiversForGameweek(rows, '14')[0].transactionId, 2)
  assert.deepEqual(firstWaiversForGameweek(rows, 15), [])
})

test('firstWaiverDelta is in minus out, and unknown when either side is missing', () => {
  assert.equal(firstWaiverDelta(waiver({ pickedUpPlayerGwPoints: 8, droppedPlayerGwPoints: 3 })), 5)
  assert.equal(firstWaiverDelta(waiver({ pickedUpPlayerGwPoints: 0, droppedPlayerGwPoints: 2 })), -2)
  assert.equal(firstWaiverDelta(waiver({ pickedUpPlayerGwPoints: 4, droppedPlayerGwPoints: null })), null)
  assert.equal(firstWaiverDelta(waiver({ pickedUpPlayerGwPoints: null, droppedPlayerGwPoints: 1 })), null)
  assert.equal(formatSignedPoints(5), '+5')
  assert.equal(formatSignedPoints(-2), '-2')
  assert.equal(formatSignedPoints(0), '0')
  assert.equal(formatSignedPoints(null), '—')
})

test('first waiver gameweeks skip free agency and failed bids, latest is the max', () => {
  const rows = [
    waiver({ gameweek: 12, transactionId: 1 }),
    waiver({ gameweek: 14, transactionId: 2 }),
    waiver({ gameweek: 14, entry: 2, transactionId: 3 }),
    waiver({ gameweek: 13, transactionKind: 'f', transactionId: 4 }),
    waiver({ gameweek: 11, failed: true, transactionId: 5 }),
  ]
  assert.deepEqual(firstWaiverGameweeks(rows), [12, 14])
  assert.equal(latestFirstWaiverGameweek(rows), 14)
  assert.equal(latestFirstWaiverGameweek([]), null)
})

test('first waivers list newest gameweek first, wire order within the week', () => {
  const rows = [
    waiver({ gameweek: 13, transactionId: 1 }),
    waiver({ gameweek: 14, entry: 2, transactionId: 2 }),
    waiver({ gameweek: 14, transactionId: 3, waiverPriority: 2, waiverWireIndex: 5 }),
    waiver({ gameweek: 14, transactionId: 4, waiverPriority: 1, waiverWireIndex: 9 }),
  ]
  assert.deepEqual(
    firstWaiversNewestFirst(rows).map((r) => [r.gameweek, r.transactionId]),
    [
      [14, 2],
      [14, 4],
      [13, 1],
    ],
  )
})

test('season totals sum known first-waiver deltas and rank by that total', () => {
  const rows = [
    waiver({ gameweek: 13, entry: 1, transactionId: 1, waiverWireIndex: 1, pickedUpPlayerGwPoints: 8, droppedPlayerGwPoints: 3 }),
    waiver({ gameweek: 14, entry: 1, transactionId: 2, waiverPriority: 1, waiverWireIndex: 3, pickedUpPlayerGwPoints: 1, droppedPlayerGwPoints: 4 }),
    waiver({ gameweek: 14, entry: 1, transactionId: 3, waiverPriority: 2, waiverWireIndex: 6, pickedUpPlayerGwPoints: 20, droppedPlayerGwPoints: 0 }),
    waiver({ gameweek: 13, entry: 2, teamName: 'Brampton Balrogs', transactionId: 4, waiverWireIndex: 2, pickedUpPlayerGwPoints: 10, droppedPlayerGwPoints: 1 }),
    waiver({ gameweek: 14, entry: 2, teamName: 'Brampton Balrogs', transactionId: 5, waiverWireIndex: 1, pickedUpPlayerGwPoints: null, droppedPlayerGwPoints: null }),
  ]
  const totals = firstWaiverSeasonTotals(rows)
  assert.deepEqual(
    totals.map((t) => [t.entry, t.total, t.count, t.scored]),
    [
      [2, 9, 2, 1],
      [1, 2, 2, 2],
    ],
  )
})
