// The chase camera: behind and above the car, looking a little ahead of it, eased so a turn swings the view
// rather than snapping it. A phone held upright sits higher and further back to see more of the street. With
// speed the camera drops lower and the lens widens, so 90 km/h feels like 90 (Robin, 2026-11-04: "make it feel
// nicer"); in a corner it leans a touch. On a hill the camera rides the ground and never sinks into it.
import * as THREE from 'three';

const ROOF_GAP = 1.6; // metres the camera keeps under an open roof's underside, so the roof does not fill the view

export function createChase(camera) {
  const pos = new THREE.Vector3();
  const look = new THREE.Vector3();
  const want = new THREE.Vector3();
  let ready = false;
  let lean = 0;
  let pull = 1; // the share of its full distance the camera keeps: a house in the way pulls it in

  /**
   * How far out along the line from the car to the camera's full place the view is free of houses, as a share of
   * the line (0.25 to 1). Found to the centimetre (a coarse walk, then halving), so it changes evenly as the car or
   * the camera moves: in whole steps the camera jumped in and out along a house wall (Robin, 2026-11-20: "The
   * walking is a bit shaky with the camera").
   */
  function freeShare(car, carY, full, solidAt) {
    const blocked = (f) => {
      const top = solidAt(car.x + (full.x - car.x) * f, car.z + (full.z - car.z) * f);
      return top !== null && carY + 1.2 + (full.y - carY - 1.2) * f < top;
    };
    const N = 16;
    let hit = 0;
    for (let k = 1; k <= N; k++) {
      if (blocked(k / N)) {
        hit = k;
        break;
      }
    }
    if (!hit) return 1;
    let lo = (hit - 1) / N;
    let hi = hit / N;
    for (let i = 0; i < 6; i++) {
      const mid = (lo + hi) / 2;
      if (blocked(mid)) hi = mid;
      else lo = mid;
    }
    return Math.max(0.25, lo - 0.06);
  }

  let shakeAmp = 0;
  let shakeT = 0;
  /**
   * `foot`: the player walks ("På gatan"); the camera is nearer and lower, behind the way `car.heading` says (the
   * camera's own bearing then, not the walker's nose), and looks a little over his head.
   */
  function update(car, dt, portrait, heightAt = () => 0, ceilingAt = null, solidAt = null, foot = false) {
    const fx = Math.sin(car.heading);
    const fz = -Math.cos(car.heading);
    const sp = foot ? 0 : Math.min(1, Math.abs(car.speed) / 27);
    const dist = foot ? (portrait ? 7.2 : 6) : (portrait ? 11 : 9) + sp * 3.5;
    const height = foot ? (portrait ? 4.3 : 3.2) : (portrait ? 6.5 : 4.5) - sp * 1.6;
    const carY = heightAt(car.x, car.z);
    const wx = car.x - fx * dist;
    const wz = car.z - fz * dist;
    want.set(wx, Math.max(carY + height, heightAt(wx, wz) + 2.2), wz);
    // Under a canopy (or a carport) the camera stays under its roof, never inside the slab.
    const roof = ceilingAt && ceilingAt(wx, wz);
    if (roof && want.y > roof.under - ROOF_GAP && want.y < roof.top + 1.5) want.y = Math.max(carY + 1.6, roof.under - ROOF_GAP);
    // An open roof between the camera and the car (the car at a petrol station's pumps, the camera outside the
    // canopy): the camera comes down until it looks in under the roof's edge, never at its side or through its
    // slab (at St1 in Norrköping the red sign band filled the screen and hid the car).
    if (ceilingAt) {
      const over = ceilingAt(car.x, car.z);
      for (let k = 1; k <= 8; k++) {
        const f = k / 8;
        const r = ceilingAt(car.x + (wx - car.x) * f, car.z + (wz - car.z) * f);
        if (!r) continue;
        const sy = carY + 1.2 + (want.y - carY - 1.2) * f;
        // The sight line is in the slab here, or over it with the car under the same roof.
        if (sy > r.under - ROOF_GAP && (sy < r.top + 0.3 || over === r)) want.y = Math.min(want.y, Math.max(carY + 1.6, carY + 1.2 + (r.under - ROOF_GAP - carY - 1.2) / f));
      }
    }
    // A building between the car and the camera (backed up to a wall, a narrow yard, a walk along a house): the
    // camera comes in front of it, closer and a little higher, never inside the house. The place it wants comes in
    // fast and goes back out slowly, so a wall that is in the way one moment and not the next does not pump it in
    // and out.
    if (solidAt) {
      const free = freeShare(car, carY, want, solidAt);
      pull += (free - pull) * (ready ? 1 - Math.exp(-dt * (free < pull ? 10 : 1.6)) : 1);
      // Pulled in, it goes higher: behind a walker with his back to a wall it looks down on him, not over his head.
      if (pull < 0.999) want.set(car.x + (want.x - car.x) * pull, Math.max(carY + Math.min(2.6, want.y - carY), carY + (want.y - carY) * pull + (1 - pull) * (foot ? 3.4 : 1.6)), car.z + (want.z - car.z) * pull);
    } else pull = 1;
    pos.lerp(want, ready ? 1 - Math.exp(-dt * 4.5) : 1);
    // And where it is now is never behind a wall: it slides in along its own line to the wall's near side (no
    // jump: the wall's place on the line moves evenly as the camera does). Never nearer than a quarter of its full
    // distance: with his back to a wall the camera is in the wall and sees him through it, from above.
    if (solidAt) {
      const len = Math.hypot(pos.x - car.x, pos.z - car.z);
      const f = Math.max(freeShare(car, carY, pos, solidAt), Math.min(1, (dist * 0.25) / Math.max(0.01, len)));
      if (f < 1) pos.set(car.x + (pos.x - car.x) * f, pos.y, car.z + (pos.z - car.z) * f);
    }
    // On foot it looks a little ahead of him; pulled in close it looks at him.
    const close = Math.min(1, (1 - pull) / 0.75);
    const reach = foot ? 3 - 2.6 * close : 6 + sp * 6;
    const lx = car.x + fx * reach;
    const lz = car.z + fz * reach;
    want.set(lx, (foot ? carY : heightAt(lx, lz)) + (foot ? 1.5 - 0.3 * close : 1.2), lz);
    look.lerp(want, ready ? 1 - Math.exp(-dt * 7) : 1);
    camera.position.copy(pos);
    // A shake on a bump, dying away fast.
    if (shakeAmp > 0.001) {
      shakeT += dt * 60;
      camera.position.x += Math.sin(shakeT * 1.7) * shakeAmp;
      camera.position.y += Math.sin(shakeT * 2.3 + 1) * shakeAmp * 0.7;
      shakeAmp *= Math.exp(-dt * 7);
    }
    camera.up.set(0, 1, 0);
    camera.lookAt(look);
    // A lean into the corner, and a wider lens with speed.
    const wantLean = -(car.steer || 0) * sp * 0.06;
    lean += (wantLean - lean) * (ready ? 1 - Math.exp(-dt * 3) : 1);
    camera.rotateZ(lean);
    const wantFov = (portrait ? 68 : 58) + sp * 10 - (foot ? 4 : 0);
    const fov = camera.fov + (wantFov - camera.fov) * (ready ? 1 - Math.exp(-dt * 3) : 1);
    if (Math.abs(fov - camera.fov) > 0.01) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }
    ready = true;
  }

  return {
    update,
    /** A shake of `amount` metres (a bump: 0.05 to 0.3). */
    shake(amount) {
      shakeAmp = Math.max(shakeAmp, amount);
    },
    reset(car, portrait, heightAt, ceilingAt = null, solidAt = null, foot = false) {
      ready = false;
      update(car, 0.016, portrait, heightAt, ceilingAt, solidAt, foot);
    },
  };
}
