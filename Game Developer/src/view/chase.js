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

  let shakeAmp = 0;
  let shakeT = 0;
  let buzzT = 0;
  let near = 1; // 1 for a car; under it for a bicycle or a board, which is a quarter of a car's size
  // The view from inside (Robin, 2026-11-21: "Try a first person driving also, from inside the car"): the eye at
  // the driver's place, over the bonnet for a car and at the rider's head for a small vehicle, looking where the
  // car points. `inside`: { fwd, up } metres from the car's middle and the ground, or null for the view behind.
  let inside = null;
  let bodyY = null; // the model's own height (it jumps), told each frame
  function update(car, dt, portrait, heightAt = () => 0, ceilingAt = null, solidAt = null) {
    const fx = Math.sin(car.heading);
    const fz = -Math.cos(car.heading);
    const sp = Math.min(1, Math.abs(car.speed) / 27);
    if (inside) {
      // Fixed to the car: no easing behind it, so a turn of the wheel is a turn of the view at once. The nose
      // follows the hill under the wheels; in a jump the eye goes up with the car.
      const ground = heightAt(car.x, car.z);
      const y = (bodyY !== null && Math.abs(bodyY - ground) < 8 ? bodyY : ground) + inside.up;
      const slope = Math.atan2(heightAt(car.x + fx * 2, car.z + fz * 2) - heightAt(car.x - fx * 2, car.z - fz * 2), 4);
      camera.position.set(car.x + fx * inside.fwd, y, car.z + fz * inside.fwd);
      if (shakeAmp > 0.001) {
        shakeT += dt * 60;
        camera.position.y += Math.sin(shakeT * 2.3 + 1) * shakeAmp * 0.5;
        shakeAmp *= Math.exp(-dt * 7);
      }
      camera.up.set(0, 1, 0);
      camera.lookAt(camera.position.x + fx * 20, y + Math.tan(slope) * 20 - 1.2, camera.position.z + fz * 20);
      const wantLean = -car.steer * sp * 0.05 - (car.drift || 0) * 0.15;
      lean += (wantLean - lean) * (ready ? 1 - Math.exp(-dt * 6) : 1);
      camera.rotateZ(lean);
      const wantFov = (portrait ? 78 : 66) + sp * 8;
      if (Math.abs(wantFov - camera.fov) > 0.01) {
        camera.fov += (wantFov - camera.fov) * (ready ? 1 - Math.exp(-dt * 3) : 1);
        camera.updateProjectionMatrix();
      }
      pos.copy(camera.position);
      look.set(car.x + fx * 12, y, car.z + fz * 12);
      ready = true;
      return;
    }
    const dist = ((portrait ? 11 : 9) + sp * 3.5) * near;
    const height = ((portrait ? 6.5 : 4.5) - sp * 1.6) * near;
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
    // A building between the car and the camera (backed up to a wall, a narrow yard): the camera comes in front of
    // it, closer to the car and a little higher, never inside the house.
    if (solidAt) {
      const steps = 8;
      for (let k = 1; k <= steps; k++) {
        const f = k / steps;
        const sx = car.x + (want.x - car.x) * f;
        const sz = car.z + (want.z - car.z) * f;
        const sy = carY + 1.2 + (want.y - carY - 1.2) * f;
        const top = solidAt(sx, sz);
        if (top !== null && sy < top) {
          const keep = Math.max(0.25, (k - 1) / steps - 0.04);
          want.set(car.x + (want.x - car.x) * keep, Math.max(carY + 2.6, carY + (want.y - carY) * keep + 1.2), car.z + (want.z - car.z) * keep);
          // Close in fast: the camera never shows the inside of a wall for long.
          pos.lerp(want, 1 - Math.exp(-dt * 14));
          break;
        }
      }
    }
    pos.lerp(want, ready ? 1 - Math.exp(-dt * 4.5) : 1);
    // (A small thing is looked at nearer, so it stays in the middle of the picture and clear of the pedals.)
    const lx = car.x + fx * (6 + sp * 6) * near * near;
    const lz = car.z + fz * (6 + sp * 6) * near * near;
    want.set(lx, heightAt(lx, lz) + 1.2, lz);
    look.lerp(want, ready ? 1 - Math.exp(-dt * 7) : 1);
    camera.position.copy(pos);
    // A shake on a bump, dying away fast.
    if (shakeAmp > 0.001) {
      shakeT += dt * 60;
      camera.position.x += Math.sin(shakeT * 1.7) * shakeAmp;
      camera.position.y += Math.sin(shakeT * 2.3 + 1) * shakeAmp * 0.7;
      shakeAmp *= Math.exp(-dt * 7);
    }
    // Very fast, the picture trembles a little (from 120 km/h; mine).
    const buzz = Math.min(0.03, Math.max(0, Math.abs(car.speed) - 33) * 0.0009) * near;
    if (buzz > 0) {
      buzzT += dt * 60;
      camera.position.x += Math.sin(buzzT * 1.31) * buzz;
      camera.position.y += Math.sin(buzzT * 1.93 + 2) * buzz;
    }
    camera.up.set(0, 1, 0);
    camera.lookAt(look);
    // A lean into the corner, and a wider lens with speed.
    const wantLean = -car.steer * sp * 0.06;
    lean += (wantLean - lean) * (ready ? 1 - Math.exp(-dt * 3) : 1);
    camera.rotateZ(lean);
    const wantFov = (portrait ? 68 : 58) + sp * 10;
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
    /** The view from inside ({ fwd, up }), or null for the view from behind. */
    setInside(spec) {
      inside = spec;
      ready = false;
    },
    get inside() {
      return !!inside;
    },
    /** The model's own height this frame (it leaves the ground in a jump). */
    setBodyY(y) {
      bodyY = y;
    },
    /** How near the camera follows: 1 a car, less a small thing. */
    setNear(k) {
      near = k;
    },
    reset(car, portrait, heightAt, ceilingAt = null, solidAt = null) {
      ready = false;
      update(car, 0.016, portrait, heightAt, ceilingAt, solidAt);
    },
  };
}
