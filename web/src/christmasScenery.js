/**
 * Flat vector scenery for the Christmas coat. One palette, one weight:
 * cream, gold, tan and holly on the cranberry band. No emoji, no texture.
 */

const CREAM = '#FFF7EA'
const GOLD = '#E4C56A'
const TAN = '#F0D2AE'
const TAN_DEEP = '#C48B62'
const HOLLY = '#1C7A46'
const HOLLY_DARK = '#145C34'
const INK = '#2C1810'

/** Two reindeer and a sleigh, facing right, meant to fly leftward. */
export const SLEIGH_SVG = `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 248 58" fill="none" aria-hidden="true">
  <path d="M62 34h78" stroke="${GOLD}" stroke-width="1.6" stroke-linecap="round"/>
  <path d="M118 34h28" stroke="${GOLD}" stroke-width="1.6" stroke-linecap="round"/>
  <g>
    <circle cx="14" cy="32" r="3.2" fill="${TAN}"/>
    <ellipse cx="32" cy="34" rx="16" ry="8.5" fill="${TAN}"/>
    <ellipse cx="30" cy="37" rx="9" ry="3.4" fill="${TAN_DEEP}"/>
    <path d="M44 28c4-6 8-8 10-8" stroke="${TAN}" stroke-width="5" stroke-linecap="round"/>
    <ellipse cx="56" cy="20" rx="8" ry="5.6" fill="${TAN}"/>
    <ellipse cx="63" cy="21.5" rx="3.6" ry="2.6" fill="${TAN_DEEP}"/>
    <circle cx="65.2" cy="21.2" r="1.3" fill="${INK}"/>
    <ellipse cx="52" cy="16" rx="2" ry="3" fill="${TAN_DEEP}"/>
    <circle cx="58" cy="19" r="0.9" fill="${INK}"/>
    <path d="M54 14c-1-5 2-7 1.5-9M54 14c3-4 7-5 8-8" stroke="${CREAM}" stroke-width="1.7" stroke-linecap="round"/>
    <path d="M22 41v8M30 42v7M38 41v8M44 42v7" stroke="${TAN_DEEP}" stroke-width="2" stroke-linecap="round"/>
  </g>
  <g transform="translate(58 2)">
    <circle cx="14" cy="32" r="2.8" fill="${TAN}"/>
    <ellipse cx="30" cy="34" rx="14" ry="7.6" fill="${TAN}"/>
    <ellipse cx="28" cy="37" rx="8" ry="3" fill="${TAN_DEEP}"/>
    <path d="M40 28c4-6 7-8 9-8" stroke="${TAN}" stroke-width="4.5" stroke-linecap="round"/>
    <ellipse cx="51" cy="21" rx="7" ry="5" fill="${TAN}"/>
    <ellipse cx="57" cy="22.4" rx="3.2" ry="2.3" fill="${TAN_DEEP}"/>
    <circle cx="59" cy="22" r="1.15" fill="${INK}"/>
    <ellipse cx="47" cy="17" rx="1.8" ry="2.6" fill="${TAN_DEEP}"/>
    <circle cx="53" cy="20" r="0.8" fill="${INK}"/>
    <path d="M49 15c-1-4.5 2-6.5 1.4-8.2M49 15c2.6-3.6 6.2-4.4 7.2-7" stroke="${CREAM}" stroke-width="1.6" stroke-linecap="round"/>
    <path d="M20 40v7M27 41v6M34 40v7M40 41v6" stroke="${TAN_DEEP}" stroke-width="1.8" stroke-linecap="round"/>
  </g>
  <path d="M132 46c22 7 70 5 86-8" stroke="${GOLD}" stroke-width="2.4" stroke-linecap="round"/>
  <path d="M146 44c2-14 10-20 22-22h36c10 0 16 6 16 14v6H146z" fill="${CREAM}"/>
  <path d="M150 36h70" stroke="${GOLD}" stroke-width="2" stroke-linecap="round"/>
  <path d="M168 28c2-12 16-13 18-2v6h-16l-2-4z" fill="${CREAM}"/>
  <circle cx="186" cy="18" r="2.5" fill="${GOLD}"/>
  <circle cx="176" cy="30" r="5.5" fill="${TAN}"/>
  <path d="M170 32c2 5 10 6 13 2" fill="${CREAM}"/>
  <rect x="168" y="34" width="16" height="9" rx="3" fill="${CREAM}"/>
  <rect x="171" y="37" width="10" height="2" rx="1" fill="${GOLD}"/>
  <ellipse cx="198" cy="34" rx="9" ry="7" fill="${GOLD}"/>
  <path d="M194 30v8M190 34h8" stroke="${CREAM}" stroke-width="1.4" stroke-linecap="round"/>
</svg>`

