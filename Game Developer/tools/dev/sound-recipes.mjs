// What the game's recorded sounds are cut from (tools/dev/sound-build.mjs reads this). The numbers after `src` are
// sounds on Freesound, listed with their authors and licences in tools/dev/sound-sources.json.
//
// An engine: `idle` and `redline` are the revs the game's "standing still" and "top of a gear" are heard at; each
// layer is one loop: `rpm` the revs it was recorded at, `f` the note (Hz) that proves it (measured with
// tools/dev/sound-cut.mjs; the build checks the loop still has it), `from`/`to` the stretch of the recording to look
// in (seconds), `len` how long a loop to cut, `load` 'on' (pulling) or 'off' (coasting), `hold: [t0, t1, f0]` a
// stretch where the revs move, played back so they stand still (f0: the rate it repeats at where it starts).
// How the revs were read: a four-stroke engine's notes are all multiples of its cycle (two turns of the crank), so
// revs = 120 x cycle; a four fires at 4 x the cycle, a V8 at 8 x, a V10 at 10 x (and hums at 5 x, each bank's beat).
export const ENGINES = {
  diesel: {
    what: 'a diesel four: a BMW 120d standing, recorded outside at four speeds (GiocoSound)',
    idle: 840, redline: 4300,
    layers: [
      { src: 401552, rpm: 840, f: 27.9, gain: 0.9 },
      { src: 401556, rpm: 1476, f: 49.2 },
      { src: 401555, rpm: 2010, f: 67.0 },
      { src: 401551, rpm: 2550, f: 21.25, hp: 60 },
    ],
  },
  small: {
    what: 'a small petrol four: a small car at idle (seth-m), a Hyundai Kona standing at 2200 and 2900 revs (KVV_Audio)',
    idle: 850, redline: 6200, len: 2.8,
    layers: [
      { src: 269771, rpm: 882, f: 29.4, gain: 0.9 },
      { src: 845607, rpm: 2235, f: 74.5, from: 1, to: 14 },
      { src: 845609, rpm: 2913, f: 97.1, from: 1, to: 14 },
    ],
  },
  rally: {
    what: 'a loud petrol four: a rally car at idle, low, middle and high revs (Pól)',
    idle: 900, redline: 7200, len: 3,
    layers: [
      { src: 385929, rpm: 800, f: 26.7, gain: 0.9 },
      { src: 385930, rpm: 2256, f: 75.2, load: 'off' },
      { src: 385931, rpm: 2256, f: 75.2, load: 'on' },
      { src: 385932, rpm: 3306, f: 110.2 },
    ],
  },
  v8: {
    what: 'an American V8: an old eight at a lumpy idle (Lumamorph), a muscle car low and revving (FreeCarSoundsGaming), a Corvette LS6 held at 2900 (cr4sht3st)',
    idle: 650, redline: 6400,
    layers: [
      { src: 636066, rpm: 548, f: 4.565, from: 2, to: 23, len: 3, gain: 0.9 },
      { src: 535038, rpm: 1620, f: 18.0 },
      { src: 535037, rpm: 2121, f: 17.67 },
      { src: 157144, rpm: 2865, f: 23.87, from: 0.5, to: 5.6 },
      { src: 535041, rpm: 5442, f: 45.35 },
      { src: 535040, rpm: 5982, f: 49.85 },
    ],
  },
  v10: {
    what: 'a V10: an Audi R8 (the engine of the Huracán) standing, at idle and held at 2800, 3200 and 4100 revs (Jonas_Jocys)',
    idle: 850, redline: 8500, len: 3,
    layers: [
      { src: 457733, rpm: 833, f: 34.7, from: 116.2, to: 120.7, gain: 0.9 },
      { src: 457733, rpm: 2774, f: 115.6, from: 33.1, to: 39.1 },
      { src: 457733, rpm: 3230, f: 134.6, hold: [42.1, 46.0, 26.4] },
      { src: 457733, rpm: 4068, f: 169.5, from: 48.1, to: 53.8 },
    ],
  },
  diesel2: {
    what: 'a small modern diesel four held at five speeds (Mihacappy)',
    idle: 820, redline: 4400, len: 2.6,
    layers: [
      { src: 827860, rpm: 822, f: 27.4, from: 1.2, to: 7.2, gain: 0.9 },
      { src: 827860, rpm: 1938, f: 32.3, from: 11.5, to: 14.5 },
      { src: 827860, rpm: 2412, f: 20.1, from: 15.7, to: 21.4 },
      { src: 827860, rpm: 2820, f: 23.5, from: 25.4, to: 27.9 },
      { src: 827860, rpm: 3384, f: 28.2, from: 30.1, to: 34.0 },
    ],
  },
  van: {
    what: 'an old diesel van: a Volkswagen T4 1.9 TD at 2000 revs, one loop (grauxonen)',
    idle: 900, redline: 4300,
    layers: [{ src: 679693, rpm: 2000, f: 33.3 }],
  },
  turbo4: {
    what: 'a turbo petrol four: an Audi 2.0 TFSI standing, at idle and run slowly up to 5400 revs (Soundholder)',
    idle: 813, redline: 6600, len: 2.4,
    layers: [
      { src: 425384, rpm: 813, f: 27.1, from: 0.2, to: 4.6, gain: 0.9 },
      { src: 425384, rpm: 1026, f: 34.2, from: 5.4, to: 7.1 },
      { src: 425384, rpm: 3576, f: 29.8, hold: [12.4, 13.8, 28.0] },
      { src: 425384, rpm: 4308, f: 35.9, hold: [14.4, 15.8, 33.6] },
      { src: 425384, rpm: 4932, f: 41.1, hold: [16.2, 17.6, 38.6] },
      { src: 425384, rpm: 5424, f: 45.2, from: 18.0, to: 20.0 },
    ],
  },
  oldcarb: {
    what: 'an old petrol four with a carburettor: a Renault 19, recorded under the bonnet at idle, 2400 and 3500 revs (lovretta)',
    idle: 780, redline: 5800,
    layers: [
      { src: 141240, rpm: 768, f: 25.6, from: 27.2, to: 30.0, gain: 0.9 },
      { src: 141240, rpm: 2445, f: 81.5, from: 69.2, to: 70.8 },
      { src: 141240, rpm: 3531, f: 117.7, from: 53.6, to: 55.5 },
    ],
  },
  bike: {
    what: 'a motorbike four: a Honda CB400 standing (AlexanderChe) and a Hornet 600 ridden at 7500 revs (martian)',
    idle: 1500, redline: 12000,
    layers: [
      { src: 362940, rpm: 2385, f: 79.5, from: 28.4, to: 32.7 },
      { src: 181161, rpm: 7500, f: 62.5, from: 115.7, to: 119.1 },
    ],
  },
  harley: {
    what: 'a big V-twin at its slow idle: a Harley (allencote)',
    idle: 1032, redline: 2700,
    layers: [{ src: 81068, rpm: 1032, f: 8.6, from: 8, to: 15.5, len: 3 }],
  },
  scooter: {
    what: 'a scooter: one cylinder, one loop (Dmitry_mansurev64)',
    idle: 1700, redline: 8200,
    layers: [{ src: 747916, rpm: 3408, f: 28.4, from: 0.3, to: 8.5, len: 3 }],
  },
  quad: {
    what: 'a quad bike: one big cylinder at idle (Alex_hears_things)',
    idle: 1266, redline: 3200,
    layers: [{ src: 379915, rpm: 1266, f: 10.55, from: 3, to: 10.8, len: 3 }],
  },
  bus: {
    what: 'a bus: a diesel six at idle and at 1900 revs (Mihacappy)',
    idle: 600, redline: 2600,
    layers: [
      { src: 803762, rpm: 600, f: 30.0, from: 0.5, to: 9, len: 3, gain: 0.9 },
      { src: 803761, rpm: 1896, f: 31.6 },
    ],
  },
  // The boats: one loop each, played slower at rest and faster flat out (a boat has no gears).
  outboard: {
    what: 'an outboard motor on a river boat at a steady speed (nomadas)',
    idle: 1500, redline: 4700,
    layers: [{ src: 690161, rpm: 3000, f: 103.6, from: 12, to: 110, len: 3.2 }],
  },
  outboard2: {
    what: 'an outboard motor flat out, recorded on board (kyles)',
    idle: 1400, redline: 3900,
    layers: [{ src: 637744, rpm: 3000, f: 49.15, from: 10, to: 110, len: 3.2 }],
  },
  speedboat: {
    what: 'a speedboat, one loop (morganpurkis)',
    idle: 1500, redline: 4500,
    layers: [{ src: 394287, rpm: 3000, f: 47.7, from: 0.2, to: 5.5, len: 3.2 }],
  },
  marine: {
    what: 'a marine diesel (AugustSandberg)',
    idle: 800, redline: 2300,
    layers: [{ src: 264864, rpm: 1200, f: 30.6, from: 10, to: 65, len: 3.2 }],
  },
  jetski: {
    what: 'a jet ski held at speed (wjauch)',
    idle: 1700, redline: 5400,
    layers: [{ src: 212441, rpm: 3600, f: 62.5, from: 5.9, to: 8.7, len: 2.0, flat: true }],
  },
  airboat: {
    what: 'an airboat: an aero engine and its propeller (Watchforsnakes)',
    idle: 1500, redline: 3900,
    layers: [{ src: 818272, rpm: 2700, f: 81.7, from: 6, to: 52, len: 3.2 }],
  },
};

