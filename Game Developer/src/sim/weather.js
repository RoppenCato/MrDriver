// The weather (my idea 4 of the eight, Robin, 2026-12-13: "work through 1-8"): a shower on some days, and roads that
// stay wet a while after it. Only for the eye: the grip is the same wet or dry (a wet road that slides would be a
// rule of the game, and that is Robin's to decide). Pure, seeded by the day: the same day has the same weather on
// every device. Every number mine (Arthur, GD).
import { mixed } from './rand.js';

export const SHOWER_DAYS = 0.4; // the share of days with a shower
export const SHOWER_HOURS = 1.5; // how long it rains
export const DRY_HOURS = 2.5; // how long the roads stay wet after it

/** The day's shower: { from, to } in hours, or null. The first day is dry, so a new player meets the town in the sun. */
export function showerOf(day) {
  if (day < 1 || mixed(`rain${day}`) >= SHOWER_DAYS) return null;
  const from = 7 + mixed(`rainAt${day}`) * 12;
  return { from, to: from + SHOWER_HOURS };
}

/** The weather at an hour of a day: { rain: 0..1 (how hard it falls), wet: 0..1 (how wet the roads are) }. */
export function weatherAt(day, hour) {
  let rain = 0;
  let wet = 0;
  // Today's shower, and yesterday's when it ran late (its wet roads may reach past midnight).
  for (const [d, h] of [[day, hour], [day - 1, hour + 24]]) {
    const s = showerOf(d);
    if (!s || h < s.from) continue;
    if (h <= s.to) {
      // It comes on and goes off over a quarter of an hour.
      const k = Math.min(1, (h - s.from) / 0.25, (s.to - h) / 0.25);
      rain = Math.max(rain, k);
      wet = Math.max(wet, Math.min(1, (h - s.from) / 0.3));
    } else {
      wet = Math.max(wet, 1 - (h - s.to) / DRY_HOURS);
    }
  }
  return { rain: Math.max(0, rain), wet: Math.max(0, wet) };
}
