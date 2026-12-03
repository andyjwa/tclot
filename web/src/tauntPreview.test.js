import test from 'node:test'
import assert from 'node:assert/strict'
import {
  TAUNT_SAMPLE_LONG,
  TAUNT_SAMPLE_LONGER,
  TAUNT_SAMPLE_SHORT,
  crawlDuration,
  marqueeDuration,
  readTauntPreviewMode,
  shrinkFontSize,
  tauntPreviewSample,
} from './tauntPreview.js'

test('readTauntPreviewMode — 1 to 6 only', () => {
  assert.equal(readTauntPreviewMode(''), null)
  assert.equal(readTauntPreviewMode('?theme=dark'), null)
  assert.equal(readTauntPreviewMode('?taunt=1'), 1)
  assert.equal(readTauntPreviewMode('?taunt=4'), 4)
  assert.equal(readTauntPreviewMode('?taunt=5'), 5)
  assert.equal(readTauntPreviewMode('?taunt=6'), 6)
  assert.equal(readTauntPreviewMode('?theme=light&taunt=2'), 2)
  assert.equal(readTauntPreviewMode('?taunt=0'), null)
  assert.equal(readTauntPreviewMode('?taunt=7'), null)
  assert.equal(readTauntPreviewMode('?taunt=shrink'), null)
})

test('taunt preview samples — one long line, one ~50, one short', () => {
  assert.equal(TAUNT_SAMPLE_LONG, 'Rohirrim are sneaky Douchebags!')
  assert.equal(TAUNT_SAMPLE_LONG.length, 31)
  assert.equal(TAUNT_SAMPLE_LONGER.length, 50)
  assert.ok(TAUNT_SAMPLE_SHORT.length < 20)
  assert.deepEqual(tauntPreviewSample(0, 1), { text: TAUNT_SAMPLE_LONG, kind: 'sneak' })
  assert.deepEqual(tauntPreviewSample(1, 2), { text: TAUNT_SAMPLE_LONGER, kind: 'sneak' })
  assert.deepEqual(tauntPreviewSample(2, 3), { text: TAUNT_SAMPLE_SHORT, kind: 'hero' })
  assert.equal(tauntPreviewSample(3, 1), null)
  assert.equal(tauntPreviewSample(0, null), null)
})

test('shrinkFontSize — leaves a fitting line at the base size', () => {
  assert.equal(shrinkFontSize(80, 160, 12), 12)
  const shrunk = shrinkFontSize(240, 120, 12)
  assert.ok(shrunk < 12)
  assert.ok(shrunk > 4)
  assert.equal(marqueeDuration(0) >= 7, true)
  assert.ok(crawlDuration(520) >= 8)
  assert.equal(crawlDuration(0), 12)
})