// A hit (`from`, `len`, faded `in` and `out`, levelled by its `peak`) or a loop (`loop: true`, looked for between
// `from` and `to`, `len` long, levelled by its `rms`; `flat`: a recording that swells and fades, evened out first).
export const FX = {
  // The engine's small sounds.
  start: { src: 401558, from: 0, len: 1.5, out: 0.45, peak: 0.6 },
  shift1: { src: 385936, from: 0.13, len: 0.36, peak: 0.7 },
  shift2: { src: 629324, from: 0.27, len: 0.4, peak: 0.7 },
  backfire: { src: 385935, from: 0, len: 0.4, peak: 0.9 },
  // The tyres, the road, the wind: loops.
  squeal: { src: 71739, loop: true, from: 5, to: 13.5, len: 3.5, flat: true },
  skid: { src: 71740, loop: true, from: 3.6, to: 5.8, len: 1.7 },
  gravel: { src: 341069, loop: true, from: 0.4, to: 7.2, len: 4, flat: true },
  road: { src: 425398, loop: true, from: 22, to: 36, len: 4, hp: 40 },
  wind: { src: 439242, loop: true, from: 10, to: 60, len: 5, hp: 40 },
  scrape: { src: 385939, loop: true, from: 0.3, to: 4.0, len: 3 },
  // Hits: a landing, crashes small, middle and big, glass.
  landing: { src: 385933, from: 0, len: 0.75, peak: 0.8 },
  crashS1: { src: 332056, from: 0, len: 0.3, peak: 0.8 },
  crashS2: { src: 151624, from: 0, len: 0.5, peak: 0.8 },
  crashS3: { src: 385940, from: 0, len: 0.9, out: 0.3, peak: 0.8 },
  crashM1: { src: 332058, from: 0, len: 0.9, out: 0.15, peak: 0.85 },
  crashM2: { src: 385937, from: 0.08, len: 1.3, out: 0.4, peak: 0.85 },
  crashM3: { src: 385938, from: 0.05, len: 0.7, out: 0.2, peak: 0.85 },
  crashL1: { src: 237375, from: 0, len: 2.6, out: 0.8, peak: 0.9 },
  crashL2: { src: 592388, from: 0, len: 2.1, out: 0.4, peak: 0.9 },
  glass: { src: 587928, from: 0.04, len: 1.2, out: 0.3, peak: 0.7 },
  // Horns: a small car, a bigger one, a van, a toot for the small rides.
  hornSmall: { src: 732545, from: 2.05, len: 0.82, in: 0.005, out: 0.05, peak: 0.6 },
  hornBig: { src: 182474, from: 1.6, len: 1.0, in: 0.01, out: 0.08, peak: 0.6 },
  hornVan: { src: 425848, from: 1.99, len: 0.95, in: 0.005, out: 0.05, peak: 0.6 },
  hornToot: { src: 434878, from: 0, len: 0.42, out: 0.05, peak: 0.6 },
  // A car going by the other way.
  passby: { src: 462862, from: 0.5, len: 4.6, in: 0.5, out: 1.0, peak: 0.7 },
};
