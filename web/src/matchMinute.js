/**
 * Conventional football clock: `5'`, `72'`, `90+3'`.
 *
 * Pulselive labels are `MM'SS` (`05'00`, `90+3'00`). ESPN and FotMob already
 * emit `19'` / `45+2'`. This formatter is idempotent on those, and leaves
 * status words (`HT`, `Half Time`, `FT`) untouched.
 */

/**
 * @param {unknown} raw
 * @returns {string}
 */
export function formatMatchMinute(raw) {
  if (raw == null) return '';
  const s = String(raw).trim();
  if (!s) return '';

  const stoppage = /^0*(\d+)\s*\+\s*0*(\d+)\s*['′](?:\d{2})?$/.exec(s);
  if (stoppage) return `${Number(stoppage[1])}+${Number(stoppage[2])}'`;

  const prime = /^0*(\d+)\s*['′](?:\d{2})?$/.exec(s);
  if (prime) return `${Number(prime[1])}'`;

  const mmss = /^0*(\d{1,3}):(\d{2})$/.exec(s);
  if (mmss) return `${Number(mmss[1])}'`;

  return s;
}

/**
 * @param {unknown} minute
 * @param {unknown} [stoppage]
 * @returns {string}
 */
export function formatMinuteParts(minute, stoppage = 0) {
  if (minute == null || minute === '') return '';
  const m = Number(minute);
  if (!Number.isFinite(m)) return '';
  const extra = Number(stoppage);
  if (Number.isFinite(extra) && extra > 0) return `${m}+${extra}'`;
  return `${m}'`;
}

/**
 * Display minute for one match event. Prefers a formatted `minuteLabel`,
 * then `{ minute, stoppage }`.
 *
 * @param {{ minuteLabel?: unknown, minute?: unknown, stoppage?: unknown } | null | undefined} ev
 * @returns {string}
 */
export function displayMinute(ev) {
  if (!ev) return '';
  const fromLabel = formatMatchMinute(ev.minuteLabel);
  if (fromLabel && /['′]$/.test(fromLabel)) return fromLabel.replace(/′$/, "'");
  return formatMinuteParts(ev.minute, ev.stoppage);
}
