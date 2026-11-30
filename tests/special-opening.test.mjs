import test from 'node:test';
import assert from 'node:assert/strict';
import { isSpecialOpeningDate, isTableServiceDate } from '../src/lib/specialOpening.js';

test('opening one Monday or Tuesday does not change other service dates', () => {
  const openings = ['2026-12-07', '2026-12-08'];
  for (const date of openings) {
    assert.equal(isTableServiceDate(date, []), false);
    assert.equal(isTableServiceDate(date, openings), true);
  }
  for (const date of ['2026-12-06', '2026-12-14', '2026-12-15']) {
    assert.equal(isTableServiceDate(date, openings), false);
  }
  assert.equal(isTableServiceDate('2026-12-09', []), true);
});

test('only valid closed weekdays can be recorded as special openings', () => {
  assert.equal(isSpecialOpeningDate('2026-12-06'), true);
  assert.equal(isSpecialOpeningDate('2026-12-09'), false);
  assert.equal(isSpecialOpeningDate('2026-02-30'), false);
  assert.equal(isTableServiceDate('2026-02-30', ['2026-02-30']), false);
});
