// Money along the roads (Robin, 2026-11-23: "Add some money along the roads so theres something happening and it
// makes you want to drive around"): rows of five coins over the right-hand lane of the streets, the same places on
// every phone; now and then the last of a row is a big one. A coin is taken by driving through it and comes back
// after a while, so there is always something ahead. Where they lie, what they are worth and how soon they come
// back are mine (Arthur, GD). Pure: no clock but the time handed in.
import { Grid, walkLine } from './geom.js';
import { unit } from './rand.js';

export const COIN = { value: 20, big: 100, reach: 2.3, back: 240, row: 5, gap: 5 };

/** The town's coins: [{ id, x, z, big }], at most `cap`. `free(x, z)` says a car can be there. */
export function coinsOf(town, free = () => true, cap = 5000) {
  const out = [];
  (town.roads || []).forEach((r, ri) => {
    if (r.b || !r.d || (r.k !== 'street' && r.k !== 'major')) return;
    const off = Math.min(1.6, r.w / 4);
    walkLine(r.p, 220, 40 + unit(`cs${ri}`) * 70, (x, z, dx, dz, s) => {
      if (out.length + COIN.row > cap) return;
      const key = `${ri}-${Math.round(s)}`;
      if (unit(`co${key}`) > 0.3) return;
      const big = unit(`cb${key}`) < 0.15;
      for (let k = 0; k < COIN.row; k++) {
        const cx = Math.round((x - dz * off + dx * k * COIN.gap) * 10) / 10;
        const cz = Math.round((z + dx * off + dz * k * COIN.gap) * 10) / 10;
        if (!free(cx, cz)) continue;
        out.push({ id: out.length, x: cx, z: cz, big: big && k === COIN.row - 1 });
      }
    });
  });
  return out;
}

/**
 * The coins on the water (2026-11-30: there was nothing to do in a boat but drive): off every boat station, three
 * rows straight out from its jetty and a big one beyond them, where the water is open. `from`: the first id.
 */
export function seaCoinsOf(marinas, world, from = 0) {
  const out = [];
  for (const m of marinas || []) {
    const fx = Math.sin(m.launch.heading);
    const fz = -Math.cos(m.launch.heading);
    for (const [d, n, big] of [[45, COIN.row, false], [105, COIN.row, false], [165, COIN.row, false], [225, 1, true]]) {
      for (let k = 0; k < n; k++) {
        const x = Math.round((m.launch.x + fx * (d + k * COIN.gap)) * 10) / 10;
        const z = Math.round((m.launch.z + fz * (d + k * COIN.gap)) * 10) / 10;
        if (!world.inSea(x, z) || !world.openSea(x, z, 6)) continue;
        out.push({ id: from + out.length, x, z, big, sea: true });
      }
    }
  }
  return out;
}

/**
 * A course of buoys off a boat station: up to `count` points round a place two hundred metres out from its jetty,
 * each in open water, in the order they are rounded. Fewer than four: no course there ([]).
 */
export function buoyCourse(station, world, count = 6) {
  const h = station.launch.heading;
  const cx = station.launch.x + Math.sin(h) * 200;
  const cz = station.launch.z - Math.cos(h) * 200;
  const out = [];
  for (let k = 0; k < 10 && out.length < count; k++) {
    const a = h + Math.PI + (k / 10) * Math.PI * 2; // the first is the nearest the jetty
    const r = 120 + (k % 2) * 35;
    const x = Math.round((cx + Math.sin(a) * r) * 10) / 10;
    const z = Math.round((cz - Math.cos(a) * r) * 10) / 10;
    if (!world.inSea(x, z) || !world.openSea(x, z, 12)) continue;
    out.push({ n: out.length, x, z, hx: x, hz: z });
  }
  return out.length >= 4 ? out : [];
}

/** The coins as they are now: which are taken, and when each comes back. */
export function createCoins(list = []) {
  const grid = new Grid(24);
  for (const c of list) grid.insertBox(c.x - 0.5, c.z - 0.5, c.x + 0.5, c.z + 0.5, c);
  const taken = new Map(); // id → the time it comes back
  const scratch = [];
  return {
    list,
    /** True when the coin lies there at `time`. */
    there(c, time) {
      const back = taken.get(c.id);
      if (back === undefined) return true;
      if (time < back) return false;
      taken.delete(c.id);
      return true;
    },
    /** The coins lying within r metres of (x, z). */
    near(x, z, r, time, out = []) {
      out.length = 0;
      for (const c of grid.query(x, z, r, scratch)) if (Math.hypot(c.x - x, c.z - z) <= r && this.there(c, time)) out.push(c);
      return out;
    },
    /** Takes the coins within `reach` of (x, z): returns them (their worth is `COIN.big` or `COIN.value`). */
    collect(x, z, reach, time) {
      const got = [];
      for (const c of grid.query(x, z, reach, scratch)) {
        if (Math.hypot(c.x - x, c.z - z) > reach || !this.there(c, time)) continue;
        taken.set(c.id, time + COIN.back);
        got.push(c);
      }
      return got;
    },
  };
}

/** What a list of coins is worth, kronor. */
export const worth = (coins) => coins.reduce((n, c) => n + (c.big ? COIN.big : COIN.value), 0);
