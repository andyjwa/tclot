/**
 * Temporary phone-only switch for the fixture-header score strip.
 * Absent (or any other value) keeps the current chips.
 *
 *   ?headerStrip=a  crisp scrollable ticker, current match highlighted
 *   ?headerStrip=b  strip removed; other-match cards under the Match tab
 *   ?headerStrip=c  prev/next switcher with a gameweek dropdown
 *
 * @param {string} [search] `location.search`. Defaults to the live URL.
 * @returns {'a' | 'b' | 'c' | null}
 */
export function headerStripVariant(search) {
  const q =
    search != null
      ? String(search)
      : typeof window === 'undefined'
        ? ''
        : window.location.search;
  const v = new URLSearchParams(q).get('headerStrip');
  if (v === 'a' || v === 'b' || v === 'c') return v;
  return null;
}
