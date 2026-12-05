import assert from 'node:assert/strict'
import test from 'node:test'
import {
  decorateFailedWaiverClaims,
  failedClaimCountByEntry,
  failedWaiverClaimsFromTransactions,
  failedLosersForWaiver,
  isFailedWaiverClaim,
  mergeFailedWaiverClaims,
  selectFailedWaiverClaims,
} from './failedWaiverClaims.js'

// Real shape from transactions.json: a denied invalid bid for 166, an
// accepted waiver of Schade (94), and a lower-priority bid denied ('do').
const gw1 = [
  {
    added: '2026-08-18T08:02:03.121599Z',
    element_in: 166,
    element_out: 316,
    entry: 18269,
    event: 1,
    id: 295997,
    index: 3,
    kind: 'w',
    result: 'di',
  },
  {
    added: '2026-08-18T20:17:22.412005Z',
    element_in: 94,
    element_out: 525,
    entry: 4895,
    event: 1,
    id: 356349,
    index: 1,
    kind: 'w',
    result: 'a',
  },
  {
    added: '2026-08-18T20:17:22.412055Z',
    element_in: 315,
    element_out: 525,
    entry: 4895,
    event: 1,
    id: 356350,
    index: 9,
    kind: 'w',
    result: 'do',
  },
]

test('isFailedWaiverClaim — outbid and invalid only', () => {
  assert.equal(isFailedWaiverClaim(gw1[0]), true)
  assert.equal(isFailedWaiverClaim(gw1[1]), false)
  assert.equal(isFailedWaiverClaim({ ...gw1[0], result: 'p' }), false)
  assert.equal(isFailedWaiverClaim({ ...gw1[0], kind: 'f', result: 'di' }), false)
  assert.equal(isFailedWaiverClaim({ ...gw1[0], element_in: null }), false)
  assert.equal(isFailedWaiverClaim(null), false)
})

test('failed claims name who won the player on waivers, when someone else did', () => {
  const txs = [
    ...gw1,
    {
      added: '2026-08-18T20:17:22.000Z',
      element_in: 166,
      element_out: 10,
      entry: 101,
      event: 1,
      id: 300000,
      index: 2,
      kind: 'w',
      result: 'a',
    },
  ]
  const claims = failedWaiverClaimsFromTransactions(txs)
  assert.deepEqual(
    claims.map((c) => [c.transactionId, c.element_in, c.entry, c.winnerEntry]),
    [
      [295997, 166, 18269, 101],
      [356350, 315, 4895, null],
    ],
  )
})

test('a manager who also won the player is not listed as the rival', () => {
  const claims = failedWaiverClaimsFromTransactions([
    {
      id: 1,
      kind: 'w',
      result: 'a',
      event: 4,
      entry: 10,
      element_in: 50,
      element_out: 1,
      index: 1,
      added: '2026-09-01T00:00:00Z',
    },
    {
      id: 2,
      kind: 'w',
      result: 'do',
      event: 4,
      entry: 10,
      element_in: 50,
      element_out: 2,
      index: 4,
      added: '2026-09-01T00:00:01Z',
    },
  ])
  assert.equal(claims.length, 1)
  assert.equal(claims[0].winnerEntry, null)
})

test('pending, free agency, and accepted swaps are left out', () => {
  const claims = failedWaiverClaimsFromTransactions([
    { id: 1, kind: 'w', result: 'p', event: 2, entry: 1, element_in: 9, index: 1 },
    { id: 2, kind: 'f', result: 'di', event: 2, entry: 1, element_in: 9, index: 1 },
    { id: 3, kind: 'w', result: 'a', event: 2, entry: 1, element_in: 9, index: 1 },
    { id: 4, kind: 'w', result: 'do', event: 0, entry: 1, element_in: 9 },
  ])
  assert.deepEqual(claims, [])
  assert.deepEqual(failedWaiverClaimsFromTransactions(null), [])
})

test('failed claims sort by waiver wire index within the gameweek', () => {
  const claims = failedWaiverClaimsFromTransactions([
    { id: 2, kind: 'w', result: 'do', event: 3, entry: 2, element_in: 8, index: 6, added: '2026-09-02T00:00:00Z' },
    { id: 1, kind: 'w', result: 'di', event: 3, entry: 1, element_in: 7, index: 2, added: '2026-09-03T00:00:00Z' },
  ])
  assert.deepEqual(
    claims.map((c) => c.transactionId),
    [1, 2],
  )
})

test('decorateFailedWaiverClaims resolves short-lived labels', () => {
  const [claim] = decorateFailedWaiverClaims(
    failedWaiverClaimsFromTransactions([
      ...gw1,
      {
        id: 300000,
        kind: 'w',
        result: 'a',
        event: 1,
        entry: 101,
        element_in: 166,
        element_out: 10,
        index: 2,
        added: '2026-08-18T20:17:22.000Z',
      },
    ]),
    {
      leagueEntries: [
        { id: 1, entry_id: 18269, entry_name: 'Toronto Gimli' },
        { id: 2, entry_id: 101, entry_name: 'Brampton Balrogs' },
        { id: 3, entry_id: 4895, entry_name: 'Hackney Rohirrim' },
      ],
      elements: [{ id: 166, web_name: 'Schade', team: 12, element_type: 3 }],
      plTeams: [{ id: 12, short_name: 'BRE', code: 94 }],
    },
  )
  assert.equal(claim.teamName, 'Toronto Gimli')
  assert.equal(claim.leagueEntryId, 1)
  assert.equal(claim.playerName, 'Schade')
  assert.equal(claim.playerTeamShort, 'BRE')
  assert.equal(claim.winnerTeamName, 'Brampton Balrogs')
  assert.equal(claim.winnerLeagueEntryId, 2)
})

