import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeConfig, DEFAULT_CONFIG } from '../src/config.js';

test('normalizeConfig returns the defaults when called with no argument', () => {
  assert.deepEqual(normalizeConfig(), DEFAULT_CONFIG);
});

test('normalizeConfig keeps user values, trims and coerces numbers', () => {
  const config = normalizeConfig({ origin: ' Lille ', soon_minutes: '45', poll_frequency: '600' });
  assert.equal(config.origin, 'Lille');
  assert.equal(config.soon_minutes, 45);
  assert.equal(config.poll_frequency, 600);
});

test('an empty destination is kept, an empty origin falls back to the default', () => {
  const config = normalizeConfig({ origin: '', destination: '' });
  assert.equal(config.origin, DEFAULT_CONFIG.origin);
  assert.equal(config.destination, '');
});

test('a non numeric value falls back to the default', () => {
  assert.equal(normalizeConfig({ poll_frequency: 'abc' }).poll_frequency, 300);
});
