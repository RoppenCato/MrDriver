// The tasks that pay ("Uppdrag"; Robin, 2026-11-20: "There needs to be a good gameloop. That you get money doing
// things."). Three run at a time; one done is paid at once and another takes its place, so there is always
// something to do that pays. Plain data: the kinds, how many of the thing, the money. All mine (Arthur, GD) until
// Robin has played it. The rules count them (rules/game.js); the screen shows the one nearest done.

export const GOAL_XP = 150;

export const GOAL_KINDS = [
  { kind: 'aliens', n: 3, reward: 700, text: 'Slå 3 utomjordingar' },
  { kind: 'surprise', n: 2, reward: 700, text: 'Överraska 2 gömda: slå först' },
  { kind: 'ram', n: 2, reward: 800, text: 'Kör ner 2 utomjordingar med bil' },
  { kind: 'scrap', n: 1, reward: 600, text: 'Sälj en bil på Skroten' },
  { kind: 'job', n: 1, reward: 600, text: 'Gör ett jobb med bil' },
  { kind: 'cash', n: 2, reward: 500, text: 'Hitta 2 gömda sedelbuntar' },
  { kind: 'parcel', n: 1, reward: 500, text: 'Bär ett paket till fots' },
  { kind: 'rescue', n: 1, reward: 700, text: 'Rädda en människa i knipa' },
  { kind: 'taxi', n: 1, reward: 600, text: 'Kör en taxiresa' },
  { kind: 'aliens', n: 5, reward: 1300, text: 'Slå 5 utomjordingar' },
  { kind: 'race', n: 1, reward: 700, text: 'Kör ett gatulopp på tid' },
  { kind: 'bounty', n: 1, reward: 800, text: 'Fäll en efterlyst utomjording' },
  { kind: 'order', n: 1, reward: 1200, text: 'Lämna en efterlyst bil på Skroten' },
  // From the second wave, when there are enough of them.
  { kind: 'runner', n: 2, reward: 800, text: 'Fäll 2 Löpare', wave: 2 },
  { kind: 'brute', n: 1, reward: 1100, text: 'Fäll en Bjässe', wave: 2 },
];

/** A goal as the save holds it. */
const make = (k, id) => ({ id, kind: k.kind, n: k.n, reward: k.reward, text: k.text, done: 0 });

/** The three a new game starts with: one to fight, one to find, one for a car. */
export function firstGoals() {
  return [make(GOAL_KINDS[0], 1), make(GOAL_KINDS[1], 2), make(GOAL_KINDS[3], 3)];
}

/**
 * The goal after number `seq`: the next of the list in turn that fits the wave and is not a kind already running
 * (`taken`: the kinds of the other two).
 */
export function nextGoal(seq, taken = [], wave = 1) {
  for (let i = 0; i < GOAL_KINDS.length; i++) {
    const k = GOAL_KINDS[(seq + i) % GOAL_KINDS.length];
    if (taken.includes(k.kind) || (k.wave || 1) > wave) continue;
    return make(k, seq + 1);
  }
  return make(GOAL_KINDS[0], seq + 1);
}
