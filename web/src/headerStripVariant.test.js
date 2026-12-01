import assert from 'node:assert/strict';
import test from 'node:test';
import { headerStripVariant } from './headerStripVariant.js';

test('headerStripVariant accepts only a, b, and c', () => {
  assert.equal(headerStripVariant(''), null);
  assert.equal(headerStripVariant('?theme=light'), null);
  assert.equal(headerStripVariant('?headerStrip=a'), 'a');
  assert.equal(headerStripVariant('headerStrip=b&theme=light'), 'b');
  assert.equal(headerStripVariant('?headerStrip=c'), 'c');
  assert.equal(headerStripVariant('?headerStrip=d'), null);
  assert.equal(headerStripVariant('?headerStrip='), null);
});
