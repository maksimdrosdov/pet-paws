import assert from 'node:assert/strict';
import test from 'node:test';

import {
  buildDailyPlan,
  demoProfile,
  eligibleHours,
  localMinute,
  meowsOnDay,
  nextMeow,
  planMeowChanges,
  resolveScene,
  sceneFromPlan,
} from './schedule';

const enabled = { ...demoProfile, hourlyMeow: true };
const range = (start: number, end: number) =>
  Array.from({ length: end - start }, (_, i) => start + i);

test('T01: direct scenes agree with the compressed daily plan', () => {
  const plan = buildDailyPlan(enabled);
  assert.deepEqual(
    plan.map(({ minute }) => minute),
    [0, 420, 480, 600, 720, 900, 1140, 1260, 1380],
  );
  assert.deepEqual(
    plan.map(({ scene }) => scene.pose),
    ['sleep', 'stretch', 'eat', 'wave', 'sit', 'play', 'eat', 'sit', 'sleep'],
  );
  let asleep = 0;
  for (const minute of range(0, 1440)) {
    const scene = resolveScene(enabled, minute);
    assert.deepEqual(sceneFromPlan(plan, minute), scene);
    if (scene.pose === 'sleep') asleep++;
    assert.equal(scene.light, minute >= 420 && minute < 1140 ? 'day' : 'night');
  }
  assert.equal(asleep, 480);
});

test('T02: daytime nap changes pose and suppresses only hours 13 and 14', () => {
  const profile = { ...enabled, sleepStart: 735, sleepEnd: 885 };
  for (const [minute, pose] of [
    [734, 'sit'],
    [735, 'sleep'],
    [884, 'sleep'],
    [885, 'sit'],
  ] as const) {
    assert.deepEqual(resolveScene(profile, minute), {
      coat: 'ginger',
      room: 'window',
      pose,
      light: 'day',
    });
  }
  assert.deepEqual(
    eligibleHours(profile),
    range(0, 24).filter((hour) => hour !== 13 && hour !== 14),
  );
});

test('T03: sleep crosses midnight and equal boundaries are rejected', () => {
  const profile = { ...enabled, sleepStart: 1355, sleepEnd: 380 };
  assert.deepEqual(eligibleHours(profile), range(7, 23));
  assert.throws(() => buildDailyPlan({ ...profile, sleepEnd: profile.sleepStart }), RangeError);
});

test('T04: the logical slot plan is stable across resyncs and clears when disabled', () => {
  const slots = new Set<number>();
  const apply = (profile: typeof enabled) => {
    const changes = planMeowChanges(profile, [...slots]);
    for (const hour of changes.remove) slots.delete(hour);
    for (const hour of changes.add) slots.add(hour);
    return changes;
  };
  assert.deepEqual(apply(enabled), { add: range(7, 23), remove: [] });
  for (let sync = 0; sync < 3; sync++) {
    assert.deepEqual(apply(enabled), { add: [], remove: [] });
  }
  assert.deepEqual([...slots], range(7, 23));
  const now = new Date(2026, 11, 27, 22);
  assert.equal(nextMeow(now, [...slots])?.getTime(), new Date(2026, 11, 28, 7).getTime());
  const changed = { ...enabled, sleepEnd: 435 };
  assert.deepEqual(apply(changed), { add: [], remove: [7] });
  assert.deepEqual(apply({ ...changed, hourlyMeow: false }), { add: [], remove: range(8, 23) });
  assert.equal(nextMeow(now, [...slots]), undefined);
});

test('T05: Warsaw DST skips spring 02:00 and uses only the first autumn 02:00', () => {
  const currentZone = process.env.TZ;
  process.env.TZ = 'Europe/Warsaw';
  try {
    const hours = eligibleHours({ ...enabled, sleepStart: 720, sleepEnd: 780 });
    const spring = meowsOnDay(new Date(2026, 2, 29), hours);
    assert.deepEqual(
      spring.map((date) => date.getHours()),
      hours.filter((hour) => hour !== 2),
    );
    const autumn = meowsOnDay(new Date(2026, 9, 25), hours);
    assert.deepEqual(
      autumn.map((date) => date.getHours()),
      hours,
    );
    assert.equal(autumn[2].toISOString(), '2026-10-25T00:00:00.000Z');
    assert.equal(nextMeow(autumn[2], hours)?.getHours(), 3);
  } finally {
    if (currentZone === undefined) delete process.env.TZ;
    else process.env.TZ = currentZone;
  }
});

test('T06: the recurring plan resolves clocks after the original two-day horizon', () => {
  const plan = buildDailyPlan(demoProfile);
  for (const now of [
    new Date(2026, 11, 27, 10),
    new Date(2026, 11, 30, 23),
    new Date(2027, 0, 6, 8),
  ]) {
    assert.deepEqual(
      sceneFromPlan(plan, localMinute(now)),
      resolveScene(demoProfile, localMinute(now)),
    );
  }
});
