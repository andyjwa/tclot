import assert from 'node:assert/strict'
import test from 'node:test'
import {
  BONUS_OVER_POINTS,
  BONUS_UNDER_POINTS,
  buildBonusStandings,
  completedGameweekNumbers,
  gameweekBonusAwards,
} from './bonusStandings.js'

const NAMES = [
  [1, 'Alpha'],
  [2, 'Bravo'],
  [3, 'Charlie'],
  [4, 'Delta'],
  [5, 'Echo'],
  [6, 'Foxtrot'],
  [7, 'Golf'],
  [8, 'Hotel'],
]

function entries() {
  return NAMES.map(([id, entry_name]) => ({ id, entry_name }))
}

/**
 * @param {number} event
 * @param {Array<[number, number, number, number]>} pairs home, homePts, away, awayPts
 * @param {boolean} [finished]
 */
function gw(event, pairs, finished = true) {
  return pairs.map(([home, homePts, away, awayPts]) => ({
    event,
    finished,
    started: true,
    league_entry_1: home,
    league_entry_2: away,
    league_entry_1_points: homePts,
    league_entry_2_points: awayPts,
  }))
}

/** Unique scores, 1 highest through 8 lowest. 1 beats 2, 7 beats 8. */
function standardWeek(event, finished = true) {
  return gw(
    event,
    [
      [1, 80, 2, 70],
      [3, 60, 4, 50],
      [5, 40, 6, 30],
      [7, 25, 8, 20],
    ],
    finished,
  )
}

function row(report, id) {
  return report.rows.find((r) => r.leagueEntryId === id)
}

test('completed gameweeks skip a live week and a partially finished week', () => {
  const matches = [
    ...standardWeek(1),
    ...standardWeek(2, false),
    ...gw(3, [
      [1, 90, 2, 10],
      [3, 40, 4, 30],
      [5, 28, 6, 27],
    ]),
    {
      event: 3,
      finished: false,
      started: true,
      league_entry_1: 7,
      league_entry_2: 8,
      league_entry_1_points: 12,
      league_entry_2_points: 11,
    },
  ]
  assert.deepEqual(completedGameweekNumbers(matches), [1])
})

test('highest score is +1, and a tie gives +1 to every tied manager', () => {
  const unique = gameweekBonusAwards(1, standardWeek(1))
  assert.equal(unique.highScore, 80)
  assert.equal(unique.highScoreTied, false)
  assert.deepEqual(unique.highScoreIds, [1])

  const tied = gameweekBonusAwards(
    4,
    gw(4, [
      [1, 55, 2, 55],
      [3, 40, 4, 30],
      [5, 28, 6, 27],
      [7, 25, 8, 24],
    ]),
  )
  assert.equal(tied.highScoreTied, true)
  assert.deepEqual(tied.highScoreIds, [1, 2])
})

test('over 65 and under 22 are strict', () => {
  assert.equal(BONUS_OVER_POINTS, 65)
  assert.equal(BONUS_UNDER_POINTS, 22)
  const awards = gameweekBonusAwards(
    1,
    gw(1, [
      [1, 66, 2, 65],
      [3, 22, 4, 21],
      [5, 40, 6, 30],
      [7, 28, 8, 27],
    ]),
  )
  assert.deepEqual(awards.over65Ids, [1])
  assert.deepEqual(awards.under22Ids, [4])
  assert.ok(!awards.over65Ids.includes(2))
  assert.ok(!awards.under22Ids.includes(3))
})

