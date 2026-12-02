import assert from 'node:assert/strict'
import test from 'node:test'
import { parseWinDecemberFont } from './winDecemberFont.js'

test('missing or invalid wdfont keeps the current heading', () => {
  assert.equal(parseWinDecemberFont(''), null)
  assert.equal(parseWinDecemberFont('?festive=christmas&theme=light'), null)
  assert.equal(parseWinDecemberFont('?wdfont='), null)
  assert.equal(parseWinDecemberFont('?wdfont=0'), null)
  assert.equal(parseWinDecemberFont('?wdfont=6'), null)
  assert.equal(parseWinDecemberFont('?wdfont=pacifico'), null)
  assert.equal(parseWinDecemberFont('?wdfont=1.5'), null)
})

test('wdfont 1 through 5 select a comparison heading', () => {
  assert.equal(parseWinDecemberFont('?wdfont=1'), 1)
  assert.equal(parseWinDecemberFont('wdfont=3'), 3)
  assert.equal(parseWinDecemberFont('?theme=light&festive=christmas&wdfont=5'), 5)
})
