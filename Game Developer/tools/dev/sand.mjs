// How fast each vehicle goes on the road, on grass and on sand (km/h), and what slows it there (m/s²).
//   node tools/dev/sand.mjs            the ones that matter on a beach
//   node tools/dev/sand.mjs up buggy   these
import { CAR_BY_ID, physicsOf, defaultLook } from '../../src/data/cars.js';
import { CAR } from '../../src/sim/car.js';

const ids = process.argv.slice(2).length ? process.argv.slice(2) : ['up', 'golf', 'v70', 'c8', 'g63', 'cybertruck', 'monster', 'buggy', 'quad', 'jeep', 'trike', 'spyder', 'slingshot', 'cruiser', 'mtb'];
for (const id of ids) {
  const m = CAR_BY_ID[id];
  if (!m) continue;
  const P = physicsOf(m, m.ride ? {} : defaultLook(m), CAR);
  const k = (v) => String(Math.round(v * 3.6)).padStart(4);
  console.log(`${id.padEnd(11)} road${k(P.maxSpeed)}  grass${k(P.maxSpeed * P.offRoadFactor)}  sand${k(P.maxSpeed * P.sandFactor)} km/h   drag: grass ${P.offRoadDrag.toFixed(1)}, sand ${P.sandDrag.toFixed(1)}`);
}