test('unknown entries still get a team fallback', () => {
  const [claim] = decorateFailedWaiverClaims(
    [{ transactionId: 1, entry: 55, gameweek: 2, element_in: 9, winnerEntry: 77, waiverWireIndex: null, added: null }],
    {},
  )
  assert.equal(claim.teamName, 'Team 55')
  assert.equal(claim.playerName, 'Player #9')
  assert.equal(claim.winnerTeamName, 'Team 77')
})

test('mergeFailedWaiverClaims keeps static rows and appends new live ids', () => {
  const staticClaims = [
    { transactionId: 2, gameweek: 5, entry: 1, waiverWireIndex: 4, added: '2026-10-02T00:00:00Z', teamName: 'Static' },
  ]
  const liveClaims = [
    { transactionId: 2, gameweek: 5, entry: 1, waiverWireIndex: 4, added: '2026-10-02T00:00:00Z', teamName: 'Live' },
    { transactionId: 1, gameweek: 5, entry: 2, waiverWireIndex: 1, added: '2026-10-01T00:00:00Z', teamName: 'Live only' },
  ]
  const merged = mergeFailedWaiverClaims(staticClaims, liveClaims)
  assert.deepEqual(
    merged.map((c) => [c.transactionId, c.teamName]),
    [
      [1, 'Live only'],
      [2, 'Static'],
    ],
  )
})

test('selectFailedWaiverClaims filters by gameweek and entry', () => {
  const claims = [
    { gameweek: 4, entry: 10 },
    { gameweek: 4, entry: 11 },
    { gameweek: 5, entry: 10 },
  ]
  assert.equal(selectFailedWaiverClaims(claims, { gameweek: '4' }).length, 2)
  assert.deepEqual(selectFailedWaiverClaims(claims, { gameweek: 4, entry: 10 }), [
    { gameweek: 4, entry: 10 },
  ])
})

const gw14Losers = [
  { gameweek: 14, element_in: 50, entry: 1, winnerEntry: 9, leagueEntryId: 11, teamName: 'Atlético Bilbo', waiverWireIndex: 2 },
  { gameweek: 14, element_in: 50, entry: 2, winnerEntry: 9, leagueEntryId: 22, teamName: 'Rokesly Regorasu', waiverWireIndex: 4 },
  { gameweek: 14, element_in: 50, entry: 2, winnerEntry: 9, leagueEntryId: 22, teamName: 'Rokesly Regorasu', waiverWireIndex: 8 },
  { gameweek: 14, element_in: 50, entry: 3, winnerEntry: 9, leagueEntryId: 33, teamName: 'Brampton Balrogs', waiverWireIndex: 6 },
  { gameweek: 14, element_in: 50, entry: 9, winnerEntry: null, teamName: 'Mordor S.F.G', waiverWireIndex: 1 },
  { gameweek: 14, element_in: 77, entry: 4, winnerEntry: null, teamName: 'Seoul Shire', waiverWireIndex: 3 },
  { gameweek: 13, element_in: 50, entry: 1, winnerEntry: 9, teamName: 'Atlético Bilbo', waiverWireIndex: 1 },
]

const winningMove = {
  transactionKind: 'w',
  gameweek: 14,
  element_in: 50,
  entry: 9,
}

test('failedLosersForWaiver lists who missed the player this waiver won', () => {
  assert.deepEqual(
    failedLosersForWaiver(gw14Losers, winningMove).map((l) => l.shortName),
    ['Atleti Bilbo', 'Regorasu', 'Balrogs'],
  )
  assert.equal(failedLosersForWaiver(gw14Losers, winningMove)[0].leagueEntryId, 11)
})

test('failedLosersForWaiver is empty when nobody else won him, or the row is not a waiver', () => {
  assert.deepEqual(
    failedLosersForWaiver(gw14Losers, {
      transactionKind: 'w',
      gameweek: 14,
      element_in: 77,
      entry: 8,
    }),
    [],
  )
  assert.deepEqual(failedLosersForWaiver(gw14Losers, { ...winningMove, transactionKind: 'f' }), [])
  assert.deepEqual(failedLosersForWaiver(gw14Losers, { ...winningMove, failed: true }), [])
  assert.deepEqual(failedLosersForWaiver(null, winningMove), [])
})

test('failedClaimCountByEntry counts one gameweek', () => {
  const claims = [
    { gameweek: 14, entry: 1 },
    { gameweek: 14, entry: 1 },
    { gameweek: 14, entry: 2 },
    { gameweek: 13, entry: 1 },
  ]
  const counts = failedClaimCountByEntry(claims, '14')
  assert.equal(counts.get(1), 2)
  assert.equal(counts.get(2), 1)
  assert.equal(counts.has(3), false)
  assert.equal(failedClaimCountByEntry(claims, null).size, 0)
})
