// The houses (step 11 of the plan): real homes with their address, a few in each town for sale, priced by their size,
// their floors and how near the centre they stand. A house bought is a start spot, two garage places and a little
// rent a day (the rules). Pure and seeded: every phone has the same houses for sale.

import { housePrice } from '../data/economy.js';
import { signedArea } from './geom.js';
import { unit } from './rand.js';

// A street with one house always for sale (Robin, 2026-11-04: his brother lives on a street in one of the towns;
// "buy houses at different places so you can start from your houses"), and an address that is never for sale and
// never marked (the family's own home: assumption 5 of the plan). Which streets and addresses is the map's own
// business: its `rules` (docs/map-format.md), never this file's.
export const featuredStreets = (town) => (town.rules && town.rules.featuredStreets) || [];
const neverForSale = (town) => (town.rules && town.rules.neverForSale) || [];

/**
 * The houses of a town for sale, as places: { id, kind: 'house', name (the address), b, x, z, sx, sz, heading,
 * road, area, floors, price, always, services }. `homes` from jobs.js `homesOf`. Up to n, 140 m apart or more,
 * one on each featured street first.
 */
export function housesFor(town, homes, n = 14) {
  const never = new Set(neverForSale(town));
  const candidates = homes
    .filter((h) => !never.has(h.name))
    .map((h) => {
      const b = town.buildings[h.b];
      const area = Math.abs(signedArea(b.p));
      const floors = Math.max(1, Math.round(b.h / 3.2));
      return { h, area, floors };
    })
    .filter((c) => c.area >= 70 && c.area <= 1500);
  const out = [];
  const add = (c) => {
    const { h, area, floors } = c;
    // A block of flats (three floors or more, or a big footprint) sells one flat in it, a home of 70 to 120 m².
    const flat = floors >= 3 || area > 400;
    const size = flat ? 70 + Math.round(unit(`flat:${h.b}`) * 50) : area;
    const price = housePrice(size, Math.hypot(h.x, h.z), flat ? 1 : floors);
    out.push({ id: `house:${town.id}:${h.b}`, kind: 'house', name: h.name, b: h.b, x: h.x, z: h.z, sx: h.sx, sz: h.sz, heading: h.heading, road: h.road, area: Math.round(size), floors, flat, price, always: true, services: ['buyHouse'] });
  };
  for (const street of featuredStreets(town)) {
    const on = candidates.filter((c) => c.h.name.startsWith(`${street} `));
    on.sort((a, b) => unit(`${town.id}:${a.h.b}`) - unit(`${town.id}:${b.h.b}`));
    if (on.length) add(on[0]);
  }
  const rest = candidates.slice().sort((a, b) => unit(`house:${town.id}:${a.h.b}`) - unit(`house:${town.id}:${b.h.b}`));
  for (const c of rest) {
    if (out.length >= n) break;
    if (out.some((o) => Math.hypot(o.x - c.h.x, o.z - c.h.z) < 140)) continue;
    add(c);
  }
  return out;
}

/** A house the player owns, as a place: kind 'myhouse', start here and switch cars. */
export function ownedPlace(house, saved, isHome) {
  return { ...house, kind: 'myhouse', price: saved.price, always: true, services: ['setHome', 'cars'], home: isHome };
}
