// The quality levels (step 2 of the plan): what the phone draws at high, medium and low. "auto" picks one from the
// first seconds' frame times (`createAutoQuality`) and remembers it in the settings; a setting overrides it. Below
// the lowest level the picture itself is made smaller (`SCALES`). And what a browser can do to make any game slow,
// found out so the game can say it: no graphics card (`softwareGraphics`), a slowed script (`scriptSpeed`).

export const QUALITY = {
  high: { name: 'Hög', shadows: true, shadowSize: 2048, pixelRatio: 2, antialias: true, drawDistance: 760, density: 1, traffic: 26, people: 40 },
  medium: { name: 'Mellan', shadows: true, shadowSize: 1024, pixelRatio: 1.5, antialias: true, drawDistance: 560, density: 0.7, traffic: 16, people: 24 },
  low: { name: 'Låg', shadows: false, shadowSize: 512, pixelRatio: 1, antialias: false, drawDistance: 400, density: 0.45, traffic: 8, people: 12 },
};
export const LEVELS = ['high', 'medium', 'low'];

/**
 * When even the lowest level is too slow the picture itself is made smaller: the share of the screen's own pixels
 * a side, a step at a time (Robin, 2026-12-11: "Its laggy like crazy on pc"). At 0.4 a sixth of the pixels are
 * drawn and the browser stretches them: soft, and far better than two pictures a second. Mine.
 */
export const SCALES = [1, 0.75, 0.55, 0.4];
/** The next smaller size of the picture (the smallest stays). */
export function smaller(scale) {
  const i = SCALES.findIndex((k) => k < scale - 0.001);
  return i < 0 ? SCALES[SCALES.length - 1] : SCALES[i];
}

/**
 * True when what draws the picture is a program standing in for a graphics card (the browser's graphics
 * acceleration is off, or the card's driver was refused): the name the browser gives it says so.
 */
export const softwareGraphics = (name) => /swiftshader|llvmpipe|softpipe|software|basic render/i.test(String(name || ''));

/**
 * Watches the frame times and says when the picture should be made lighter: the median of a watch over `slowMs`
 * is 'down'; over `farMs` (about twelve pictures a second and worse) it is 'far', and the caller goes all the way
 * down at once. A watch is 90 frames, or sooner by the clock: 2.5 seconds of at least eight frames. (Counting
 * frames alone, a computer drawing two pictures a second was watched for a minute before the first step down.)
 * After a town loads and after each verdict the picture settles first: 30 frames, or a second and a half.
 *
 * `early` is true from a town's load until the picture has once been fast enough: a verdict then is about the
 * device itself, and one slow watch is enough. Later a verdict is about the moment (a heavy part of the town,
 * another program taking the computer) and needs two slow watches in a row; the caller keeps for next time only
 * what was found early. It never stops watching (it stopped once fast enough, and a game that turned slow a
 * minute later stayed slow). `last` is the median of the latest watch and `watches` counts them. Pure but for the
 * numbers it is given: frame times in ms, as they were (not cut at a tenth of a second).
 */
export function createAutoQuality({ slowMs = 24, farMs = 80 } = {}) {
  let samples = [];
  let total = 0;
  let skip = 30;
  let settled = 0;
  let slowRuns = 0;
  const settle = () => {
    samples = [];
    total = 0;
    skip = 30;
    settled = 0;
  };
  const api = {
    last: null,
    watches: 0,
    early: true,
    reset() {
      settle();
      slowRuns = 0;
      api.early = true;
    },
    /** One frame's time in ms; returns 'down' or 'far' when the picture should be made lighter, else null. */
    frame(ms) {
      if (skip > 0 && settled < 1500) {
        skip--;
        settled += ms;
        return null;
      }
      samples.push(ms);
      total += ms;
      if (samples.length < 90 && !(samples.length >= 8 && total >= 2500)) return null;
      const sorted = samples.slice().sort((a, b) => a - b);
      const median = sorted[sorted.length >> 1];
      api.last = median;
      api.watches++;
      samples = [];
      total = 0;
      if (median <= slowMs) {
        api.early = false;
        slowRuns = 0;
        return null;
      }
      slowRuns++;
      if (!api.early && slowRuns < 2) return null;
      slowRuns = 0;
      settle();
      return median > farMs ? 'far' : 'down';
    },
  };
  return api;
}

/**
 * How fast the browser runs the game's script: a small sum in a loop, against the same kind of work done by the
 * browser itself (which no setting slows). A browser with its fast script engine switched off (Edge's "enhanced
 * security" for a site, Chrome's switch for the same, an iPhone in lockdown mode) runs the loop about twenty
 * times slower, and the game's own work five times slower (18 ms a picture for 4, with half-second stops while a
 * new part of the town is built). Measured on Robin's computer, 2026-12-11, in Edge and Chrome with nothing else
 * running: the loop 0.3 to 0.5 ms with the engine on, 8 to 10 ms with it off and 4 to 5 ms with only its
 * strongest part off; the browser's own part about 1 ms each time. Slow is a loop over four times the browser's
 * part, and at least 3 ms (a coarse clock must not say it). `clock` gives milliseconds; about 4 ms of work with
 * the engine on.
 */
export function scriptSpeed(clock) {
  const f = new Float64Array(200000);
  let loop = Infinity;
  let own = Infinity;
  for (let run = 0; run < 3; run++) {
    let t = clock();
    let a = 0;
    for (let i = 0; i < f.length; i++) {
      f[i] = Math.sqrt(i) * 0.5 + (i % 7);
      a += f[i];
    }
    loop = Math.min(loop, clock() - t);
    t = clock();
    for (let k = 0; k < 20; k++) f.fill(k + a * 0);
    own = Math.min(own, clock() - t);
  }
  return { loopMs: loop, ownMs: own, slow: loop >= 3 && loop > 4 * Math.max(own, 0.1) };
}

export function lower(level) {
  const i = LEVELS.indexOf(level);
  return LEVELS[Math.min(LEVELS.length - 1, i + 1)];
}
