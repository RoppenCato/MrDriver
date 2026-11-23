// The jobs while playing (step 8 of the plan): the board's offers, the job that runs (go to the pickup, stop in its
// ring, the load gets in, drive to the drop-off against the clock, stop in its ring), the street races (go to the
// start, a countdown, the checkpoints in order, the ghost of your best run), and the pay through the rules. What a
// job is and how many stars it earns is pure (src/sim/jobs.js); this is the part with a clock and a screen.
import { fastFor, FAST_SHARE, FAST_BONUS } from '../sim/jobs.js';
import { makeJob, makeBoard, starsFor, tipFor, raceStars, raceStart, JOB_KINDS, RACE, TOUR_KINDS, tourOf, makeTour } from '../sim/jobs.js';
import { jobPay, jobXp } from '../data/economy.js';
import { CAR_BY_ID } from '../data/cars.js';
import { createRivals } from '../sim/rivals.js';
import { clock } from '../ui/jobs.js';

const GHOSTS = 'mrdriver.ghosts';

function loadGhosts() {
  try {
    return JSON.parse(localStorage.getItem(GHOSTS) || '{}') || {};
  } catch {
    return {};
  }
}
function saveGhost(id, ghost) {
  try {
    const all = loadGhosts();
    all[id] = ghost;
    localStorage.setItem(GHOSTS, JSON.stringify(all));
  } catch {
    // No room: the run is still the best in the rules; only its ghost is lost.
  }
}

/**
 * deps: { session, status, ui (src/ui/jobs.js), ghost (src/view/ghost.js), town () → { graph, places, homes, races },
 * car () → the car, carY () → its height, time () → seconds played, navigate (target, opts) → bool, showRoute (route,
 * target), clearNav (), pause (bool), borrow (modelId), giveBack () }.
 */
