// The HUD while driving: the menu button, the town's name, the street under the car, the speed in km/h.
// The words on it are listed in docs/names.md.

export function createHud(root, { onMenu }) {
  const menuBtn = root.querySelector('#menuBtn');
  const townEl = root.querySelector('#townName');
  const streetEl = root.querySelector('#street');
  const placeEl = root.querySelector('#place');
  const speedEl = root.querySelector('#speed b');
  const fpsEl = root.querySelector('#fps');
  menuBtn.addEventListener('click', onMenu);
  let lastStreet = null;
  let lastPlace = null;
  let tick = 0;

  return {
    show: () => (root.hidden = false),
    hide: () => (root.hidden = true),
    setTown(name) {
      townEl.textContent = name;
    },
    showFps(v) {
      fpsEl.hidden = !v;
    },
    update(car, world, frames) {
      speedEl.textContent = String(Math.round(Math.abs(car.speed) * 3.6));
      if (tick++ % 10 === 0) {
        const road = world.roadAt(car.x, car.z);
        const street = road && road.n ? road.n : car.onRoad ? '' : 'off the road';
        if (street !== lastStreet) {
          streetEl.textContent = street;
          lastStreet = street;
        }
        const near = world.landmarkNear(car.x, car.z);
        const place = near ? near.n : '';
        if (place !== lastPlace) {
          placeEl.textContent = place;
          lastPlace = place;
        }
        if (!fpsEl.hidden && frames) fpsEl.textContent = `${frames.fps} fps · ${frames.worstMs} ms worst`;
      }
    },
  };
}
