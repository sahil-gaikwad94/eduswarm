import test from 'node:test';
import assert from 'node:assert/strict';
import { formatStat, metricLabel, statValue, tzOffsetMinutes } from './types';
import { PROFILE_TOKEN_HEX, getResolvedProfileTokens, pfToken } from './themeTokens';

test('statValue reads the attempts alias and clamps junk', () => {
  assert.equal(statValue({ attempts: 12, total_attempts: 9 } as never, 'attempts'), 12);
  assert.equal(statValue({ total_attempts: 9 } as never, 'attempts'), 9);
  assert.equal(statValue({ accuracy: -4 } as never, 'accuracy'), 0);
  assert.equal(statValue(undefined, 'total_xp'), 0);
});

test('formatStat speaks percent and compact thousands', () => {
  assert.equal(formatStat('accuracy', 87.6), '88%');
  assert.equal(formatStat('total_xp', 12_345), '12.3k');
  assert.equal(formatStat('chapters_lit', 7), '7');
});

test('every metric has a human label', () => {
  assert.equal(metricLabel('chapters_lit'), 'Chapters lit');
  assert.equal(metricLabel('night_sessions'), 'Night sessions');
  assert.equal(metricLabel('mystery_metric'), 'Mystery Metric');
});

test('tzOffsetMinutes is a finite, clampable minute offset', () => {
  const value = tzOffsetMinutes();
  assert.ok(Number.isFinite(value));
  assert.ok(value >= -720 && value <= 840);
});

test('resolved profile tokens are complete valid hex for both themes', () => {
  for (const theme of ['light', 'dark'] as const) {
    const tokens = getResolvedProfileTokens(theme);
    assert.deepEqual(Object.keys(tokens).sort(), Object.keys(PROFILE_TOKEN_HEX).sort());
    for (const [name, value] of Object.entries(tokens)) {
      assert.match(value, /^#[0-9A-Fa-f]{6}$/, `${theme} ${name}`);
    }
  }
  assert.notEqual(pfToken('--pf-brass', 'light'), pfToken('--pf-brass', 'dark'));
  assert.equal(pfToken('--pf-missing', 'light', '#000000'), '#000000');
});
