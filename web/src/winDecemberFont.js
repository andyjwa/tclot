/**
 * Temporary heading comparison for Win December.
 * No `wdfont` param (or anything outside 1–5) keeps the current
 * Mountains of Christmas heading.
 */

export const WIN_DECEMBER_FONT_OPTIONS = [
  { id: 1, name: 'Great Vibes', motion: 'pen stroke' },
  { id: 2, name: 'Pacifico', motion: 'letter pop' },
  { id: 3, name: 'Kaushan Script', motion: 'glitter' },
  { id: 4, name: 'Lobster', motion: 'candy cane' },
  { id: 5, name: 'Playfair Display', motion: 'snow dust' },
]

const OPTION_FONT_HREF =
  'https://fonts.googleapis.com/css2?family=Great+Vibes&family=Kaushan+Script&family=Lobster&family=Pacifico&family=Playfair+Display:wght@600;700&display=swap'

/**
 * @param {string | null | undefined} search `location.search`, with or without `?`
 * @returns {number | null}
 */
export function parseWinDecemberFont(search) {
  const params = new URLSearchParams(String(search ?? '').replace(/^\?/, ''))
  const raw = params.get('wdfont')
  if (raw == null || !/^[1-5]$/.test(raw)) return null
  return Number(raw)
}

/** Load the comparison faces once. The default heading font is unchanged. */
export function ensureWinDecemberOptionFonts() {
  if (typeof document === 'undefined') return
  if (document.head.querySelector('link[data-win-december-font="options"]')) return
  const link = document.createElement('link')
  link.rel = 'stylesheet'
  link.href = OPTION_FONT_HREF
  link.dataset.winDecemberFont = 'options'
  document.head.appendChild(link)
}
