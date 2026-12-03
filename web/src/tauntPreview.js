/**
 * Preview switch for long match-card taunts.
 *
 * No param: today's header (a short taunt stays centred on one line).
 *   ?taunt=1  shrink the type so the line fits between the rank and the odds
 *   ?taunt=2  wrap onto two centred lines in that same gap
 *   ?taunt=3  move the taunt onto its own row under the rank / odds
 *   ?taunt=4  marquee the line inside the gap when it does not fit
 *   ?taunt=5  full-width news crawl along the top edge of the card
 *   ?taunt=6  same crawl, but only when the line does not fit centred
 *
 * While a mode is on, the first three scorecards show fixed samples so the
 * options can be compared even when the live gameweek has no sneak.
 */

export const TAUNT_SAMPLE_LONG = 'Rohirrim are sneaky Douchebags!'

/** Fifty characters — the longer sample. */
export const TAUNT_SAMPLE_LONGER = 'Rohirrim are sneaky Douchebags, every single week!'

/** Short enough to stay on one line. It should look like today's header. */
export const TAUNT_SAMPLE_SHORT = 'MSFG are heroes'

export const TAUNT_OPTION_LABEL = {
  1: 'Shrink',
  2: 'Two lines',
  3: 'Own row',
  4: 'Marquee',
  5: 'Ticker',
  6: 'Ticker if long',
}

/**
 * @param {string | null | undefined} search `location.search`, with or without `?`
 * @returns {1 | 2 | 3 | 4 | 5 | 6 | null}
 */
export function readTauntPreviewMode(search) {
  const raw = new URLSearchParams(search || '').get('taunt')
  const n = Number(raw)
  if (n === 1 || n === 2 || n === 3 || n === 4 || n === 5 || n === 6) return n
  return null
}

/** Mode for the current page, or null when the param is absent. */
export function tauntPreviewMode() {
  if (typeof window === 'undefined') return null
  return readTauntPreviewMode(window.location.search)
}

/**
 * Fixed sample for a scorecard index while a preview mode is on.
 * @param {number} index
 * @param {1 | 2 | 3 | 4 | 5 | 6 | null} mode
 * @returns {{ text: string, kind: 'sneak' | 'hero' } | null}
 */
export function tauntPreviewSample(index, mode) {
  if (!mode) return null
  if (index === 0) return { text: TAUNT_SAMPLE_LONG, kind: 'sneak' }
  if (index === 1) return { text: TAUNT_SAMPLE_LONGER, kind: 'sneak' }
  if (index === 2) return { text: TAUNT_SAMPLE_SHORT, kind: 'hero' }
  return null
}

/**
 * Font size that puts `textWidth` (measured at `base`) inside `available`.
 * Returns `base` when the line already fits.
 *
 * @param {number} textWidth
 * @param {number} available
 * @param {number} [base]
 */
export function shrinkFontSize(textWidth, available, base = 12) {
  if (!(textWidth > 0) || !(base > 0)) return base
  const safety = available > 24 ? 2 : 0
  const room = available - safety
  if (room <= 0) return base
  if (textWidth <= room + 0.5) return base
  return (base * room) / textWidth
}

/** @param {number} shiftPx */
export function marqueeDuration(shiftPx) {
  return Math.min(16, Math.max(7, 6 + shiftPx / 36))
}

/** Pixels per second for the full-width news crawl. */
export const CRAWL_PX_PER_SEC = 52

/**
 * Seconds for one seamless loop of a track whose scrolling half is `halfPx`.
 * @param {number} halfPx
 */
export function crawlDuration(halfPx) {
  if (!(halfPx > 0)) return 12
  return Math.max(8, halfPx / CRAWL_PX_PER_SEC)
}