export function createJobs(deps) {
  const { session, status, ui, ghost } = deps;
  const beep = (name) => deps.sound && deps.sound.ui(name);
  let seed = Math.floor(Date.now() / 1000) % 100000;
  let board = [];
  let boardAt = -999;
  let boardNear = null;
  let active = null;
  let lastUsed = { id: null, at: -99 };
  let borrowed = false;

  const level = () => session.state.level;
  const onRide = () => !!CAR_BY_ID[session.car.model].ride;
  const ctx = () => {
    const t = deps.town();
    const car = deps.car();
    return { graph: t.graph, places: t.places, homes: t.homes, parks: t.parks || [], level: level(), near: { x: car.x, z: car.z } };
  };
  const spotOf = (s) => ({ x: s.sx, z: s.sz, name: s.name || null });
  const stoppedAt = (x, z, r = 5.5) => {
    const car = deps.car();
    return Math.hypot(car.x - x, car.z - z) < r && Math.abs(car.speed) < 1.4;
  };
  const use = (id) => {
    lastUsed = { id, at: deps.time() };
  };

  function refreshBoard(force = false) {
    const car = deps.car();
    const moved = boardNear ? Math.hypot(car.x - boardNear.x, car.z - boardNear.z) : Infinity;
    if (!force && board.length && deps.time() - boardAt < 90 && moved < 400) return board;
    seed++;
    board = makeBoard(ctx(), seed, 3);
    // On a bicycle, a board or a moped he carries parcels, food and medicine; a fare and a customer's car need a car.
    if (onRide()) board = board.filter((j) => ['delivery', 'food', 'pharmacy'].includes(j.kind));
    for (const j of board) j.pay = jobPay(j.kind, j.km, level(), 2) * (j.kind === 'taxi' && CAR_BY_ID[session.car.model].cls === 'limo' ? 2 : 1);
    // A vehicle with a job of its own: the bus drives the sights and nothing else, the mower mows and nothing
    // else, the ice-cream van sells ice-cream first of all.
    const tk = tourOf(session.car.model);
    if (tk) {
      const tours = [makeTour(tk, ctx(), seed), makeTour(tk, ctx(), seed + 7919)].filter(Boolean).filter((t, i, all) => i === 0 || t.from.id !== all[0].from.id);
      for (const t of tours) t.pay = jobPay(t.kind, t.km, level(), 3);
      board = tk === 'ice' ? [...tours, ...board].slice(0, 4) : tours;
    }
    boardAt = deps.time();
    boardNear = { x: car.x, z: car.z };
    return board;
  }

  function begin(job, { here = false } = {}) {
    if (active) cancel(true);
    if (job.tour) {
      active = { type: 'tour', tour: job, i: 0, hits: 0, t0: deps.time(), mown: 0, waitUntil: 0, at: false };
      board = board.filter((j) => j !== job);
      deps.navigate(spotOf(job.stops[0]), { quiet: false, onArrive: () => {} });
      return;
    }
    // On something slow (a bicycle, a board, a mower) the time is longer by as much as it is slower than 60 km/h,
    // so the bonus for half the time can be had on it too (mine).
    const top = (CAR_BY_ID[session.car.model].stats || {}).top || 100;
    if (!job.stretched && top < 60) {
      job.limit = Math.round((job.limit * Math.min(2.5, 60 / top)) / 5) * 5;
      job.stretched = true;
    }
    active = { type: 'job', job, phase: 'toPickup', hits: 0, t0: 0 };
    board = board.filter((j) => j !== job);
    if (here) pickup();
    else if (!deps.navigate(spotOf(job.from), { quiet: false, onArrive: () => {} })) {
      status.toast('Hittar ingen väg dit.', 'warn');
      active = null;
    }
  }

  function pickup() {
    const j = active.job;
    use(j.from.id);
    active.phase = 'loading';
    active.loadUntil = deps.time() + 1.1;
    beep('pickup');
    const K = JOB_KINDS[j.kind];
    if (j.kind === 'taxi') status.toast(`${j.who} kliver in. Kör till ${j.to.name}!`, 'level', 3000);
    else if (j.kind === 'cardelivery') {
      deps.borrow(j.model);
      borrowed = true;
      status.toast(`Kundens ${CAR_BY_ID[j.model].name}. Kör den till kunden!`, 'level', 3200);
    } else if (j.kind === 'food') status.toast('Maten är varm. Kör fort!', 'level', 2600);
    else if (j.kind === 'pharmacy') status.toast('Medicinen är i bilen. Kör!', 'level', 2600);
    else status.toast(`${K.name}: lasten är i bilen.`, 'level', 2600);
  }

  function finishJob(seconds) {
    const j = active.job;
    const hits = active.hits;
    use(j.to.id);
    const condition = borrowed ? 1 : session.car.condition;
    const stars = starsFor(j, seconds, hits, condition);
    const fast = fastFor(j, seconds);
    const fare = Math.round((jobPay(j.kind, j.km, level(), stars) * (fast ? 1 + FAST_BONUS : 1)) / 10) * 10;
    const tip = tipFor(j, stars, hits, fare);
    const r = session.act({ t: 'jobDone', kind: j.kind, km: j.km, stars, tip, hits, fast });
    const paid = r.events.find((e) => e.t === 'jobPaid');
    if (borrowed) {
      deps.giveBack();
      borrowed = false;
    }
    const K = JOB_KINDS[j.kind];
    const title = fast ? 'Blixtsnabbt!' : stars === 3 ? 'Perfekt!' : stars === 2 ? 'Bra kört!' : stars === 1 ? 'Framme till slut' : 'Sent, men framme';
    let note = null;
    if (j.kind === 'cardelivery') note = 'Kunden tar över sin bil. Din egen står här.';
    active = null;
    deps.clearNav();
    ui.hideCard();
    board = [];
    if (!session.state.flags.tutorialDone) session.act({ t: 'tutorialDone' });
    deps.pause(true);
    beep(fast ? 'bonus' : 'jobDone');
    ui.showDone({ icon: K.icon, title, stars, amount: paid ? paid.amount : fare + tip, tip, xp: jobXp(j.km, stars), seconds, limit: j.limit, hits, note, fast });
  }

  /** A tour done: all its stops made, or its lawn mown. Paid as a job of its kind, three stars. */
  function finishTour() {
    const tour = active.tour;
    const K = TOUR_KINDS[tour.kind];
    const hits = active.hits;
    const seconds = deps.time() - active.t0;
    const r = session.act({ t: 'jobDone', kind: tour.kind, km: tour.km, stars: 3, hits });
    const paid = r.events.find((e) => e.t === 'jobPaid');
    active = null;
    deps.clearNav();
    ui.hideCard();
    board = [];
    deps.pause(true);
    beep('jobDone');
    ui.showDone({ icon: K.icon, title: tour.kind === 'mow' ? 'Gräset är klippt!' : tour.kind === 'ice' ? 'Glassen är slut!' : 'Turen är klar!', stars: 3, amount: paid ? paid.amount : 0, tip: 0, xp: jobXp(tour.km, 3), seconds, limit: Math.max(tour.limit, seconds + 1), hits, note: null });
  }

  // A race against others is over: the streets fill again.
  function endRivals() {
    if (active && active.rivals) {
      if (deps.setRivals) deps.setRivals(null);
      if (deps.clearStreets) deps.clearStreets(false);
      active.rivals = null;
    }
  }

  /**
   * A race in one of three kinds (Robin, 2026-11-20: "against the clock, against one car, against five"): 'clock'
   * (the par time and his own ghost), 'duel' (one other car), 'pack' (five). For the last two the streets are
   * cleared of traffic and people from the line-up to the finish.
   */
  function startRace(race, mode = 'clock') {
    if (active) cancel(true);
    active = { type: 'race', race, mode, phase: 'toStart', hits: 0 };
    const s = race.checkpoints[0];
    deps.navigate({ x: s.x, z: s.z, name: `Start: ${race.name}` }, { onArrive: () => {} });
  }

  function finishRace(seconds) {
    const race = active.race;
    const mode = active.mode;
    const km = Math.round(race.length / 100) / 10;
    if (active.rivals) {
      // Against others the place is what counts: first is three stars; in a duel the loser still gets one.
      const place = active.rivals.finish();
      const n = active.rivals.cars.length + 1;
      const stars = mode === 'duel' ? (place === 1 ? 3 : 1) : Math.max(0, 4 - place);
      const r = session.act({ t: 'jobDone', kind: 'race', mode, km, stars, hits: active.hits });
      const paid = r.events.find((e) => e.t === 'jobPaid');
      const hits = active.hits;
      endRivals();
      active = null;
      deps.clearNav();
      ui.hideCard();
      deps.pause(true);
      beep('jobDone');
      const names = ['Seger!', 'Tvåa', 'Trea', 'Fyra', 'Femma', 'Sist'];
      ui.showDone({ icon: RACE.icon, title: `${race.name}: ${names[Math.min(place, names.length) - 1]}`, stars, amount: paid ? paid.amount : 0, tip: 0, xp: jobXp(km, stars), seconds, limit: null, hits, best: `Plats ${place} av ${n}${mode === 'duel' ? (place === 1 ? ' · du vann duellen' : ' · den andra bilen var före') : ''}` });
      return;
    }
    const stars = raceStars(race, seconds);
    const before = session.state.stats.races[race.id];
    const r = session.act({ t: 'jobDone', kind: 'race', mode: 'clock', km, stars, raceId: race.id, seconds: Math.round(seconds * 10) / 10, hits: active.hits });
    const paid = r.events.find((e) => e.t === 'jobPaid');
    const best = r.events.some((e) => e.t === 'newBest');
    if (best) saveGhost(race.id, { t: seconds, model: deps.modelId(), track: active.track });
    const hits = active.hits;
    ghost.hide();
    active = null;
    deps.clearNav();
    ui.hideCard();
    deps.pause(true);
    beep('jobDone');
    ui.showDone({
      icon: RACE.icon,
      title: race.name,
      stars,
      amount: paid ? paid.amount : 0,
      tip: 0,
      xp: jobXp(km, stars),
      seconds,
      limit: race.par,
      hits,
      best: best ? (before ? `Nytt rekord! Förra: ${clock(before)}` : 'Ditt första lopp här: nu har du en spökbil att slå') : `Ditt rekord: ${clock(before)}`,
    });
  }

  function cancel(quiet = false) {
    if (!active) return;
    if (borrowed) {
      deps.giveBack();
      borrowed = false;
    }
    ghost.hide();
    ui.countdown('');
    endRivals();
    active = null;
    deps.clearNav();
    ui.hideCard();
    if (!quiet) status.toast('Uppdraget avbrutet.', 'warn', 2200);
  }

  function update(dt) {
    if (!active) return;
    const t = deps.time();
    const car = deps.car();
    if (active.type === 'job') {
      const j = active.job;
      const K = JOB_KINDS[j.kind];
      if (active.phase === 'toPickup') {
        ui.card(K.icon, j.kind === 'taxi' ? `Hämta ${j.who}` : j.kind === 'cardelivery' ? 'Hämta kundens bil' : 'Hämta lasten', `vid ${j.from.name}`, null, false);
        if (stoppedAt(j.from.sx, j.from.sz)) pickup();
      } else if (active.phase === 'loading') {
        if (t >= active.loadUntil) {
          active.phase = 'toDrop';
          active.t0 = t;
          deps.navigate(spotOf(j.to), { quiet: true, onArrive: () => {} });
        }
      } else if (active.phase === 'toDrop') {
        const el = t - active.t0;
        const who = j.kind === 'taxi' ? `${j.who} till` : j.kind === 'food' ? 'Maten till' : j.kind === 'cardelivery' ? 'Bilen till' : 'Till';
        // The bonus's own clock while it can still be had, then the time that is left.
        const bonusLeft = j.limit * FAST_SHARE - el;
        ui.card(K.icon, `${who} ${j.to.name}`, el > j.limit ? 'Sen! Kör ändå fram' : bonusLeft > 0 ? `⚡ Bonus +${Math.round(FAST_BONUS * 100)} % om du hinner` : 'Bonusen gick, men du hinner', bonusLeft > 0 ? bonusLeft : j.limit - el, el > j.limit);
        if (stoppedAt(j.to.sx, j.to.sz)) finishJob(el);
      }
      return;
    }
    if (active.type === 'tour') {
      const tour = active.tour;
      const K = TOUR_KINDS[tour.kind];
      const s = tour.stops[active.i];
      if (tour.kind === 'mow') {
        // To the park, then onto its grass: every metre driven on the grass there is a metre mown.
        const inPark = Math.hypot(car.x - tour.park.x, car.z - tour.park.z) < 160;
        if (!active.at) {
          ui.card(K.icon, K.name, `Kör till ${s.name}`, null, false);
          if (inPark && !car.onRoad) {
            active.at = true;
            deps.clearNav();
            status.toast('Kör runt på gräset tills allt är klippt.', 'level', 3200);
          }
        } else {
          if (inPark && !car.onRoad) active.mown += Math.abs(car.speed) * dt;
          ui.card(K.icon, K.name, inPark ? `${Math.max(0, Math.round(tour.metres - active.mown))} m gräs kvar` : 'Tillbaka till parken!', null, !inPark);
          if (active.mown >= tour.metres) finishTour();
        }
        return;
      }
      const n = tour.stops.length;
      if (active.waitUntil) {
        ui.card(K.icon, `${K.stopWord} ${active.i + 1} av ${n}`, K.arrive, null, false);
        if (t >= active.waitUntil) {
          active.waitUntil = 0;
          active.i++;
          if (active.i >= n) finishTour();
          else deps.navigate(spotOf(tour.stops[active.i]), { quiet: true, onArrive: () => {} });
        }
      } else {
        ui.card(K.icon, `${K.stopWord} ${active.i + 1} av ${n}`, `vid ${s.name}`, null, false);
        if (stoppedAt(s.sx, s.sz, 7)) {
          active.waitUntil = t + K.wait;
          beep('pickup');
        }
      }
      return;
    }
    // A race.
    const race = active.race;
    const cps = race.checkpoints;
    if (active.phase === 'toStart') {
      ui.card(RACE.icon, race.name, 'Kör till starten och stanna i ringen', null, false);
      if (stoppedAt(cps[0].x, cps[0].z, 7)) {
        // The screen goes black, the car is put on the line facing along the course, and it comes back for the
        // countdown: he may have driven into the ring from any side.
        active.phase = 'lineup';
        active.until = t + 0.45;
        active.placed = false;
        deps.clearNav();
        if (deps.fade) deps.fade(true);
      }
    } else if (active.phase === 'lineup') {
      ui.card(RACE.icon, race.name, 'Gör dig redo…', null, false);
      if (t >= active.until && !active.placed) {
        active.placed = true;
        if (deps.place) deps.place(raceStart(race));
        // The other cars on the grid ahead of him, and the streets cleared for the race.
        if (active.mode !== 'clock') {
          if (deps.clearStreets) deps.clearStreets(true);
          active.rivals = createRivals(race, { mode: active.mode, seed: ++seed, level: level() });
          if (deps.setRivals) deps.setRivals(active.rivals);
        }
        if (deps.fade) deps.fade(false);
        active.phase = 'countdown';
        active.until = t + 3.4;
      }
    } else if (active.phase === 'countdown') {
      const left = active.until - t;
      const n = left > 0 ? Math.min(3, Math.ceil(left)) : 0;
      if (n && n !== active.lastCount) {
        active.lastCount = n;
        beep('countdown');
      }
      ui.countdown(left > 0 ? String(n) : '');
      ui.card(RACE.icon, race.name, 'Gör dig redo…', null, false);
      if (left <= 0) {
        active.phase = 'racing';
        active.t0 = t;
        active.cp = 1;
        active.track = [];
        active.nextRec = 0;
        active.goUntil = t + 0.8;
        ui.countdown('KÖR!');
        beep('go');
        deps.showRoute(race.route, { x: cps[0].x, z: cps[0].z, name: race.name });
        const g = active.mode === 'clock' ? loadGhosts()[race.id] : null;
        active.ghost = g && g.track && g.track.length ? g : null;
        if (active.ghost) ghost.show(CAR_BY_ID[active.ghost.model] || CAR_BY_ID.up);
      }
    } else if (active.phase === 'racing') {
      const el = t - active.t0;
      if (active.goUntil && t > active.goUntil) {
        ui.countdown('');
        active.goUntil = 0;
      }
      // The run, ten times a second, for its ghost.
      if (el >= active.nextRec) {
        active.track.push(Math.round(car.x * 10) / 10, Math.round(deps.carY() * 10) / 10, Math.round(car.z * 10) / 10, Math.round(car.heading * 100) / 100);
        active.nextRec += 0.1;
      }
      if (active.ghost) {
        const tr = active.ghost.track;
        const n = tr.length / 4;
        const f = Math.min(n - 1, el * 10);
        const i = Math.floor(f);
        const k = Math.min(n - 1, i + 1);
        const a = f - i;
        let dh = tr[k * 4 + 3] - tr[i * 4 + 3];
        while (dh > Math.PI) dh -= Math.PI * 2;
        while (dh < -Math.PI) dh += Math.PI * 2;
        ghost.place(tr[i * 4] + (tr[k * 4] - tr[i * 4]) * a, tr[i * 4 + 1] + (tr[k * 4 + 1] - tr[i * 4 + 1]) * a, tr[i * 4 + 2] + (tr[k * 4 + 2] - tr[i * 4 + 2]) * a, tr[i * 4 + 3] + dh * a);
      }
      const n = cps.length;
      if (active.rivals) {
        active.rivals.step(dt, car);
        const place = active.rivals.place();
        ui.card(RACE.icon, `Plats ${place} av ${active.rivals.cars.length + 1}`, active.cp < n ? `Kontroll ${active.cp} av ${n}` : 'Mot mål!', el, false);
      } else ui.card(RACE.icon, race.name, active.cp < n ? `Kontroll ${active.cp} av ${n}` : 'Mot mål!', el, el > race.par);
      const next = cps[active.cp % n];
      if (Math.hypot(car.x - next.x, car.z - next.z) < 12) {
        active.cp++;
        beep('checkpoint');
        if (active.cp > n) finishRace(el);
        else status.toast(active.cp === n ? 'Sista kontrollen! Mot mål!' : `Kontroll ${active.cp - 1} av ${n}`, 'level', 1300);
      }
    }
  }

  return {
    update,
    refreshBoard,
    begin,
    startRace,
    cancel,
    /** Starts a job of a kind at a place the car is stopped at (a panel's door): picked up at once. */
    startHere(kind, place) {
      if (onRide() && (kind === 'taxi' || kind === 'cardelivery')) {
        status.toast('Till det behöver du en bil. Byt hemma.', 'warn', 3000);
        return false;
      }
      const job = makeJob(kind, ctx(), `${++seed}:here`, place);
      if (!job) {
        status.toast('Inget uppdrag härifrån just nu.', 'warn');
        return false;
      }
      begin(job, { here: true });
      return true;
    },
    /** The guided first fare: a taxi job from near the car. */
    firstFare() {
      const job = makeJob('taxi', ctx(), 'first');
      if (job) begin(job);
      return job;
    },
    /** The rings a job wants drawn: its pickup or drop-off, or the race's start or next checkpoint. */
    spots() {
      if (!active) return null;
      if (active.type === 'tour') {
        const s = active.tour.kind === 'mow' ? null : active.tour.stops[active.i];
        return s && !s.always ? [{ id: `tour:${active.i}`, kind: 'home', sx: s.sx, sz: s.sz, road: null, scale: 1.6 }] : null;
      }
      if (active.type === 'job') {
        const s = active.phase === 'toPickup' ? active.job.from : active.phase === 'toDrop' ? active.job.to : null;
        return s && !s.always ? [s] : null;
      }
      const cps = active.race.checkpoints;
      if (active.phase === 'toStart' || active.phase === 'lineup' || active.phase === 'countdown') return [{ id: 'race:start', kind: 'race', sx: cps[0].x, sz: cps[0].z, road: null, scale: 1.8 }];
      if (active.phase === 'racing') {
        const c = cps[active.cp % cps.length];
        return [{ id: `race:${active.cp}`, kind: 'race', sx: c.x, sz: c.z, road: null, scale: 2.4 }];
      }
      return null;
    },
    /** True when the place's panel must stay shut: the job uses this spot, or just did. */
    claims(place) {
      if (lastUsed.id === place.id && deps.time() - lastUsed.at < 6) return true;
      // A tour's stop at a sight is the tour's: no panel in the way of the passengers.
      if (active && active.type === 'tour') return active.tour.stops.some((s) => s.id === place.id);
      if (!active || active.type !== 'job') return false;
      return (active.phase === 'toPickup' && active.job.from.id === place.id) || (active.phase === 'toDrop' && active.job.to.id === place.id);
    },
    /** A hit while a job runs: counted (a customer's car takes it, not the player's). */
    hit() {
      if (active && (active.phase === 'toDrop' || active.phase === 'racing' || active.type === 'tour')) active.hits++;
    },
    /** The car must stand still (the race's countdown). */
    get holdCar() {
      return !!active && active.type === 'race' && (active.phase === 'countdown' || active.phase === 'lineup');
    },
    get borrowed() {
      return borrowed;
    },
    get active() {
      return active;
    },
    get best() {
      return session.state.stats.races;
    },
    get board() {
      return board;
    },
  };
}
