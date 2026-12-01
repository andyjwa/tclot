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
 * Banner, only while the coat is on (default c):
 *   ?banner=a   sleigh and reindeer, crossing the header now and then
 *   ?banner=b   presents, a tree and a low snow drift on the header
 *   ?banner=c   a hat on the TCLOT pill and a gold spark
 *
 * Later, without a query param:
 *   - Flip CHRISTMAS_THEME_AUTO to true to enable it from 1 Dec through 6 Jan.
 *   - Or a settings toggle can write localStorage `tclot-festive`:
 *       'christmas'  on
 *       'off'        off, including during the date window
 *       (remove)     follow CHRISTMAS_THEME_AUTO
 */

import {
  CANE_ICON,
  GIFT_ICON,
  HAT_SVG,
  PEEK_SVG,
  PRESENTS_SVG,
  SLEIGH_SVG,
  SPARK_SVG,
  STAR_ICON,
} from './christmasScenery.js'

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

/** @param {string} [search] @returns {'a' | 'b' | 'c'} */
export function resolveChristmasBanner(search = '') {
  const banner = new URLSearchParams(search).get('banner')
  if (banner === 'a' || banner === 'b' || banner === 'c') return banner
  return 'c'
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
  SNOW_FLAKES.forEach((flake, i) => {
    const el = doc.createElement('span')
    el.className = 'tclot-snow__flake' + (i % 4 === 3 ? ' tclot-snow__flake--swap' : '')
    el.style.setProperty('--x', flake.x)
    el.style.setProperty('--d', flake.d)
    el.style.setProperty('--delay', flake.delay)
    el.style.setProperty('--s', flake.s)
    el.style.setProperty('--o', flake.o)
    el.style.setProperty('--drift', flake.drift)
    el.style.setProperty('--rest', flake.rest)
    root.appendChild(el)
  })
  root.style.setProperty('--xmas-star', `url("${STAR_ICON}")`)
  root.style.setProperty('--xmas-gift', `url("${GIFT_ICON}")`)
  root.style.setProperty('--xmas-cane', `url("${CANE_ICON}")`)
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
  const banner = resolveChristmasBanner(win.location.search)
  doc.body.dataset.tclotBanner = banner
  mountChristmasSnow(doc)
  mountChristmasBanner(doc, win, banner)
  return true
}

/**
 * Header illustrations live on document.body, aligned to the brand header,
 * so a React re-render cannot drop them. ResizeObserver keeps the box in
 * step; scrolling moves both together because the box is document-absolute.
 *
 * @param {Document} doc
 * @param {Window} win
 * @param {'a' | 'b' | 'c'} banner
 */
function mountChristmasBanner(doc, win, banner) {
  if (doc.getElementById('tclot-banner')) return
  const reduce = win.matchMedia('(prefers-reduced-motion: reduce)')
  const root = doc.createElement('div')
  root.id = 'tclot-banner'
  root.className = 'tclot-banner' + (reduce.matches ? ' tclot-banner--still' : '')
  root.dataset.banner = banner
  root.setAttribute('aria-hidden', 'true')

  if (banner === 'a') {
    root.insertAdjacentHTML('beforeend', `<div class="tclot-banner__art tclot-banner__art--a">${SLEIGH_SVG}</div>`)
  } else if (banner === 'b') {
    root.insertAdjacentHTML('beforeend', `<div class="tclot-banner__art tclot-banner__art--b">${PRESENTS_SVG}</div>`)
  } else {
    root.insertAdjacentHTML(
      'beforeend',
      `<div class="tclot-banner__hat">${HAT_SVG}</div><div class="tclot-banner__spark">${SPARK_SVG}</div>`,
    )
  }
  if (!reduce.matches && banner !== 'a') {
    root.insertAdjacentHTML('beforeend', `<div class="tclot-banner__flyby">${SLEIGH_SVG}</div>`)
  }
  if (!reduce.matches) {
    root.insertAdjacentHTML('beforeend', `<div class="tclot-banner__peek">${PEEK_SVG}</div>`)
  }
  doc.body.appendChild(root)

  let watching = false
  const place = () => {
    const header = doc.querySelector('.tile.tile--brand-header')
    if (!header) return false
    const rect = header.getBoundingClientRect()
    root.style.top = `${rect.top + win.scrollY}px`
    root.style.left = `${rect.left + win.scrollX}px`
    root.style.width = `${rect.width}px`
    root.style.height = `${rect.height}px`
    const row = header.querySelector('.brand-header__row')
    const presents = root.querySelector('.tclot-banner__art--b')
    if (row && presents) {
      const rr = row.getBoundingClientRect()
      presents.style.bottom = `${Math.max(0, rect.bottom - rr.bottom)}px`
    }
    const pill = header.querySelector('.brand-header__pill')
    const hat = root.querySelector('.tclot-banner__hat')
    const spark = root.querySelector('.tclot-banner__spark')
    if (pill && hat) {
      const pr = pill.getBoundingClientRect()
      hat.style.left = `${pr.right - rect.left - 22}px`
      hat.style.top = `${pr.top - rect.top - 11}px`
      if (spark) {
        spark.style.left = `${pr.left - rect.left - 2}px`
        spark.style.top = `${pr.top - rect.top - 8}px`
      }
    }
    if (!watching && typeof ResizeObserver !== 'undefined') {
      watching = true
      const ro = new ResizeObserver(place)
      ro.observe(header)
    }
    return true
  }
  const wait = new MutationObserver(() => {
    if (place()) wait.disconnect()
  })
  wait.observe(doc.documentElement, { childList: true, subtree: true })
  if (place()) wait.disconnect()
  win.addEventListener('resize', place)

  if (reduce.matches) return
  startAmbient(doc, win, root, banner)
}

/** Quiet stretches of 22–28s, then a short cameo. */
const AMBIENT_BEATS = [
  { snow: '', ms: 22000 },
  { snow: 'stars', ms: 7000 },
  { snow: '', ms: 9000, fly: true },
  { snow: 'gifts', ms: 7000 },
  { snow: '', ms: 8000, peek: true },
  { snow: 'canes', ms: 7000 },
]

/**
 * @param {Document} doc
 * @param {Window} win
 * @param {HTMLElement} banner
 * @param {'a' | 'b' | 'c'} which
 */
function startAmbient(doc, win, banner, which) {
  const snow = doc.getElementById('tclot-snow')
  const flyby = banner.querySelector('.tclot-banner__flyby')
  const peek = banner.querySelector('.tclot-banner__peek')
  let index = 0
  let timer = 0
  let peekTimer = 0
  let left = AMBIENT_BEATS[0].ms
  let startedAt = 0

  if (flyby) {
    flyby.addEventListener('animationend', () => flyby.classList.remove('is-flying'))
  }

  const apply = (beat) => {
    if (snow) {
      snow.classList.remove('is-stars', 'is-gifts', 'is-canes')
      if (beat.snow) snow.classList.add(`is-${beat.snow}`)
    }
    if (beat.fly && which !== 'a' && flyby) {
      flyby.classList.remove('is-flying')
      void flyby.offsetWidth
      flyby.classList.add('is-flying')
    }
    win.clearTimeout(peekTimer)
    if (peek) peek.classList.remove('is-peeking')
    if (beat.peek && peek) {
      peek.classList.add('is-peeking')
      peekTimer = win.setTimeout(() => peek.classList.remove('is-peeking'), 3400)
    }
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
    banner.classList.toggle('tclot-banner--paused', doc.hidden)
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
