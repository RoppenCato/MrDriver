// The aliens ("På gatan"; Robin, 2026-11-20: "add some sort of monsters in the world ... Maybe its a secret alien
// invasion where some pedestrians are hidden aliens"). Three kinds once they show themselves, the waves, and what
// the fight costs and pays. Plain numbers: balancing is editing this file. All mine (Arthur, GD) until Robin has
// played it. The names are working names (docs/names.md).

export const ALIENS = {
  // The usual one: about as strong as the player, a little slower than his run.
  sneak: { name: 'Smygare', hp: 60, speed: 4.9, dmg: 12, windup: 0.5, reach: 1.6, rest: 0.9, stun: 0.35, pay: 250, xp: 80, look: { skin: 0x7fae5a, scale: 1.08, width: 1.0, arm: 1.3 } },
  // Thin and fast: he cannot outrun it, but it falls to two hits.
  runner: { name: 'Löpare', hp: 34, speed: 7.1, dmg: 8, windup: 0.34, reach: 1.5, rest: 0.6, stun: 0.4, pay: 200, xp: 70, look: { skin: 0x9fc4c9, scale: 1.0, width: 0.78, arm: 1.45 } },
  // Big and slow, with a long wind-up and a long reach: best met with a car.
  brute: { name: 'Bjässe', hp: 170, speed: 3.5, dmg: 28, windup: 0.85, reach: 2.2, rest: 1.4, stun: 0.14, pay: 800, xp: 220, look: { skin: 0x6a7f3c, scale: 1.5, width: 1.45, arm: 1.25 } },
};
export const ALIEN_KINDS = Object.keys(ALIENS);

export const INVASION = {
  share: 0.24, // of the people near the player, how many are aliens while the wave has them left
  notice: 7, // metres: a hidden alien this near stops and watches the player on foot
  ambush: 3.4, // metres: watched from this near for `stare` seconds, it attacks
  stare: 2.4,
  surprise: 2, // a first hit on one that still hides counts this many times
  reveal: 0.7, // seconds the disguise takes to fall
  scan: 45, // metres the finder ("Pejlen") reaches
  alarm: 28, // metres a car alarm brings them from
  farGiveUp: 75, // metres: an alien this far behind gives up and hides again
  stuckGiveUp: 6, // seconds without getting nearer, out of sight, and it gives up
  carDamage: 9, // a car takes this much health off an alien for every m/s over 2
  carKnock: 0.05, // what a car's condition loses when an alien strikes it
  downFor: 2.4, // seconds an alien lies and falls apart before it is gone
  calm: 18, // seconds of calm between a wave cleared and the next
};

/** How many aliens a wave has: 10, 14, 18 … up to 42. */
export function waveSize(wave) {
  return Math.min(42, 6 + 4 * Math.max(1, wave));
}

/** The kinds of a wave and how often each turns up: only Smygare at first, then Löpare, then Bjässe. */
export function waveMix(wave) {
  if (wave <= 1) return { sneak: 5, runner: 1, brute: 0 };
  if (wave === 2) return { sneak: 6, runner: 3, brute: 1 };
  return { sneak: 5, runner: 3, brute: 2 };
}

/** The player's fists and feet, and his health. */
export const FIGHT = {
  health: 100,
  regenAfter: 6, // seconds without a hit before the health comes back
  regen: 7, // a second
  reach: 1.7, // metres a hit reaches
  cone: 1.05, // radians either side of his nose
  aim: 3.6, // metres: he turns to an alien this near by himself when he hits
  lunge: 0.7, // metres he steps in towards it
  // punch, punch, kick: the health each takes, how far it knocks back, how long the swing is and when it lands
  combo: [
    { dmg: 14, knock: 0.5, time: 0.26, at: 0.1 },
    { dmg: 14, knock: 0.5, time: 0.26, at: 0.1 },
    { dmg: 26, knock: 2.6, time: 0.44, at: 0.17 },
  ],
  chain: 0.5, // seconds after a swing the next of the three may follow
  snack: 50, // health a snack gives back
};

/** What the fight costs and pays. A wave beaten gives its bonus and `waveXp` times the wave in experience. */
export const FIGHT_MONEY = { sorry: 100, bill: 0.1, billMin: 200, billMax: 3000, waveBonus: 1500, waveXp: 300 };

/**
 * The bull bar ("Kofångare"), a part of the player's own car in levels 0 to 3 (Robin, 2026-11-20: "upgrade parts of
 * the cars you own"; that one of them helps against the aliens is mine): how many times harder the car hits an
 * alien, and how much of its speed it keeps through the bump.
 */
export const BUMPER = { dmg: [1, 1.3, 1.65, 2.1], keep: [0.82, 0.88, 0.93, 0.97] };

/** The ambulance's bill for a player with `money`: a tenth, 200 to 3 000 kr, never more than he has. */
export function faintBill(money) {
  return Math.min(Math.max(0, money), Math.max(FIGHT_MONEY.billMin, Math.min(FIGHT_MONEY.billMax, Math.round((money * FIGHT_MONEY.bill) / 50) * 50)));
}
