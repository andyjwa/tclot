import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildMatchTimeline,
  goalCreditSide,
  goalsForSide,
  groupScorers,
  minuteMark,
} from './premMatchEvents.js';

/** Nott'm Forest 3-2 Chelsea, GW12 — the shape the scorecard actually receives. */
const FOREST_CHELSEA = [
  { kind: 'goal', teamSide: 'home', playerName: 'Igor Jesus', minute: 5, minuteLabel: "05'00", isOwnGoal: false, isPenalty: false, elementId: 1 },
  { kind: 'goal', teamSide: 'home', playerName: 'Morgan Gibbs-White', minute: 51, minuteLabel: "51'00", isOwnGoal: false, isPenalty: true, elementId: 2 },
  { kind: 'goal', teamSide: 'away', playerName: 'Emmanuel Emegha', minute: 54, minuteLabel: "54'00", isOwnGoal: false, isPenalty: false, elementId: 3 },
  { kind: 'yellow', teamSide: 'away', playerName: 'Wesley Fofana', minute: 49, minuteLabel: "49'00", eventId: 10 },
  { kind: 'yellow', teamSide: 'away', playerName: null, minute: 70, minuteLabel: "70'00", eventId: 11 },
  { kind: 'goal', teamSide: 'home', playerName: 'Morgan Gibbs-White', minute: 72, minuteLabel: "72'00", isOwnGoal: false, isPenalty: false, elementId: 2 },
  { kind: 'goal', teamSide: 'away', playerName: 'Emmanuel Emegha', minute: 89, minuteLabel: "89'00", isOwnGoal: false, isPenalty: false, elementId: 3 },
  { kind: 'yellow', teamSide: 'home', playerName: 'Ibrahim Sangaré', minute: 90, stoppage: 3, minuteLabel: "90+3'00", eventId: 12 },
  { kind: 'assist', teamSide: 'home', playerName: 'Xaver Schlager', minute: 72, minuteLabel: "72'00" },
];

test('minuteMark — pen and og suffixes, seconds stripped', () => {
  assert.equal(minuteMark({ minuteLabel: "51'00", isPenalty: true }), "51' pen");
  assert.equal(minuteMark({ minuteLabel: "20'00", isOwnGoal: true }), "20' og");
  assert.equal(minuteMark({ minuteLabel: "90+3'00" }), "90+3'");
});

test('goalCreditSide — own goal is awarded to the other team', () => {
  assert.equal(goalCreditSide({ teamSide: 'home', isOwnGoal: true }), 'away');
  assert.equal(goalCreditSide({ teamSide: 'away', isOwnGoal: false }), 'away');
});

test('groupScorers — Forest 3-2 Chelsea lists each goal once, braces grouped', () => {
  const home = groupScorers(goalsForSide(FOREST_CHELSEA, 'home'));
  const away = groupScorers(goalsForSide(FOREST_CHELSEA, 'away'));
  assert.deepEqual(
    home.map((g) => [g.event.playerName, g.marks.join(', ')]),
    [
      ['Igor Jesus', "5'"],
      ['Morgan Gibbs-White', "51' pen, 72'"],
    ],
  );
  assert.deepEqual(
    away.map((g) => [g.event.playerName, g.marks.join(', ')]),
    [['Emmanuel Emegha', "54', 89'"]],
  );
});

test('goalsForSide — own goal moves to the side that was awarded it', () => {
  const events = [
    {
      kind: 'goal',
      teamSide: 'home',
      playerName: 'Malick Thiaw',
      minute: 20,
      minuteLabel: "20'",
      isOwnGoal: true,
    },
  ];
  assert.equal(goalsForSide(events, 'home').length, 0);
  const away = groupScorers(goalsForSide(events, 'away'));
  assert.equal(away[0].event.playerName, 'Malick Thiaw');
  assert.deepEqual(away[0].marks, ["20' og"]);
});

test('buildMatchTimeline — cards and paired subs, no goals or assists', () => {
  const subs = [
    { action: 'on', teamSide: 'away', playerName: 'Emmanuel Emegha', minute: 45, stoppage: 0 },
    { action: 'off', teamSide: 'away', playerName: 'Danny Welbeck', minute: 45, stoppage: 0 },
    { action: 'on', teamSide: 'home', playerName: 'Chris Wood', minute: 84, stoppage: 0 },
    { action: 'off', teamSide: 'home', playerName: 'Liam Delap', minute: 84, stoppage: 0 },
    { action: 'on', teamSide: 'home', playerName: 'Ibrahim Sangaré', minute: 84, stoppage: 0 },
    { action: 'off', teamSide: 'home', playerName: 'Xaver Schlager', minute: 84, stoppage: 0 },
  ];
  const rows = buildMatchTimeline(FOREST_CHELSEA, subs);
  assert.deepEqual(
    rows.map((r) => `${r.teamSide}:${r.kind}:${r.minuteLabel}:${r.event?.playerName || r.on?.playerName || ''}`),
    [
      "away:sub:45':Emmanuel Emegha",
      "away:yellow:49':Wesley Fofana",
      "away:yellow:70':",
      "home:sub:84':Chris Wood",
      "home:sub:84':Ibrahim Sangaré",
      "home:yellow:90+3':Ibrahim Sangaré",
    ],
  );
  const emegha = rows[0];
  assert.equal(emegha.off.playerName, 'Danny Welbeck');
  assert.ok(rows.every((r) => r.kind !== 'goal'));
  const wood = rows.find((r) => r.on?.playerName === 'Chris Wood');
  const sangare = rows.find((r) => r.kind === 'sub' && r.on?.playerName === 'Ibrahim Sangaré');
  assert.equal(wood.off.playerName, 'Liam Delap');
  assert.equal(sangare.off.playerName, 'Xaver Schlager');
});
