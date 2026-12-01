import assert from 'node:assert/strict'
import test from 'node:test'
import { isChristmasWindow, resolveChristmasTheme } from './christmasTheme.js'

/* December is EST (UTC−5). Instants are UTC so the suite does not depend
 * on the machine timezone. */
const dec1 = new Date('2026-12-01T05:00:00Z') // 1 Dec 00:00 Toronto
const dec25 = new Date('2026-12-25T17:00:00Z') // 25 Dec 12:00 Toronto
const dec31 = new Date('2027-01-01T04:59:59Z') // 31 Dec 23:59 Toronto
const jan1 = new Date('2027-01-01T05:00:00Z') // 1 Jan 00:00 Toronto
const nov30 = new Date('2026-12-01T04:59:59Z') // 30 Nov 23:59 Toronto

test('the Christmas window is 1 December through 31 December in Toronto', () => {
  assert.equal(isChristmasWindow(dec1), true)
  assert.equal(isChristmasWindow(dec25), true)
  assert.equal(isChristmasWindow(dec31), true)
  assert.equal(isChristmasWindow(jan1), false)
  assert.equal(isChristmasWindow(nov30), false)
})

test('the coat turns itself on through December when auto is on', () => {
  assert.equal(resolveChristmasTheme({ now: dec1 }), true)
  assert.equal(resolveChristmasTheme({ now: dec25 }), true)
  assert.equal(resolveChristmasTheme({ now: dec31 }), true)
  assert.equal(resolveChristmasTheme({ now: jan1 }), false)
  assert.equal(resolveChristmasTheme({ now: nov30 }), false)
  assert.equal(resolveChristmasTheme({ now: dec25, auto: false }), false)
})

test('?theme=light and ?theme=dark do not force the coat outside December', () => {
  assert.equal(resolveChristmasTheme({ search: '?theme=dark', now: nov30 }), false)
  assert.equal(resolveChristmasTheme({ search: '?theme=light', now: jan1 }), false)
  assert.equal(resolveChristmasTheme({ search: '?theme=dark', now: dec25 }), true)
})

test('?festive=christmas is the switch, and ?theme=christmas still works beside light/dark', () => {
  assert.equal(resolveChristmasTheme({ search: '?theme=christmas', now: jan1 }), true)
  assert.equal(resolveChristmasTheme({ search: '?festive=christmas', now: nov30 }), true)
  assert.equal(resolveChristmasTheme({ search: '?festive=1', now: nov30 }), true)
  assert.equal(
    resolveChristmasTheme({ search: '?theme=dark&festive=christmas', now: nov30 }),
    true,
  )
  assert.equal(
    resolveChristmasTheme({ search: '?theme=light&festive=christmas', now: jan1 }),
    true,
  )
})

test('?festive=0 forces the coat off', () => {
  assert.equal(
    resolveChristmasTheme({
      search: '?theme=christmas&festive=0',
      stored: 'christmas',
      now: dec25,
      auto: true,
    }),
    false,
  )
  assert.equal(resolveChristmasTheme({ search: '?festive=off', now: dec25, auto: true }), false)
})

test('a stored toggle beats the December window', () => {
  assert.equal(resolveChristmasTheme({ stored: 'christmas', now: nov30, auto: false }), true)
  assert.equal(resolveChristmasTheme({ stored: 'off', now: dec25, auto: true }), false)
})
