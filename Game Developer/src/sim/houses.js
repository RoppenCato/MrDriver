// The houses (step 11 of the plan): real homes with their address, a few in each town for sale, priced by their size,
// their floors and how near the centre they stand. A house bought is a start spot, two garage places and a little
// rent a day (the rules). Pure and seeded: every phone has the same houses for sale.

import { housePrice } from '../data/economy.js';
import { signedArea } from './geom.js';
import { unit } from './rand.js';

// A street with one house always for sale (Robin, 2026-11-04: his brother lives on Östra Promenaden in Norrköping;
// "buy houses at different places so you can start from your houses"). The family's own home is never for sale and
// never marked (assumption 5 of the plan).
export const FEATURED_STREETS = { norrkoping: ['Östra Promenaden'] };
const NEVER_FOR_SALE = { norrkoping: ['Östra Promenaden 37'] };

/**
 * The houses of a town for sale, as places: { id, kind: 'house', name (the address), b, x, z, sx, sz, heading,
 * road, area, floors, price, always, services }. `homes` from jobs.js `homesOf`. Up to n, 140 m apart or more,
 * one on each featured street first.
 */
export function housesFor(town, homes, n = 14) {
  const never = new Set(NEVER_FOR_SALE[town.id] || []);
  // The flat he rents from the start is not for sale.
  const rental = starterHome(town, homes);
  if (rental) never.add(rental.name);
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
  for (const street of FEATURED_STREETS[town.id] || []) {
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

// Where a new player lives (Robin, 2026-11-20: "You should start with a small home (apartment) on lindövägen. Its a
// rental ... Your parking spot is some public one closeby on the street"): the street, by town. The rent comes with
// the clock and the week (group 5 of his list); until then the flat is simply his.
export const START_STREET = { norrkoping: 'Lindövägen' };

/**
 * The flat a player rents from the start: on the town's start street, in a block of flats (three floors or more)
 * when there is one, the lowest number of them, so it is the same on every phone. A place of kind 'myhouse' with
 * `rented`; its spot is on the street by the house (his parking). Null in a town with no start street.
 */
export function starterHome(town, homes) {
  const street = START_STREET[town.id];
  if (!street) return null;
  const number = (h) => Number((h.name.match(/(\d+)\s*\w?$/) || [0, 1e9])[1]);
  const on = homes.filter((h) => h.name.startsWith(`${street} `) && !(NEVER_FOR_SALE[town.id] || []).includes(h.name));
  if (!on.length) return null;
  const blocks = on.filter((h) => town.buildings[h.b].h >= 9);
  const h = (blocks.length ? blocks : on).sort((a, b) => number(a) - number(b) || a.b - b.b)[0];
  return { id: `rental:${town.id}`, kind: 'myhouse', name: h.name, b: h.b, x: h.x, z: h.z, sx: h.sx, sz: h.sz, heading: h.heading, road: h.road, always: true, services: ['sleep', 'cars', 'homeGarage', 'blocket', 'rent'], home: true, rented: true, flat: true };
}

/** A house the player owns, as a place: kind 'myhouse', start here and switch cars. */
export function ownedPlace(house, saved, isHome) {
  return { ...house, kind: 'myhouse', price: saved.price, always: true, services: ['sleep', 'setHome', 'cars', 'homeGarage', 'blocket', 'endRental'], home: isHome };
}
