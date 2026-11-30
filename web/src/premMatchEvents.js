/**
 * Scorecard shaping for a Premier League fixture.
 *
 * Goals are credited to the side that scored. Pulselive and the normalised
 * Prem event log tag an own goal to the scorer's club (the side that
 * conceded), so those flip. Repeat scorers collapse to one line.
 *
 * Cards and substitutions stay off that line. Substitutions arrive as
 * separate on/off rows and are paired by side and minute.
 */

import { displayMinute, formatMinuteParts } from './matchMinute.js';

/**
 * @param {{ teamSide?: string | null, isOwnGoal?: boolean } | null | undefined} ev
 * @returns {'home' | 'away' | null}
 */
export function goalCreditSide(ev) {
  const side = ev?.teamSide;
  if (side !== 'home' && side !== 'away') return null;
  if (ev?.isOwnGoal) return side === 'home' ? 'away' : 'home';
  return side;
}

function byMinute(a, b) {
  const am = Number.isFinite(Number(a?.minute)) ? Number(a.minute) : 9999;
  const bm = Number.isFinite(Number(b?.minute)) ? Number(b.minute) : 9999;
  if (am !== bm) return am - bm;
  const as = Number(a?.stoppage) || 0;
  const bs = Number(b?.stoppage) || 0;
  if (as !== bs) return as - bs;
  return 0;
}

/**
 * `51' pen`, `20' og`, or `72'`.
 *
 * @param {object | null | undefined} ev
 * @returns {string}
 */
export function minuteMark(ev) {
  const label = displayMinute(ev);
  const tag = ev?.isOwnGoal ? 'og' : ev?.isPenalty ? 'pen' : '';
  if (label && tag) return `${label} ${tag}`;
  return label || tag;
}

function scorerIdentity(ev) {
  if (ev?.elementId != null && ev.elementId !== '') return `id:${ev.elementId}`;
  return `n:${ev?.playerName || ''}`;
}

/**
 * Goals for one side, in match order.
 *
 * @param {object[] | null | undefined} events
 * @param {'home' | 'away'} side
 */
export function goalsForSide(events, side) {
  return (Array.isArray(events) ? events : [])
    .filter((ev) => ev?.kind === 'goal' && goalCreditSide(ev) === side)
    .slice()
    .sort(byMinute);
}

/**
 * One row per scorer. Later goals by the same player append minutes.
 *
 * @param {object[]} goals already limited to one side, any order
 * @returns {Array<{ key: string, event: object, events: object[], marks: string[] }>}
 */
export function groupScorers(goals) {
  /** @type {Array<{ key: string, event: object, events: object[], marks: string[] }>} */
  const groups = [];
  const index = new Map();
  for (const ev of goals || []) {
    const key = scorerIdentity(ev);
    let group = index.get(key);
    if (!group) {
      group = { key, event: ev, events: [], marks: [] };
      index.set(key, group);
      groups.push(group);
    }
    group.events.push(ev);
    const mark = minuteMark(ev);
    if (mark) group.marks.push(mark);
  }
  return groups;
}

/**
 * Cards and paired substitutions, both sides, ordered by minute.
 * Goals are omitted — they render once, beside the score.
 *
 * @param {object[] | null | undefined} events
 * @param {object[] | null | undefined} substitutions
 * @returns {Array<{
 *   key: string,
 *   kind: 'yellow' | 'red' | 'sub',
 *   teamSide: 'home' | 'away',
 *   minute: number | null,
 *   stoppage: number,
 *   minuteLabel: string,
 *   event: object | null,
 *   on: object | null,
 *   off: object | null,
 * }>}
 */
export function buildMatchTimeline(events, substitutions) {
  /** @type {ReturnType<typeof buildMatchTimeline>} */
  const rows = [];

  for (const ev of Array.isArray(events) ? events : []) {
    if (ev?.kind !== 'yellow' && ev?.kind !== 'red') continue;
    if (ev.teamSide !== 'home' && ev.teamSide !== 'away') continue;
    const minuteLabel = displayMinute(ev);
    rows.push({
      key:
        ev.eventId != null
          ? `card:${ev.eventId}:${ev.kind}`
          : `card:${ev.kind}:${ev.teamSide}:${minuteLabel}:${ev.playerName || ''}`,
      kind: ev.kind,
      teamSide: ev.teamSide,
      minute: Number.isFinite(Number(ev.minute)) ? Number(ev.minute) : null,
      stoppage: Number(ev.stoppage) || 0,
      minuteLabel,
      event: ev,
      on: null,
      off: null,
    });
  }

  const buckets = new Map();
  for (const sub of Array.isArray(substitutions) ? substitutions : []) {
    if (sub?.teamSide !== 'home' && sub?.teamSide !== 'away') continue;
    if (sub.action !== 'on' && sub.action !== 'off') continue;
    const bucketKey = `${sub.teamSide}|${sub.minute ?? ''}|${Number(sub.stoppage) || 0}`;
    if (!buckets.has(bucketKey)) buckets.set(bucketKey, []);
    buckets.get(bucketKey).push(sub);
  }

  for (const [bucketKey, list] of buckets) {
    const ons = list.filter((s) => s.action === 'on');
    const offs = list.filter((s) => s.action === 'off');
    const count = Math.max(ons.length, offs.length);
    for (let i = 0; i < count; i += 1) {
      const on = ons[i] || null;
      const off = offs[i] || null;
      const sample = on || off;
      const minuteLabel =
        displayMinute(sample) || formatMinuteParts(sample.minute, sample.stoppage);
      rows.push({
        key: `sub:${bucketKey}:${i}:${on?.playerName || ''}:${off?.playerName || ''}`,
        kind: 'sub',
        teamSide: sample.teamSide,
        minute: Number.isFinite(Number(sample.minute)) ? Number(sample.minute) : null,
        stoppage: Number(sample.stoppage) || 0,
        minuteLabel,
        event: null,
        on,
        off,
      });
    }
  }

  rows.sort(byMinute);
  return rows;
}
