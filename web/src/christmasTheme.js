/**
 * Christmas coat of paint. On by itself for December in Toronto, and
 * whenever `?festive=christmas` (or `?theme=christmas`) is set.
 *
 * This is a presentation switch only. It sets `data-tclot-festive="christmas"`
 * on `<body>` (ChristmasTheme.css remaps the tokens, paints the header
 * artwork, and mounts a non-interactive snow overlay). It does not write
 * `tclot-theme`, so Light / Dark / System / Ceefax keep working underneath it.
 *
 * `?theme=` is already the light/dark/system/ceefax switch, so the coat
 * has its own parameter. Both of these turn the coat on:
 *   ?festive=christmas              preferred — composes with ?theme=light|dark
 *   ?theme=christmas                also on, and does not write tclot-theme
 *   ?theme=dark&festive=christmas   dark mode and the coat together
 *   ?festive=0                      force off (beats the date window)
 *
 * Live Scores cards are cranberry crackers while the coat is on:
 * pinched ends, and the winning score hung as a bauble.
 *
 * With no query param, CHRISTMAS_THEME_AUTO turns the coat on for all of
 * December in Toronto (America/Toronto), 1 Dec through 31 Dec inclusive.
 * `?festive=christmas` still forces it on any day. A settings toggle can
 * write localStorage `tclot-festive`:
 *   'christmas'  on
 *   'off'        off, including during December
 *   (remove)     follow CHRISTMAS_THEME_AUTO
 */

/** Cranberry header band and the browser theme-color. */
export const CHRISTMAS_HEADER = '#8e1d36'

/** Scorebook racing green, used when the Christmas coat is off. */
export const SCOREBOOK_HEADER = '#17402f'

/**
 * When true, the coat turns itself on for every day of December in
 * Toronto, unless the visitor has opted out.
 */
export const CHRISTMAS_THEME_AUTO = true

export const CHRISTMAS_FESTIVE_STORAGE_KEY = 'tclot-festive'

const TORONTO_TIME_ZONE = 'America/Toronto'

/**
 * Calendar month (1–12) and day in Toronto, so the window does not follow
 * the visitor's own timezone.
 *
 * @param {Date} date
 * @returns {{ month: number, day: number }}
 */
export function torontoCalendar(date) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: TORONTO_TIME_ZONE,
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date)
  const month = Number(parts.find((part) => part.type === 'month')?.value)
  const day = Number(parts.find((part) => part.type === 'day')?.value)
  return { month, day }
}

