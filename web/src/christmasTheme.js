/**
 * Christmas coat of paint — opt-in, off by default.
 *
 * This is a presentation switch only. It sets `data-tclot-festive="christmas"`
 * on `<body>` (ChristmasTheme.css remaps the existing tokens) and mounts a
 * non-interactive snow overlay. It does not write `tclot-theme`, so Light /
 * Dark / System / Ceefax keep working underneath it.
 *
 * Turn it on for a mockup:
 *   ?theme=christmas
 *   ?festive=christmas    (or ?festive=1)
 *   ?theme=dark&festive=christmas   — colour mode and the coat together
 *   ?festive=0                      — force off (beats the date window)
 *
 * Later, without a query param:
 *   - Flip CHRISTMAS_THEME_AUTO to true to enable it from 1 Dec through 6 Jan.
 *   - Or a settings toggle can write localStorage `tclot-festive`:
 *       'christmas'  on
 *       'off'        off, including during the date window
 *       (remove)     follow CHRISTMAS_THEME_AUTO
 */

/** Deep pine. Matches the Christmas header band and the browser theme-color. */
export const CHRISTMAS_HEADER = '#0e3328'

/** Scorebook racing green, used when the Christmas coat is off. */
export const SCOREBOOK_HEADER = '#17402f'

/**
 * When true, the coat turns itself on between 1 December and 6 January
 * (Twelfth Night) unless the visitor has opted out. Left false for the mockup.
 */
export const CHRISTMAS_THEME_AUTO = false

export const CHRISTMAS_FESTIVE_STORAGE_KEY = 'tclot-festive'

/** @param {Date} date */
export function isChristmasWindow(date) {
  const month = date.getMonth()
  const day = date.getDate()
  if (month === 11 && day >= 1) return true
  if (month === 0 && day <= 6) return true
  return false
}

/**
 * @param {{
 *   search?: string,
 *   stored?: string | null,
 *   now?: Date,
 *   auto?: boolean,
 * }} [opts]
 * @returns {boolean}
 */
export function resolveChristmasTheme({
  search = '',
  stored = null,
  now = new Date(),
  auto = CHRISTMAS_THEME_AUTO,
} = {}) {
  const params = new URLSearchParams(search)
  const festive = params.get('festive')
  const theme = params.get('theme')
  if (festive === '0' || festive === 'off') return false
  if (theme === 'christmas' || festive === 'christmas' || festive === '1') return true
  if (stored === 'off') return false
  if (stored === 'christmas') return true
  if (auto && isChristmasWindow(now)) return true
  return false
}

/** A few flakes. Positions are fixed so a reload doesn't reshuffle the sky. */
const SNOW_FLAKES = [
  { x: '7%', d: '13s', delay: '-2s', s: '3px', o: '0.85', drift: '14px', rest: '18%' },
  { x: '16%', d: '17s', delay: '-9s', s: '2px', o: '0.55', drift: '-10px', rest: '46%' },
  { x: '24%', d: '11s', delay: '-4s', s: '4px', o: '0.7', drift: '18px', rest: '72%' },
  { x: '33%', d: '15s', delay: '-12s', s: '2px', o: '0.45', drift: '8px', rest: '28%' },
  { x: '41%', d: '12.5s', delay: '-6s', s: '3px', o: '0.75', drift: '-16px', rest: '84%' },
  { x: '49%', d: '16s', delay: '-1s', s: '5px', o: '0.4', drift: '12px', rest: '12%' },
  { x: '57%', d: '14s', delay: '-8s', s: '2px', o: '0.65', drift: '-8px', rest: '58%' },
  { x: '64%', d: '18s', delay: '-14s', s: '3px', o: '0.5', drift: '20px', rest: '36%' },
  { x: '72%', d: '12s', delay: '-3s', s: '4px', o: '0.72', drift: '-12px', rest: '8%' },
  { x: '79%', d: '15.5s', delay: '-11s', s: '2px', o: '0.48', drift: '10px', rest: '66%' },
  { x: '86%', d: '13.5s', delay: '-5s', s: '3px', o: '0.8', drift: '-18px', rest: '24%' },
  { x: '93%', d: '17.5s', delay: '-7s', s: '2px', o: '0.42', drift: '6px', rest: '78%' },
  { x: '12%', d: '19s', delay: '-15s', s: '2px', o: '0.35', drift: '22px', rest: '52%' },
  { x: '68%', d: '10.5s', delay: '-0.5s', s: '3px', o: '0.6', drift: '-6px', rest: '90%' },
]

/**
 * Fixed, click-through snowfall. CSS does the motion. The animation pauses
 * while the tab is hidden, and `prefers-reduced-motion` leaves the flakes
 * parked (no fall).
 *
 * @param {Document} [doc]
 */
export function mountChristmasSnow(doc = document) {
  if (doc.getElementById('tclot-snow')) return
  const root = doc.createElement('div')
  root.id = 'tclot-snow'
  root.className = 'tclot-snow'
  root.setAttribute('aria-hidden', 'true')
  for (const flake of SNOW_FLAKES) {
    const el = doc.createElement('span')
    el.className = 'tclot-snow__flake'
    el.style.setProperty('--x', flake.x)
    el.style.setProperty('--d', flake.d)
    el.style.setProperty('--delay', flake.delay)
    el.style.setProperty('--s', flake.s)
    el.style.setProperty('--o', flake.o)
    el.style.setProperty('--drift', flake.drift)
    el.style.setProperty('--rest', flake.rest)
    root.appendChild(el)
  }
  doc.body.appendChild(root)

  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)')
  const sync = () => {
    root.classList.toggle('tclot-snow--static', reduce.matches)
    root.classList.toggle('tclot-snow--paused', doc.hidden)
  }
  sync()
  reduce.addEventListener?.('change', sync)
  doc.addEventListener('visibilitychange', sync)
}

/**
 * Apply the coat for this page load. Query param and storage only — nothing
 * here is sticky unless a future toggle writes `tclot-festive`.
 *
 * @param {Window} [win]
 * @returns {boolean}
 */
export function applyChristmasTheme(win = window) {
  const doc = win.document
  let stored = null
  try {
    stored = win.localStorage.getItem(CHRISTMAS_FESTIVE_STORAGE_KEY)
  } catch {
    stored = null
  }
  const on = resolveChristmasTheme({
    search: win.location.search,
    stored,
    now: new Date(),
  })
  if (!on) {
    delete doc.body.dataset.tclotFestive
    return false
  }
  doc.body.dataset.tclotFestive = 'christmas'
  /* The boot script in index.html paints an inline canvas colour. An inline
   * style beats the stylesheet, so drop it and let ChristmasTheme.css follow
   * light/dark as the toggle changes. */
  doc.documentElement.style.backgroundColor = ''
  doc.body.style.backgroundColor = ''
  doc.querySelector("meta[name='theme-color']")?.setAttribute('content', CHRISTMAS_HEADER)
  mountChristmasSnow(doc)
  return true
}

/**
 * Browser chrome colour for the current shell. Christmas wins over Scorebook
 * green; Ceefax stays black.
 *
 * @param {string} colorTheme
 * @returns {string | null}
 */
export function shellThemeColor(colorTheme) {
  if (colorTheme === 'ceefax') return '#000000'
  if (typeof document !== 'undefined' && document.body?.dataset?.tclotFestive === 'christmas') {
    return CHRISTMAS_HEADER
  }
  if (typeof document !== 'undefined' && document.body?.dataset?.tclotPaint === '1') {
    return SCOREBOOK_HEADER
  }
  return null
}
