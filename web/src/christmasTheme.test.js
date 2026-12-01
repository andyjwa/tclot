import assert from 'node:assert/strict'
import test from 'node:test'
import { isChristmasWindow, resolveChristmasTheme, resolveCrackerRed } from './christmasTheme.js'

const dec1 = new Date(2026, 11, 1, 0, 30)
const dec25 = new Date(2026, 11, 25, 12)
const jan6 = new Date(2027, 0, 6, 23, 30)
const jan7 = new Date(2027, 0, 7, 0, 5)
const nov30 = new Date(2026, 10, 30, 18)

test('the Christmas window runs from 1 December through 6 January', () => {
  assert.equal(isChristmasWindow(dec1), true)
  assert.equal(isChristmasWindow(dec25), true)
  assert.equal(isChristmasWindow(jan6), true)
  assert.equal(isChristmasWindow(jan7), false)
  assert.equal(isChristmasWindow(nov30), false)
})

test('the coat stays off by default, including inside the window', () => {
  assert.equal(resolveChristmasTheme({ now: dec25, auto: false }), false)
  assert.equal(resolveChristmasTheme({ search: '?theme=dark', now: dec25 }), false)
  assert.equal(resolveChristmasTheme({ search: '?theme=light', now: dec1 }), false)
})

test('?festive=christmas is the switch, and ?theme=christmas still works beside light/dark', () => {
  assert.equal(resolveChristmasTheme({ search: '?theme=christmas', now: jan7 }), true)
  assert.equal(resolveChristmasTheme({ search: '?festive=christmas', now: nov30 }), true)
  assert.equal(resolveChristmasTheme({ search: '?festive=1', now: nov30 }), true)
  assert.equal(resolveChristmasTheme({ search: '?theme=light', now: dec25 }), false)
  assert.equal(resolveChristmasTheme({ search: '?theme=dark', now: dec25 }), false)
  assert.equal(
    resolveChristmasTheme({ search: '?theme=dark&festive=christmas', now: nov30 }),
    true,
  )
  assert.equal(
    resolveChristmasTheme({ search: '?theme=light&festive=christmas', now: nov30 }),
    true,
  )
})

test('crackerRed picks a cranberry paper and anything else keeps the deep wrap', () => {
  assert.equal(resolveCrackerRed('?festive=christmas&crackerRed=a'), 'a')
  assert.equal(resolveCrackerRed('?crackerRed=b'), 'b')
  assert.equal(resolveCrackerRed('?crackerRed=c'), 'c')
  assert.equal(resolveCrackerRed('?festive=christmas'), '')
  assert.equal(resolveCrackerRed('?crackerRed=1'), '')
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

test('a stored toggle and the date window are the later switch', () => {
  assert.equal(resolveChristmasTheme({ stored: 'christmas', now: nov30, auto: false }), true)
  assert.equal(resolveChristmasTheme({ stored: 'off', now: dec25, auto: true }), false)
  assert.equal(resolveChristmasTheme({ now: dec1, auto: true }), true)
  assert.equal(resolveChristmasTheme({ now: jan6, auto: true }), true)
  assert.equal(resolveChristmasTheme({ now: jan7, auto: true }), false)
})
