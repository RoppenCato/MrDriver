// The wanted stars ("På gatan"): how much the police want the player, how the stars come, how they go, and when the
// player is caught. Pure: `stepWanted(w, dt, seen)` returns the next state and what happened. The police cars
// themselves are sim/police.js. All numbers are mine until Robin has felt them.

export const WANTED = {
  max: 3, // stars
  lose: 85, // metres: no police car that sees the player nearer than this, and they have lost sight
  escape: [0, 12, 16, 20], // seconds out of sight to shake them off, by stars, once they have found the player
  giveUp: 50, // seconds after a crime they give up if they never found the player at all
  bustCar: 7, // metres: a police car this near a car that stands still is an arrest in the making
  bustFoot: 9, // metres, on foot (running does not help: get out of their reach)
  slow: 2.2, // m/s: slower than this in a car counts as standing still
  bustTime: 2.4, // seconds of that before the arrest
  cars: [0, 1, 2, 3], // police cars after the player, by stars
};

/** What earns a star: the alarm of a parked car, taking a car with its driver in it, ramming a police car. */
export const CRIMES = { alarm: 1, carjack: 1, hitPolice: 1 };

export function newWanted() {
  return { stars: 0, unseen: 0, bust: 0, since: 0, found: false };
}

/** A crime of `kind` (a key of CRIMES): the stars rise, the hiding starts over. Returns the next state. */
export function addCrime(w, kind) {
  const add = CRIMES[kind] || 0;
  if (!add) return w;
  return { ...w, stars: Math.min(WANTED.max, w.stars + add), unseen: 0, since: 0 };
}

/**
 * One step: `seen` is { near (metres to the nearest police car, Infinity when there is none), sight (metres to the
 * nearest one that sees the player: no house between), speed (m/s, the player's), onFoot }. Returns { wanted, events }
 * with events 'escaped' (they lost the player; `stars` it was) or 'busted'.
 */
export function stepWanted(w, dt, seen) {
  if (w.stars <= 0) return { wanted: w.unseen || w.bust ? { ...w, unseen: 0, bust: 0 } : w, events: [] };
  const events = [];
  const next = { ...w, since: w.since + dt };
  const nearest = Number.isFinite(seen.near) ? seen.near : Infinity;
  const sight = Number.isFinite(seen.sight) ? seen.sight : Infinity;
  // Out of their sight (far off, or behind a house): the stars blink and, after a while, go. The hiding only
  // counts once they have found the player: on their way to him they have not lost him (in the first try the
  // stars were gone before the first car had arrived).
  if (sight <= WANTED.lose) next.found = true;
  next.unseen = next.found && sight > WANTED.lose ? w.unseen + dt : 0;
  if (next.unseen >= WANTED.escape[w.stars] || (!next.found && next.since >= WANTED.giveUp)) {
    events.push({ t: 'escaped', stars: w.stars });
    return { wanted: newWanted(), events };
  }
  // Caught: a police car close by while the player stands still (in a car) or is within their reach (on foot).
  const reach = seen.onFoot ? WANTED.bustFoot : WANTED.bustCar;
  const still = seen.onFoot || Math.abs(seen.speed || 0) < WANTED.slow;
  next.bust = nearest < reach && still ? w.bust + dt : Math.max(0, w.bust - dt * 2);
  if (next.bust >= WANTED.bustTime) {
    events.push({ t: 'busted', stars: w.stars });
    return { wanted: newWanted(), events };
  }
  return { wanted: next, events };
}

/** 0..1: how far the hiding has come (the stars blink while it is over 0). */
export function fading(w) {
  return w.stars > 0 ? Math.min(1, w.unseen / WANTED.escape[w.stars]) : 0;
}
