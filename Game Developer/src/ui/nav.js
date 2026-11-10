// The GPS's words on screen (step 5 of the plan): under the street's name, a dark pill with the next turn's arrow,
// how far to it, and the street it turns into; under that, how far is left to the target. "Framme" on arrival. The
// words are Swedish.

const ARROWS = {
  straight: 'M12 2 L20 11 H15 V22 H9 V11 H4 Z',
  right: 'M5 22 V13 Q5 8 10 8 H14 V3 L22 10.5 L14 18 V13 H10 V22 Z',
  left: 'M19 22 V13 Q19 8 14 8 H10 V3 L2 10.5 L10 18 V13 H14 V22 Z',
  sharpRight: 'M4 22 V9 Q4 3 10 3 Q16 3 16 9 V13 H20 L13.5 21 L7 13 H11 V9 Q11 8 10 8 Q9 8 9 9 V22 Z',
  sharpLeft: 'M20 22 V9 Q20 3 14 3 Q8 3 8 9 V13 H4 L10.5 21 L17 13 H13 V9 Q13 8 14 8 Q15 8 15 9 V22 Z',
  uturn: 'M17 22 V9 Q17 3 11.5 3 Q6 3 6 9 V13 H2 L8.5 21 L15 13 H11 V9 Q11 8 11.5 8 Q12 8 12 9 V22 Z',
  arrive: 'M12 2 C7.5 2 4.5 5.3 4.5 9.3 C4.5 14.8 12 22 12 22 C12 22 19.5 14.8 19.5 9.3 C19.5 5.3 16.5 2 12 2 Z M12 6.5 A2.8 2.8 0 1 1 12 12.1 A2.8 2.8 0 1 1 12 6.5 Z',
};

/** Metres in the driver's words: "350 m", "1,2 km". */
export function distanceWords(m) {
  if (m >= 950) return `${(m / 1000).toFixed(1).replace('.', ',')} km`;
  if (m >= 100) return `${Math.round(m / 50) * 50} m`;
  return `${Math.max(10, Math.round(m / 10) * 10)} m`;
}

export function createNav(root) {
  const el = document.createElement('div');
  el.id = 'nav';
  el.hidden = true;
  el.innerHTML = `
    <svg viewBox="0 0 24 24" class="arrow"><path d=""></path></svg>
    <div class="words"><b class="dist"></b><span class="street"></span></div>`;
  const left = document.createElement('div');
  left.id = 'navLeft';
  left.hidden = true;
  root.appendChild(el);
  root.appendChild(left);
  const path = el.querySelector('path');
  const dist = el.querySelector('.dist');
  const street = el.querySelector('.street');
  let shown = '';
  // The navigation switch (Robin, 2026-11-10: "Maybe some only want to know that they need to turn, but not have
  // the full arrow going on the road all the time"): 'full' the sign always with the distance left under it;
  // 'simple' the sign only when a turn is within 250 m, at the end, or to turn round; 'off' no sign.
  let mode = 'full';
  return {
    setMode(m) {
      mode = m;
    },
    /**
     * Shows the next step: `turn` { at, dir, street } or null (straight on to the target), the metres along the
     * route the car is, the metres left, and the target's name.
     */
    show(turn, along, leftM, name, withLeft = true) {
      left.hidden = !withLeft || mode !== 'full';
      let d;
      let s;
      let dir;
      if (leftM < 25) {
        dir = 'arrive';
        d = 'Framme';
        s = name || '';
      } else if (turn && turn.dir === 'uturn') {
        dir = 'uturn';
        d = 'Vänd';
        s = 'när det går';
      } else if (turn && turn.at - along < (mode === 'simple' ? 250 : 400)) {
        dir = turn.dir;
        d = turn.at - along < 15 ? 'Nu' : distanceWords(turn.at - along);
        s = turn.street ? `in på ${turn.street}` : turn.dir.toLowerCase().includes('left') ? 'sväng vänster' : 'sväng höger';
      } else {
        dir = 'straight';
        d = distanceWords(turn ? turn.at - along : leftM);
        s = 'rakt fram';
      }
      el.hidden = mode === 'off' || (mode === 'simple' && dir === 'straight');
      const key = `${dir}|${d}|${s}`;
      if (key !== shown) {
        path.setAttribute('d', ARROWS[dir]);
        dist.textContent = d;
        street.textContent = s;
        el.classList.toggle('arrive', dir === 'arrive');
        shown = key;
      }
      left.textContent = `${name ? name + ' · ' : ''}${distanceWords(leftM)} kvar`;
    },
    hide() {
      el.hidden = true;
      left.hidden = true;
      shown = '';
    },
  };
}