/** @param {Date} date */
export function isChristmasWindow(date) {
  const { month, day } = torontoCalendar(date)
  return month === 12 && day >= 1 && day <= 31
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
const SNOW_FLAKES = Array.from({ length: 28 }, (_, i) => {
  const col = i % 14
  const row = i < 14 ? 0 : 1
  const depth = i % 5 === 0 ? 'far' : i % 5 === 2 ? 'mid' : 'near'
  const size = depth === 'far' ? 10 : depth === 'mid' ? 6 : i % 3 === 0 ? 5 : 4
  return {
    x: `${4 + col * 6.6 + row * 3}%`,
    d: `${9 + (i % 6) * 1.4}s`,
    delay: `${-1 * ((i * 0.7) % 10)}s`,
    s: `${size}px`,
    o: depth === 'far' ? '0.45' : depth === 'mid' ? '0.7' : '0.88',
    drift: `${(i % 2 === 0 ? 1 : -1) * (10 + (i % 4) * 6)}px`,
    rest: `${8 + ((i * 17) % 78)}%`,
    depth,
    swap: i % 7 === 3,
  }
})

/** Rare visitors. Two are in the air at most: each spends most of its
 * cycle parked above the screen, and the delays keep their falls apart. */
const SNOW_EMOJIS = [
  { glyph: '🎁', x: '22%', d: '28s', delay: '0s', drift: '16px', spin: '16deg' },
  { glyph: '🎄', x: '68%', d: '28s', delay: '-8s', drift: '-14px', spin: '-14deg' },
  { glyph: '🎅', x: '41%', d: '28s', delay: '-16s', drift: '12px', spin: '12deg' },
  { glyph: '⛄️', x: '84%', d: '28s', delay: '-24s', drift: '-18px', spin: '-18deg' },
]

/** Quiet snow, then a short spell of illustrated flakes. */
const AMBIENT_BEATS = [
  { snow: '', ms: 24000 },
  { snow: 'stars', ms: 8000 },
  { snow: '', ms: 22000 },
  { snow: 'gifts', ms: 8000 },
  { snow: '', ms: 26000 },
  { snow: 'canes', ms: 8000 },
]

/**
 * Click-through snow. CSS does the motion. The animation pauses while the
 * tab is hidden, and `prefers-reduced-motion` leaves the flakes parked.
 *
 * @param {Document} doc
 * @param {Window} win
 */
function mountChristmasSnow(doc, win) {
  if (doc.getElementById('tclot-snow')) return
  const root = doc.createElement('div')
  root.id = 'tclot-snow'
  root.className = 'tclot-snow'
  root.setAttribute('aria-hidden', 'true')
  for (const flake of SNOW_FLAKES) {
    const el = doc.createElement('span')
    el.className = [
      'tclot-snow__flake',
      `tclot-snow__flake--${flake.depth}`,
      flake.swap ? 'tclot-snow__flake--swap' : '',
    ].filter(Boolean).join(' ')
    el.style.setProperty('--x', flake.x)
    el.style.setProperty('--d', flake.d)
    el.style.setProperty('--delay', flake.delay)
    el.style.setProperty('--s', flake.s)
    el.style.setProperty('--o', flake.o)
    el.style.setProperty('--drift', flake.drift)
    el.style.setProperty('--rest', flake.rest)
    root.appendChild(el)
  }
  for (const emoji of SNOW_EMOJIS) {
    const el = doc.createElement('span')
    el.className = 'tclot-snow__emoji'
    el.style.setProperty('--x', emoji.x)
    el.style.setProperty('--d', emoji.d)
    el.style.setProperty('--delay', emoji.delay)
    el.style.setProperty('--drift', emoji.drift)
    el.style.setProperty('--spin', emoji.spin)
    const glyph = doc.createElement('span')
    glyph.className = 'tclot-snow__emoji-glyph'
    glyph.textContent = emoji.glyph
    el.appendChild(glyph)
    root.appendChild(el)
  }
  doc.body.appendChild(root)

  const reduce = win.matchMedia('(prefers-reduced-motion: reduce)')
  const sync = () => {
    const paused = doc.hidden || reduce.matches
    root.classList.toggle('tclot-snow--static', reduce.matches)
    root.classList.toggle('tclot-snow--paused', paused)
  }
  sync()
  reduce.addEventListener?.('change', sync)
  doc.addEventListener('visibilitychange', sync)
  if (!reduce.matches) startAmbient(doc, win, root)
}

/**
 * @param {Document} doc
 * @param {Window} win
 * @param {HTMLElement} snow
 */
function startAmbient(doc, win, snow) {
  let index = 0
  let timer = 0
  let left = AMBIENT_BEATS[0].ms
  let startedAt = 0

  const apply = (beat) => {
    snow.classList.remove('is-stars', 'is-gifts', 'is-canes')
    if (beat.snow) snow.classList.add(`is-${beat.snow}`)
  }

  const arm = (ms) => {
    win.clearTimeout(timer)
    left = ms
    if (doc.hidden) return
    startedAt = Date.now()
    timer = win.setTimeout(() => {
      index = (index + 1) % AMBIENT_BEATS.length
      const next = AMBIENT_BEATS[index]
      apply(next)
      arm(next.ms)
    }, ms)
  }

  doc.addEventListener('visibilitychange', () => {
    if (doc.hidden) {
      left = Math.max(400, left - (Date.now() - startedAt))
      win.clearTimeout(timer)
      return
    }
    arm(left)
  })

  apply(AMBIENT_BEATS[0])
  arm(AMBIENT_BEATS[0].ms)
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
    delete doc.body.dataset.tclotBanner
    return false
  }
  doc.body.dataset.tclotFestive = 'christmas'
  delete doc.body.dataset.tclotBanner
  /* The boot script in index.html paints an inline canvas colour. An inline
   * style beats the stylesheet, so drop it and let ChristmasTheme.css follow
   * light/dark as the toggle changes. */
  doc.documentElement.style.backgroundColor = ''
  doc.body.style.backgroundColor = ''
  doc.querySelector("meta[name='theme-color']")?.setAttribute('content', CHRISTMAS_HEADER)
  mountChristmasSnow(doc, win)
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
