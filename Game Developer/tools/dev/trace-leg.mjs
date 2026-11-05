// Traces the test driver on one leg, for finding why the bot gets stuck: node tools/dev/trace-leg.mjs knivsta x0 z0 x1 z1
import { loadTown } from '../bot.mjs';
import { buildWorld } from '../../src/sim/world.js';
import { buildRoadGraph, route, routeTurns } from '../../src/sim/roads.js';
import { newCar, stepCar, CAR, bodyOf } from '../../src/sim/car.js';
import { drive, newDriver } from '../../src/sim/autopilot.js';
import { CAR_BY_ID, physicsOf } from '../../src/data/cars.js';

const [id, x0, z0, x1, z1, h0 = 0] = process.argv.slice(2);
const town = loadTown(id);
const world = buildWorld(town);
const graph = buildRoadGraph(town.roads);
const P = physicsOf(CAR_BY_ID.up, {}, CAR);
let car = newCar({ x: Number(x0), z: Number(z0), heading: Number(h0) });
const r = route(graph, car, { x: Number(x1), z: Number(z1) });
console.log(`route ${Math.round(r.length)} m, ${r.points.length / 2} points, wrongWay ${r.wrongWay}`);
const turns = routeTurns(r);
const d = newDriver();
for (let i = 0; i < 60 * 90; i++) {
  const out = drive(d, car, r, turns, 1 / 60, 40);
  car = stepCar(car, out.input, 1 / 60, world, P);
  if (i % 60 === 0) {
    const c = world.collide(car.x, car.z, bodyOf(P).r);
    console.log(`${(i / 60).toFixed(0)}s (${car.x.toFixed(1)}, ${car.z.toFixed(1)}) v ${car.speed.toFixed(1)} along ${out.along.toFixed(0)} left ${out.left.toFixed(0)} off ${out.off.toFixed(1)} in ${JSON.stringify(out.input)} onRoad ${car.onRoad} hit ${c.hit}`);
  }
  if (out.left < 2 && Math.abs(car.speed) < 0.5) break;
}
