// The quality levels (step 2 of the plan): what the phone draws at high, medium and low. "auto" picks one from the
// first seconds' frame times (`createAutoQuality`) and remembers it in the settings; a setting overrides it.

export const QUALITY = {
  high: { name: 'Hög', shadows: true, shadowSize: 2048, pixelRatio: 2, antialias: true, drawDistance: 760, density: 1, traffic: 26, people: 40 },
  medium: { name: 'Mellan', shadows: true, shadowSize: 1024, pixelRatio: 1.5, antialias: true, drawDistance: 560, density: 0.7, traffic: 16, people: 24 },
  low: { name: 'Låg', shadows: false, shadowSize: 512, pixelRatio: 1, antialias: false, drawDistance: 400, density: 0.45, traffic: 8, people: 12 },
};
export const LEVELS = ['high', 'medium', 'low'];

/**
 * Watches frame times after a town loads and says when to step down: the median of 90 frames (after 30 to settle)
 * over `slowMs` steps down one level, once per town load, never below low. Pure but for the numbers it is given.
 */
export function createAutoQuality({ slowMs = 24 } = {}) {
  let samples = [];
  let skip = 30;
  return {
    reset() {
      samples = [];
      skip = 30;
    },
    /** One frame's time in ms; returns 'down' when the level should step down, else null. */
    frame(ms) {
      if (skip > 0) {
        skip--;
        return null;
      }
      if (samples === null) return null;
      samples.push(ms);
      if (samples.length < 90) return null;
      const sorted = samples.slice().sort((a, b) => a - b);
      const median = sorted[sorted.length >> 1];
      samples = median > slowMs ? [] : null; // keep watching after a step down; stop when fast enough
      if (median > slowMs) skip = 30;
      return median > slowMs ? 'down' : null;
    },
  };
}

export function lower(level) {
  const i = LEVELS.indexOf(level);
  return LEVELS[Math.min(LEVELS.length - 1, i + 1)];
}
