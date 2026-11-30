import assert from 'node:assert/strict';
import test from 'node:test';
import { displayMinute, formatMatchMinute, formatMinuteParts } from './matchMinute.js';

test('formatMatchMinute — Pulselive MM\'SS becomes a football minute', () => {
  assert.equal(formatMatchMinute("05'00"), "5'");
  assert.equal(formatMatchMinute("72'00"), "72'");
  assert.equal(formatMatchMinute("00'00"), "0'");
  assert.equal(formatMatchMinute("90+3'00"), "90+3'");
  assert.equal(formatMatchMinute("45+2'00"), "45+2'");
});

test('formatMatchMinute — already-conventional labels stay put', () => {
  assert.equal(formatMatchMinute("5'"), "5'");
  assert.equal(formatMatchMinute("19'"), "19'");
  assert.equal(formatMatchMinute("90+3'"), "90+3'");
  assert.equal(formatMatchMinute('HT'), 'HT');
  assert.equal(formatMatchMinute('Half Time'), 'Half Time');
  assert.equal(formatMatchMinute('FT'), 'FT');
  assert.equal(formatMatchMinute(''), '');
  assert.equal(formatMatchMinute(null), '');
});

test('formatMinuteParts — stoppage only when it is non-zero', () => {
  assert.equal(formatMinuteParts(5, 0), "5'");
  assert.equal(formatMinuteParts(90, 3), "90+3'");
  assert.equal(formatMinuteParts(null, 2), '');
});

test('displayMinute — prefers a formatted label, else minute parts', () => {
  assert.equal(displayMinute({ minuteLabel: "05'00", minute: 5, stoppage: 0 }), "5'");
  assert.equal(displayMinute({ minuteLabel: "90+3'00", minute: 90, stoppage: 3 }), "90+3'");
  assert.equal(displayMinute({ minuteLabel: '—', minute: 12, stoppage: 0 }), "12'");
  assert.equal(displayMinute({ minute: 51, stoppage: 0 }), "51'");
});
