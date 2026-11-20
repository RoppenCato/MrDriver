// The traffic lights (Robin, 2026-11-20: "traffic lights"): where the map has one at a junction, the junction gets
// lights, a post at the stop line of every street into it, and a clock: the streets along one line go while the
// streets across it wait, then the other way round. The traffic obeys them (sim/traffic.js); the view lights the
// lamps. Pure: the state is a function of the time, nothing is stored.
const GREEN = 10; // seconds; mine until Robin has waited at one
const AMBER = 2;
const ALLRED = 1.5;
const HALF = GREEN + AMBER + ALLRED;
export const CYCLE = HALF * 2;
export const STOP_LINE = 9; // metres before the junction's middle

/**
 * `town.spots` of kind 'signal', the road graph. Returns { poles: [{ x, z, rot, node, e, group }], nodes: Map(node →
 * { groups: Map(edge → 0 | 1), offset }), stateOf(node, edge, t) → 'g' | 'a' | 'r' | null, poleState(pole, t) }.
 * `free(x, z)`: where a post may stand (the world's: not on a road, not in a house); a post with no such spot near
 * its stop line is left out, the light still counts.
 */
export function buildSignals(town, graph, free = null) {
  const nodes = new Map();
  const walk = (e) => e.road.k === 'street' || e.road.k === 'major';
  // The streets that meet at each junction.
  const at = new Map();
  for (const e of graph.edges) {
    if (!walk(e)) continue;
    for (const n of [e.a, e.b]) {
      if (!at.has(n)) at.set(n, []);
      if (!at.get(n).includes(e)) at.get(n).push(e);
    }
  }
  const junctions = [...at.entries()].filter(([, list]) => list.length >= 3).map(([n]) => graph.nodes[n]);
  /** The way an edge leaves a node: a unit vector, read 10 m out (a kink at the junction itself does not count). */
  const away = (e, n) => {
    const fromA = e.a === n;
    const p = e.pts;
    const x0 = fromA ? p[0] : p[p.length - 2];
    const z0 = fromA ? p[1] : p[p.length - 1];
    let x1 = x0;
    let z1 = z0;
    const m = p.length / 2;
    for (let i = 1; i < m; i++) {
      const j = fromA ? i : m - 1 - i;
      x1 = p[j * 2];
      z1 = p[j * 2 + 1];
      if (Math.hypot(x1 - x0, z1 - z0) >= 10) break;
    }
    const l = Math.hypot(x1 - x0, z1 - z0) || 1;
    return [(x1 - x0) / l, (z1 - z0) / l];
  };
  for (const s of town.spots || []) {
    if (s.k !== 'signal') continue;
    let best = null;
    let bestD = 28;
    for (const n of junctions) {
      const d = Math.hypot(n.x - s.x, n.z - s.z);
      if (d < bestD) {
        bestD = d;
        best = n;
      }
    }
    if (!best || nodes.has(best.id)) continue;
    const list = at.get(best.id).slice().sort((a, b) => a.id - b.id);
    const [rx, rz] = away(list[0], best.id);
    const groups = new Map();
    for (const e of list) {
      const [dx, dz] = away(e, best.id);
      groups.set(e.id, Math.abs(dx * rx + dz * rz) > 0.7071 ? 0 : 1);
    }
    if (![...groups.values()].includes(1)) continue; // every street along one line: nothing to take turns with
    nodes.set(best.id, { groups, offset: (best.id * 7.3) % CYCLE });
  }
  // A post at each street's stop line, on the right of the cars coming in, facing them.
  const poles = [];
  for (const [n, sig] of nodes) {
    const node = graph.nodes[n];
    for (const e of at.get(n)) {
      if (e.oneway && e.a === n) continue; // a one-way street leading away: nobody comes in on it
      const [dx, dz] = away(e, n);
      const back = Math.min(STOP_LINE, e.len * 0.45);
      // The cars come in along (-dx, -dz); their right is (dz, -dx).
      let x = 0;
      let z = 0;
      let ok = false;
      for (const [more, along] of [[0.8, 0], [2, 0], [0.8, 3], [2, 3], [3.5, 0], [3.5, 3]]) {
        const off = e.road.w / 2 + more;
        x = node.x + dx * (back + along) + dz * off;
        z = node.z + dz * (back + along) - dx * off;
        if (!free || free(x, z)) {
          ok = true;
          break;
        }
      }
      if (!ok) continue;
      poles.push({ x: Math.round(x * 10) / 10, z: Math.round(z * 10) / 10, rot: Math.atan2(dx, dz), node: n, e: e.id, group: sig.groups.get(e.id) });
    }
  }
  function groupState(sig, group, t) {
    let ph = (t + sig.offset) % CYCLE;
    if (group === 1) ph = (ph + HALF) % CYCLE;
    return ph < GREEN ? 'g' : ph < GREEN + AMBER ? 'a' : 'r';
  }
  return {
    poles,
    nodes,
    /** The light a car coming to `node` along `edge` sees at time t, or null where there are no lights. */
    stateOf(node, edge, t) {
      const sig = nodes.get(node);
      if (!sig || !sig.groups.has(edge)) return null;
      return groupState(sig, sig.groups.get(edge), t);
    },
    poleState: (pole, t) => groupState(nodes.get(pole.node), pole.group, t),
  };
}