/** Tree, three parcels and a low drift. Sits on the header's lower edge. */
export const PRESENTS_SVG = `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 156 44" fill="none" aria-hidden="true">
  <ellipse cx="78" cy="40" rx="74" ry="5.5" fill="#fff" opacity="0.42"/>
  <polygon points="24,8 8,30 40,30" fill="${HOLLY}"/>
  <polygon points="24,16 12,32 36,32" fill="${HOLLY_DARK}"/>
  <rect x="21.5" y="32" width="5" height="6" rx="1" fill="${TAN_DEEP}"/>
  <path d="M24 1.5l1.3 3.4 3.6.3-2.8 2.2.9 3.5L24 9.2l-3 1.7.9-3.5-2.8-2.2 3.6-.3z" fill="${GOLD}"/>
  <rect x="48" y="18" width="26" height="18" rx="2" fill="${CREAM}"/>
  <path d="M61 18v18M48 27h26" stroke="${GOLD}" stroke-width="2.2"/>
  <path d="M61 18c-4-5-2-8 0-8s4 3 0 8zM61 18c4-5 2-8 0-8s-4 3 0 8z" fill="${GOLD}"/>
  <rect x="80" y="22" width="22" height="14" rx="2" fill="${HOLLY}"/>
  <path d="M91 22v14M80 29h22" stroke="${CREAM}" stroke-width="2"/>
  <path d="M91 22c-3.4-4-1.6-6.4 0-6.4s3.4 2.4 0 6.4zM91 22c3.4-4 1.6-6.4 0-6.4s-3.4 2.4 0 6.4z" fill="${CREAM}"/>
  <rect x="108" y="16" width="28" height="20" rx="2" fill="${GOLD}"/>
  <path d="M122 16v20M108 26h28" stroke="${CREAM}" stroke-width="2.2"/>
  <path d="M122 16c-4-5-2-8 0-8s4 3 0 8zM122 16c4-5 2-8 0-8s-4 3 0 8z" fill="${CREAM}"/>
</svg>`

/** Head and antlers only, for the edge peek. */
export const PEEK_SVG = `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 44 36" fill="none" aria-hidden="true">
  <path d="M14 16c-2-8 2-12 1-14M16 16c4-6 10-7 12-12" stroke="${CREAM}" stroke-width="2" stroke-linecap="round"/>
  <path d="M28 14c2-7 8-8 9-12" stroke="${CREAM}" stroke-width="2" stroke-linecap="round"/>
  <ellipse cx="22" cy="24" rx="12" ry="9" fill="${TAN}"/>
  <ellipse cx="32" cy="26" rx="6" ry="4.2" fill="${TAN_DEEP}"/>
  <circle cx="35" cy="25.5" r="1.5" fill="${INK}"/>
  <ellipse cx="16" cy="18" rx="2.4" ry="3.4" fill="${TAN_DEEP}"/>
  <circle cx="24" cy="22" r="1.15" fill="${INK}"/>
</svg>`

export const HAT_SVG = `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 28 20" fill="none" aria-hidden="true">
  <path d="M4 16c2-9 8-13 14-12 2 4 1 8-1 10" fill="${CREAM}"/>
  <path d="M3 16c1.5-8 7-12 13-11 1.5 3.2.6 6.4-1.2 8.2" fill="#9a2340"/>
  <rect x="1" y="14.2" width="20" height="4.2" rx="2.1" fill="${CREAM}"/>
  <circle cx="20.5" cy="13.2" r="3.1" fill="${CREAM}"/>
  <circle cx="20.5" cy="13.2" r="1.3" fill="${GOLD}"/>
</svg>`

export const SPARK_SVG = `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" aria-hidden="true">
  <path fill="${GOLD}" d="M8 0l1.15 6.15L16 8l-6.85 1.15L8 16l-1.15-6.85L0 8l6.85-1.15z"/>
</svg>`

export const STAR_ICON = `data:image/svg+xml,${encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16"><path fill="${GOLD}" d="M8 0l1.15 6.15L16 8l-6.85 1.15L8 16l-1.15-6.85L0 8l6.85-1.15z"/></svg>`,
)}`

export const GIFT_ICON = `data:image/svg+xml,${encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16"><rect x="2" y="6" width="12" height="8" rx="1.2" fill="${HOLLY}"/><path d="M8 6v8M2 10h12" stroke="${CREAM}" stroke-width="1.4"/><path d="M8 6c-2.2-3-1-4.6 0-4.6S10.2 3 8 6zM8 6c2.2-3 1-4.6 0-4.6S5.8 3 8 6z" fill="${CREAM}"/></svg>`,
)}`

export const CANE_ICON = `data:image/svg+xml,${encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16"><path d="M10 2.2a3 3 0 0 0-3 3V14" stroke="${CREAM}" stroke-width="2.6" stroke-linecap="round" fill="none"/><path d="M10 2.2a3 3 0 0 0-3 3V6" stroke="#9a2340" stroke-width="2.6" stroke-linecap="round" fill="none"/><path d="M7 8.2v2.2M7 12.2V14" stroke="#9a2340" stroke-width="2.6" stroke-linecap="round"/></svg>`,
)}`