test('Villains Victory reuses the schedule rule: 7th-place win, and a bottom-table draw hits both', () => {
  const seventh = gameweekBonusAwards(1, standardWeek(1))
  assert.equal(seventh.villains.length, 1)
  assert.equal(seventh.villains[0].id, 7)
  assert.equal(seventh.villains[0].kind, 'seventh')
  assert.equal(seventh.villains[0].ordinal, 7)
  assert.equal(seventh.villains[0].sharedScore, false)
  assert.equal(seventh.villains[0].opponentId, 8)

  const couple = gameweekBonusAwards(
    2,
    gw(2, [
      [1, 80, 2, 70],
      [3, 60, 4, 50],
      [5, 40, 6, 30],
      [7, 22, 8, 22],
    ]),
  )
  assert.equal(couple.villains.length, 2)
  assert.deepEqual(
    couple.villains.map((v) => v.id),
    [7, 8],
  )
  assert.ok(couple.villains.every((v) => v.kind === 'couple'))

  const blank = gameweekBonusAwards(
    3,
    gw(3, [
      [1, 0, 2, 0],
      [3, 0, 4, 0],
      [5, 0, 6, 0],
      [7, 0, 8, 0],
    ]),
  )
  assert.equal(blank.villains.length, 0)
  assert.equal(blank.highScoreTied, true)
  assert.equal(blank.highScoreIds.length, 8)
})

test('Heroes Defeat is the schedule rule: a loss at 2nd, not the winner and not a draw', () => {
  const awards = gameweekBonusAwards(1, standardWeek(1))
  assert.equal(awards.heroes.length, 1)
  assert.equal(awards.heroes[0].id, 2)
  assert.equal(awards.heroes[0].ordinal, 2)
  assert.equal(awards.heroes[0].opponentId, 1)
  assert.equal(awards.heroes[0].sharedScore, false)

  const drawn = gameweekBonusAwards(
    2,
    gw(2, [
      [1, 80, 2, 80],
      [3, 60, 4, 50],
      [5, 40, 6, 30],
      [7, 25, 8, 20],
    ]),
  )
  assert.equal(drawn.heroes.length, 0)
})

test('a tied score makes 7th and 2nd follow entry id, and only the winner or loser is paid', () => {
  const awards = gameweekBonusAwards(
    1,
    gw(1, [
      [1, 80, 2, 70],
      [3, 60, 4, 50],
      [5, 40, 6, 25],
      [7, 25, 8, 20],
    ]),
  )
  assert.equal(awards.villains.length, 1)
  assert.equal(awards.villains[0].id, 7)
  assert.equal(awards.villains[0].kind, 'seventh')
  assert.equal(awards.villains[0].ordinal, 7)
  assert.equal(awards.villains[0].sharedScore, true)
  assert.ok(!awards.villains.some((v) => v.id === 6))

  const heroTie = gameweekBonusAwards(
    2,
    gw(2, [
      [1, 100, 2, 80],
      [3, 80, 4, 50],
      [5, 40, 6, 30],
      [7, 25, 8, 20],
    ]),
  )
  assert.equal(heroTie.heroes.length, 1)
  assert.equal(heroTie.heroes[0].id, 2)
  assert.equal(heroTie.heroes[0].sharedScore, true)
  assert.ok(!heroTie.heroes.some((h) => h.id === 3))
})

test('a short table does not award villain or hero', () => {
  const awards = gameweekBonusAwards(
    1,
    gw(1, [
      [7, 25, 8, 20],
      [1, 80, 2, 10],
    ]),
  )
  assert.equal(awards.villains.length, 0)
  assert.equal(awards.heroes.length, 0)
})

