import assert from 'node:assert/strict';
import test from 'node:test';

import { expo } from '../../app.json';

test('Pet Paws has a stable launch scheme and native identifiers', () => {
  assert.equal(expo.name, 'Pet Paws');
  assert.equal(expo.scheme, 'petpaws');
  for (const id of [expo.ios.bundleIdentifier, expo.android.package]) {
    assert.match(id, /^[a-zA-Z]\w*(\.[a-zA-Z]\w*)+$/);
  }
});
