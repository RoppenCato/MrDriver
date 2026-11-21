// Where the car meets are held (Robin, 2026-11-21: "car meetings are usually at big parkings like ica maxi etc"):
// the car parks by the town's big shops, each with two rows of places for the cars that come and a ring between
// them where he shows his own. Which evening is where, and where each car of the evening stands. The cars are in
// the way like any parked car. Who comes and how they are judged is data/meets.js. Pure.
import { pointInRing, signedArea } from './geom.js';
import { MEET_SHOPS, meetRivals } from '../data/meets.js';

const centroid = (p) => {
  let x = 0;
  let z = 0;
  for (let k = 0; k < p.length; k += 2) {
    x += p[k];
    z += p[k + 1];
  }
  return [x / (p.length / 2), z / (p.length / 2)];
};
function longSide(p) {
  let best = 0;
  let h = 0;
  for (let k = 0; k < p.length; k += 2) {
    const j = (k + 2) % p.length;
    const l = Math.hypot(p[j] - p[k], p[j + 1] - p[k + 1]);
    if (l > best) {
      best = l;
      h = Math.atan2(p[j] - p[k], -(p[j + 1] - p[k + 1]));
    }
  }
  return h;
}
/** The shop's name as people say it. */
const sayName = (n) => (/maxi/i.test(n) ? 'ICA Maxi' : n);

/**
 * The places a meet can be held: [{ id, kind: 'meet', name, shop, x, z, sx, sz, heading, road: null, services,
 * always, slots: [{ x, z, heading }] }]. `clear(x, z)` says nothing stands there. `avoid`: points to keep the
 * rows away from (the ramps on the same car parks), [{ x, z }].
 */
export function meetSpotsOf(town, clear = () => true, avoid = []) {
  const lots = (town.areas || []).filter((a) => a.k === 'parking' && a.p && a.p.length >= 6).map((a) => ({ a, c: centroid(a.p), size: Math.abs(signedArea(a.p)) })).filter((l) => l.size >= 1500);
  // The biggest names first: ICA Maxi before all (Robin's own example), then the other big shops.
  const rank = (n) => ['maxi', 'city gross', 'willys', 'kvantum', 'ikea', 'bauhaus', 'ingelsta', 'coop', 'lidl'].findIndex((w) => n.toLowerCase().includes(w));
  const shops = (town.places || town.landmarks || []).filter((p) => (p.t === 'supermarket' || p.t === 'shop') && MEET_SHOPS.test(p.n || '')).sort((a, b) => rank(a.n) - rank(b.n));
  const out = [];
  const used = new Set();
  for (const shop of shops) {
    // The biggest car park within 220 m of the shop.
    if (out.some((o) => o.shop === sayName(shop.n))) continue;
    const near = lots.filter((l) => !used.has(l.a) && Math.hypot(l.c[0] - shop.x, l.c[1] - shop.z) < 220).sort((a, b) => b.size - a.size);
    for (const lot of near) {
      const h = longSide(lot.a.p);
      const fx = Math.sin(h);
      const fz = -Math.cos(h);
      // Two rows facing each other, 13 m apart, to one side of the car park's middle, then the other.
      for (const side of [16, -16, 0]) {
        const cx = lot.c[0] - fz * side;
        const cz = lot.c[1] + fx * side;
        const slots = [];
        for (const row of [-1, 1]) {
          for (let i = -4; i <= 4; i++) {
            const x = cx + fx * i * 3.3 - fz * row * 6.5;
            const z = cz + fz * i * 3.3 + fx * row * 6.5;
            if (!pointInRing(x, z, lot.a.p) || !clear(x, z)) continue;
            if (avoid.some((p) => Math.hypot(p.x - x, p.z - z) < 14)) continue;
            slots.push({ x, z, heading: h + (row > 0 ? -Math.PI / 2 : Math.PI / 2) });
          }
        }
        if (slots.length < 9 || !pointInRing(cx, cz, lot.a.p) || !clear(cx, cz) || avoid.some((p) => Math.hypot(p.x - cx, p.z - cz) < 10)) continue;
        used.add(lot.a);
        out.push({ id: `meet:${town.id}:${out.length}`, kind: 'meet', name: `Bilträff vid ${sayName(shop.n)}`, shop: sayName(shop.n), x: cx, z: cz, sx: cx, sz: cz, heading: h, road: null, services: ['meetShow'], always: true, slots });
        break;
      }
      if (used.has(lot.a)) break;
    }
    if (out.length >= 6) break;
    // (One meet a shop's name: two Lidl are one too many.)
  }
  return out;
}

/** The evening's place: another one each day, in turn. */
export const meetSpot = (spots, day) => (spots.length ? spots[((day % spots.length) + spots.length) % spots.length] : null);

/** The cars standing at a meet: [{ id, model, color, x, z, heading, rival: true, score }], one a slot, the ring left clear. */
export function meetCars(spot, townId, day) {
  const rivals = meetRivals(townId, day);
  // The slots in an order of the day's own, so the gaps move about.
  const order = spot.slots.map((s, i) => [((i * 7919 + day * 104729) % 1000) + i / 1000, s]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
  return rivals.slice(0, order.length).map((r, i) => ({ id: `meet${i}`, model: r.model, color: r.color, x: order[i].x, z: order[i].z, heading: order[i].heading, rival: true, score: r.score }));
}

/** The world with the meet's cars standing in it: each is in the way (two circles along it). */
export function withMeet(world, getCars) {
  return {
    ...world,
    collide(x, z, r) {
      let a = world.collide(x, z, r);
      for (const c of getCars()) {
        if (Math.abs(c.x - a.x) > 6 || Math.abs(c.z - a.z) > 6) continue;
        for (const e of [-1.1, 1.1]) {
          const px = c.x + Math.sin(c.heading) * e;
          const pz = c.z - Math.cos(c.heading) * e;
          const dx = a.x - px;
          const dz = a.z - pz;
          const d = Math.hypot(dx, dz);
          const min = r + 0.95;
          if (d >= min) continue;
          const nx = d > 1e-6 ? dx / d : 1;
          const nz = d > 1e-6 ? dz / d : 0;
          a = { x: px + nx * min, z: pz + nz * min, hit: true, nx, nz };
        }
      }
      return a;
    },
  };
}