test('awards stack in one week, and a live week adds nothing', () => {
  const report = buildBonusStandings({
    entries: entries(),
    matches: [
      ...standardWeek(1),
      ...gw(
        2,
        [
          [1, 99, 2, 10],
          [3, 40, 4, 30],
          [5, 28, 6, 27],
          [7, 21, 8, 20],
        ],
        false,
      ),
    ],
  })
  assert.deepEqual(report.completedGameweeks, [1])
  const alpha = row(report, 1)
  assert.equal(alpha.high, 1)
  assert.equal(alpha.over65, 1)
  assert.equal(alpha.hero, 0)
  assert.equal(alpha.villain, 0)
  assert.equal(alpha.under22, 0)
  assert.equal(alpha.bonus, 2)
  assert.equal(alpha.normalPoints, 3)
  assert.equal(alpha.total, 5)

  const bravo = row(report, 2)
  assert.equal(bravo.hero, 1)
  assert.equal(bravo.over65, 1)
  assert.equal(bravo.normalPoints, 0)
  assert.equal(bravo.bonus, 2)
  assert.equal(bravo.total, 2)

  const golf = row(report, 7)
  assert.equal(golf.villain, -1)
  assert.equal(golf.normalPoints, 3)
  assert.equal(golf.bonus, -1)
  assert.equal(golf.total, 2)

  const hotel = row(report, 8)
  assert.equal(hotel.under22, -1)
  assert.equal(hotel.normalPoints, 0)
  assert.equal(hotel.bonus, -1)
  assert.equal(hotel.total, -1)

  for (const r of report.rows) {
    assert.equal(r.high + r.over65 + r.villain + r.hero + r.under22, r.bonus)
    assert.equal(r.normalPoints + r.bonus, r.total)
  }
})

test('a couple of villains each take −1, and 22 is not under 22', () => {
  const report = buildBonusStandings({
    entries: entries(),
    matches: gw(1, [
      [1, 80, 2, 70],
      [3, 60, 4, 50],
      [5, 40, 6, 30],
      [7, 22, 8, 22],
    ]),
  })
  assert.equal(row(report, 7).villain, -1)
  assert.equal(row(report, 8).villain, -1)
  assert.equal(row(report, 7).under22, 0)
  assert.equal(row(report, 8).under22, 0)
  assert.equal(row(report, 7).normalPoints, 1)
  assert.equal(row(report, 8).normalPoints, 1)
  assert.equal(row(report, 7).total, 0)
})

test('an unfinished gameweek is not in the table even when the scores look final', () => {
  const report = buildBonusStandings({
    entries: entries(),
    matches: standardWeek(15, false),
  })
  assert.deepEqual(report.completedGameweeks, [])
  assert.equal(report.byGw.length, 0)
  assert.ok(report.rows.every((r) => r.bonus === 0 && r.normalPoints === 0))
})

test('passed standings are the normal points, and rank change follows the new total', () => {
  const report = buildBonusStandings({
    entries: [
      { id: 1, entry_name: 'Alpha' },
      { id: 8, entry_name: 'Hotel' },
    ],
    matches: gw(1, [[8, 90, 1, 10]]),
    standings: [
      { league_entry: 1, teamName: 'Alpha', total: 3, points_for: 10, rank: 1 },
      { league_entry: 8, teamName: 'Hotel', total: 0, points_for: 100, rank: 2 },
    ],
  })
  const alpha = row(report, 1)
  const hotel = row(report, 8)
  assert.equal(alpha.normalPoints, 3)
  assert.equal(alpha.under22, -1)
  assert.equal(alpha.total, 2)
  assert.equal(hotel.normalPoints, 0)
  assert.equal(hotel.high, 1)
  assert.equal(hotel.over65, 1)
  assert.equal(hotel.total, 2)
  assert.equal(hotel.rank, 1)
  assert.equal(hotel.oldRank, 2)
  assert.equal(hotel.rankChange, 1)
  assert.equal(alpha.rank, 2)
  assert.equal(alpha.rankChange, -1)
})

test('equal new totals keep the league tie-break: points for, then name', () => {
  const report = buildBonusStandings({
    entries: [
      { id: 1, entry_name: 'Zulu' },
      { id: 2, entry_name: 'Alpha' },
    ],
    matches: gw(1, [[1, 40, 2, 40]]),
    standings: [
      { league_entry: 1, total: 1, points_for: 40, rank: 2 },
      { league_entry: 2, total: 1, points_for: 40, rank: 1 },
    ],
  })
  assert.equal(report.rows[0].leagueEntryId, 2)
  assert.equal(report.rows[0].teamName, 'Alpha')
  assert.equal(report.rows[1].teamName, 'Zulu')
  assert.equal(report.rows[0].rankChange, 0)
  assert.equal(report.rows[1].rankChange, 0)
})
