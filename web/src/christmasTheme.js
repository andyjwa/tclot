/**
 * Christmas coat of paint — opt-in, off by default.
 *
 * This is a presentation switch only. It sets `data-tclot-festive="christmas"`
 * on `<body>` (ChristmasTheme.css remaps the existing tokens) and mounts a
 * non-interactive snow overlay. It does not write `tclot-theme`, so Light /
 * Dark / System / Ceefax keep working underneath it.
 *
 * `?theme=` is already the light/dark/system/ceefax switch, so the coat
 * has its own parameter. Both of these turn the coat on:
 *   ?festive=christmas              preferred — composes with ?theme=light|dark
 *   ?theme=christmas                also on, and does not write tclot-theme
 *   ?theme=dark&festive=christmas   dark mode and the coat together
 *   ?festive=0                      force off (beats the date window)
 *
 * Later, without a query param:
 *   - Flip CHRISTMAS_THEME_AUTO to true to enable it from 1 Dec through 6 Jan.
 *   - Or a settings toggle can write localStorage `tclot-festive`:
 *       'christmas'  on
 *       'off'        off, including during the date window
 *       (remove)     follow CHRISTMAS_THEME_AUTO
 */

/** Cranberry header band and the browser theme-color. */
export const CHRISTMAS_HEADER = '#8e1d36'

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

/** Fixed positions so a reload doesn't reshuffle the sky. */
const SNOW_FLAKES = Array.from({ length: 34 }, (_, i) => {
  const col = i % 17
  const row = i < 17 ? 0 : 1
  const size = i % 8 === 0 ? 9 : i % 3 === 0 ? 7 : 5
  return {
    x: `${3 + col * 5.6 + row * 2.4}%`,
    d: `${7 + (i % 7) * 0.9}s`,
    delay: `${-1 * ((i * 0.55) % 8)}s`,
    s: `${size}px`,
    o: `${0.62 + (i % 5) * 0.06}`,
    drift: `${(i % 2 === 0 ? 1 : -1) * (14 + (i % 5) * 5)}px`,
    rest: `${6 + ((i * 19) % 84)}%`,
  }
})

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
