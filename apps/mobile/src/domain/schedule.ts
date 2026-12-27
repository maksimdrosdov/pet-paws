export type Pose = 'sleep' | 'stretch' | 'eat' | 'wave' | 'sit' | 'play';
export type PetProfile = {
  version: 1;
  revision: number;
  name: string;
  coat: 'ginger' | 'gray' | 'tuxedo';
  room: 'window';
  sleepStart: number;
  sleepEnd: number;
  hourlyMeow: boolean;
  language: 'system' | 'en' | 'ru';
};
export type Scene = Pick<PetProfile, 'coat' | 'room'> & {
  pose: Pose;
  light: 'day' | 'night';
};
export type DailyEntry = { minute: number; scene: Scene };

export const demoProfile: PetProfile = {
  version: 1,
  revision: 0,
  name: 'Sunny',
  coat: 'ginger',
  room: 'window',
  sleepStart: 1380,
  sleepEnd: 420,
  hourlyMeow: false,
  language: 'system',
};

const poses: readonly [number, Pose][] = [
  [1260, 'sit'],
  [1140, 'eat'],
  [900, 'play'],
  [720, 'sit'],
  [600, 'wave'],
  [480, 'eat'],
  [420, 'stretch'],
];

export function isSleeping(minute: number, start: number, end: number): boolean {
  if (
    [start, end].some((value) => !Number.isInteger(value) || value < 0 || value >= 1440) ||
    start === end
  ) {
    throw new RangeError('Sleep requires two distinct minutes in the local day');
  }
  return start < end ? minute >= start && minute < end : minute >= start || minute < end;
}

export function resolveScene(profile: PetProfile, localMinute: number): Scene {
  return {
    coat: profile.coat,
    room: profile.room,
    pose: isSleeping(localMinute, profile.sleepStart, profile.sleepEnd)
      ? 'sleep'
      : (poses.find(([start]) => localMinute >= start)?.[1] ?? 'sit'),
    light: localMinute >= 420 && localMinute < 1140 ? 'day' : 'night',
  };
}

export function getFrameKey(scene: Scene, size: 'small' | 'medium'): string {
  return [scene.room, scene.coat, scene.pose, scene.light, size].join('-');
}

export function buildDailyPlan(profile: PetProfile): DailyEntry[] {
  const minutes = [
    ...new Set([0, ...poses.map(([minute]) => minute), profile.sleepStart, profile.sleepEnd]),
  ].sort((a, b) => a - b);
  const entries: DailyEntry[] = [];
  for (const minute of minutes) {
    const scene = resolveScene(profile, minute);
    const previous = entries.at(-1)?.scene;
    if (previous?.pose !== scene.pose || previous.light !== scene.light)
      entries.push({ minute, scene });
  }
  return entries;
}

export function sceneFromPlan(plan: readonly DailyEntry[], minute: number): Scene {
  const entry = plan.findLast((entry) => entry.minute <= minute);
  if (!entry) throw new RangeError('Daily plan must start at midnight');
  return entry.scene;
}

export function eligibleHours(profile: PetProfile): number[] {
  return Array.from({ length: 24 }, (_, hour) => hour).filter(
    (hour) => profile.hourlyMeow && !isSleeping(hour * 60, profile.sleepStart, profile.sleepEnd),
  );
}

export function planMeowChanges(
  profile: PetProfile,
  scheduledHours: readonly number[],
): { add: number[]; remove: number[] } {
  const desired = new Set(eligibleHours(profile));
  const scheduled = new Set(scheduledHours);
  return {
    add: [...desired].filter((hour) => !scheduled.has(hour)),
    remove: [...scheduled].filter((hour) => !desired.has(hour)),
  };
}

// Walk physical minutes within a local calendar day. A repeated hour keeps
// its first occurrence, and a skipped hour never yields a candidate.
export function meowsOnDay(day: Date, hours: readonly number[]): Date[] {
  const start = new Date(day.getFullYear(), day.getMonth(), day.getDate()).getTime();
  const end = new Date(day.getFullYear(), day.getMonth(), day.getDate() + 1).getTime();
  const seen = new Set<number>();
  const result: Date[] = [];
  for (let time = start; time < end; time += 60_000) {
    const date = new Date(time);
    const hour = date.getHours();
    if (date.getMinutes() === 0 && hours.includes(hour) && !seen.has(hour)) {
      seen.add(hour);
      result.push(date);
    }
  }
  return result;
}

export function nextMeow(now: Date, hours: readonly number[]): Date | undefined {
  if (hours.length === 0) return undefined;
  // Two following days also cover a single eligible hour skipped during DST.
  for (let offset = 0; offset <= 2; offset++) {
    const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset);
    const next = meowsOnDay(day, hours).find((date) => date > now);
    if (next) return next;
  }
}

export function localMinute(date: Date): number {
  return date.getHours() * 60 + date.getMinutes();
}
