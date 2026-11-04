// The controls (Robin, 2026-11-04): touch the left or right part of the screen to steer, the bottom for gas and
// brake. The bottom band (28% of the screen, at least 110 px) is split brake left, gas right; the rest of the
// screen is split steer left, steer right. Several fingers at once work: each one counts for the zone it is in now.
// Keys for a computer: arrows or WASD. The zones' outlines are in index.html (#touch).

const ZONES = ['left', 'right', 'brake', 'gas'];

export function createControls(surface) {
  const pointers = new Map();
  const keys = new Set();
  const overlay = surface.querySelector('#touch');
  const zoneEls = Object.fromEntries(ZONES.map((z) => [z, overlay.querySelector(`.zone.${z}`)]));
  const on = { left: false, right: false, brake: false, gas: false };

  surface.addEventListener('pointerdown', (e) => {
    if (e.target.closest('[data-ui]')) return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    e.preventDefault();
  });
  window.addEventListener('pointermove', (e) => {
    const p = pointers.get(e.pointerId);
    if (p) {
      p.x = e.clientX;
      p.y = e.clientY;
    }
  });
  const release = (e) => pointers.delete(e.pointerId);
  window.addEventListener('pointerup', release);
  window.addEventListener('pointercancel', release);
  window.addEventListener('blur', () => {
    pointers.clear();
    keys.clear();
  });
  surface.addEventListener('contextmenu', (e) => e.preventDefault());
  window.addEventListener('keydown', (e) => {
    if (e.target && /^(INPUT|TEXTAREA)$/.test(e.target.tagName)) return;
    keys.add(e.code);
    if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault();
  });
  window.addEventListener('keyup', (e) => keys.delete(e.code));

  function zoneOf(x, y) {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const pedalTop = h - Math.max(110, h * 0.28);
    if (y >= pedalTop) return x < w / 2 ? 'brake' : 'gas';
    return x < w / 2 ? 'left' : 'right';
  }

  /** The input for this frame: steer -1..1, gas 0..1, brake 0..1. */
  function read() {
    for (const z of ZONES) on[z] = false;
    for (const p of pointers.values()) on[zoneOf(p.x, p.y)] = true;
    if (keys.has('ArrowLeft') || keys.has('KeyA')) on.left = true;
    if (keys.has('ArrowRight') || keys.has('KeyD')) on.right = true;
    if (keys.has('ArrowUp') || keys.has('KeyW')) on.gas = true;
    if (keys.has('ArrowDown') || keys.has('KeyS') || keys.has('Space')) on.brake = true;
    for (const z of ZONES) zoneEls[z].classList.toggle('on', on[z]);
    return { steer: (on.right ? 1 : 0) - (on.left ? 1 : 0), gas: on.gas ? 1 : 0, brake: on.brake ? 1 : 0 };
  }

  return {
    read,
    pressed: () => ({ ...on }),
    setVisible(v) {
      overlay.style.display = v ? '' : 'none';
    },
    clear() {
      pointers.clear();
      keys.clear();
    },
  };
}
