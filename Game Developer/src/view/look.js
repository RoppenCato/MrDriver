// The look as data: the palette of the town and the light of the day. Mine (Arthur, GD, 2026-11-04) until Walter,
// AD's three looks land; Robin picks one, and a `look.json` with these keys replaces the default (`?look=<name>`).
// Colours are hex numbers; the view turns them into Three.js colours once.
import * as THREE from 'three';

export const LOOKS = {
  // A warm Swedish afternoon: pastel walls, falu red, tile roofs, soft green.
  varm: {
    name: 'Varm eftermiddag',
    ground: 0x9ecb6f,
    area: { park: 0x8cc462, wood: 0x62a358, pitch: 0x86c66c, water: 0x5fb0e2, parking: 0x9a9ea6, plaza: 0xdccfb6, farm: 0xd8c67e, sand: 0xe6d6a4 },
    road: 0x474c57,
    pavement: 0xbcb8ae,
    kerb: 0xd8d4ca,
    lane: 0xf2e7b8,
    zebra: 0xe9e6dc,
    path: 0xcdbf9b,
    rail: 0x7a6a5a,
    // Walls and roofs by the building's colour index: 0..3 homes (cream, pale yellow, falu red, white), 4..5 shops
    // (pale blue, sand), 6 work (grey), 7 civic (light).
    walls: [0xf4ead4, 0xf3dc9c, 0x9e3a2d, 0xeef0ec, 0xcfe0ee, 0xe5d3b3, 0xb0aca5, 0xe6e6e2],
    roofs: [0xa5473a, 0xa5473a, 0x4c4f55, 0x8c4a3f, 0x7f8ea0, 0x8a7f72, 0x6f6b66, 0x8f8f8f],
    trim: 0xf6f4ee,
    chimney: 0x8a4a3a,
    trunk: 0x7a5a3a,
    birch: 0xe9e5dc,
    canopy: [0x4f9a48, 0x5fae52, 0x3f8a40, 0x6fb35c, 0x7cba5a],
    bush: [0x4c8f42, 0x5a9d4c, 0x6aa957],
    flowers: [0xe85d75, 0xf2c14e, 0xffffff, 0xb57edc],
    pole: 0x4a4f58,
    lamp: 0xfff1c0,
    post: 0x3a3f48,
    concrete: 0xb8b5ad,
    pier: 0xa3a098,
    barrier: { fence: 0x9a9289, wall: 0x8f8a84, hedge: 0x4f8f3f },
    cars: [0xf2f3f0, 0x2b2f36, 0x8d9299, 0x1f4e9c, 0xb8322a, 0xd9d2b4, 0x3a6b3a, 0x6b4a8a],
    carGlass: 0x20262e,
    signal: { head: 0x2a2d31, red: 0xff3b30, amber: 0xffb300, green: 0x33d17a },
    bus: { sign: 0x1f5fbf, band: 0xf6d64a },
    awnings: [0xc8102e, 0x1f5fbf, 0x2e8b57, 0xf2b705, 0x7b3fa0, 0xe8731a],
    // The day: the sun's colour and strength, the sky at the horizon and overhead, the hemisphere light, by hour.
    // Hours between are blended. The game starts at `startHour`.
    startHour: 15.5,
    day: [
      { h: 0, sun: 0x8fa6ff, sunI: 0.15, hemiSky: 0x24304f, hemiGround: 0x1a2418, hemiI: 0.35, horizon: 0x1b2440, zenith: 0x070b1c, night: 1 },
      { h: 4.5, sun: 0x8fa6ff, sunI: 0.3, hemiSky: 0x3e4774, hemiGround: 0x262f22, hemiI: 0.4, horizon: 0x4a4a72, zenith: 0x121a3c, night: 0.85 },
      { h: 5.8, sun: 0xffb98a, sunI: 0.8, hemiSky: 0x9aa4c8, hemiGround: 0x5d6a44, hemiI: 0.55, horizon: 0xe9b79a, zenith: 0x4a6aa8, night: 0.35 },
      { h: 7, sun: 0xffe2b8, sunI: 1.5, hemiSky: 0xcfe2ff, hemiGround: 0x8ea865, hemiI: 0.7, horizon: 0xe8eef2, zenith: 0x6aa8e0, night: 0 },
      { h: 12, sun: 0xfff6e6, sunI: 2.0, hemiSky: 0xdcebff, hemiGround: 0x9db36a, hemiI: 0.8, horizon: 0xe3edf4, zenith: 0x5ea6e6, night: 0 },
      { h: 16, sun: 0xffe2b0, sunI: 2.0, hemiSky: 0xe2e6ff, hemiGround: 0xa3b26a, hemiI: 0.78, horizon: 0xf1e6d6, zenith: 0x6aa6dc, night: 0 },
      { h: 18.5, sun: 0xffc48a, sunI: 1.7, hemiSky: 0xdcd8ec, hemiGround: 0x93a463, hemiI: 0.7, horizon: 0xf3d2b0, zenith: 0x5f8cc8, night: 0.05 },
      { h: 20, sun: 0xff9a66, sunI: 0.9, hemiSky: 0x9a9cc6, hemiGround: 0x5d6a44, hemiI: 0.55, horizon: 0xd89a86, zenith: 0x34508e, night: 0.4 },
      { h: 21.5, sun: 0x8fa6ff, sunI: 0.3, hemiSky: 0x3e4774, hemiGround: 0x262f22, hemiI: 0.4, horizon: 0x4a4a72, zenith: 0x121a3c, night: 0.85 },
      { h: 23, sun: 0x8fa6ff, sunI: 0.15, hemiSky: 0x24304f, hemiGround: 0x1a2418, hemiI: 0.35, horizon: 0x1b2440, zenith: 0x070b1c, night: 1 },
    ],
  },
};

// Miami (Robin, 2026-11-30): the same day, a town in ice-cream colours. A turquoise bay, pale sand, bright lawns,
// pastel walls (cream, peach, mint, pale yellow; pink and baby blue for the shops), flat pale roofs with a few of
// red tile, palms for trees (`palms`: view/town/props.js). Mine, a stand-in until Walter, AD has drawn the town.
LOOKS.miami = {
  ...LOOKS.varm,
  name: 'Miami',
  palms: true,
  flag: 'us',
  ground: 0xa6d06e,
  area: { park: 0x8fd066, wood: 0x57a85a, pitch: 0x86cf6c, water: 0x2fb9c6, parking: 0xa7aab0, plaza: 0xe9dcc4, farm: 0xd8c67e, sand: 0xf3e6bd },
  pavement: 0xd3cec2,
  kerb: 0xe6e2d8,
  walls: [0xfff3dc, 0xffd3bf, 0xbdebdc, 0xfff0a6, 0xf8c4d8, 0xc6e4fb, 0xd6d6d2, 0xffffff],
  roofs: [0xc66d4c, 0xdcd6c8, 0xe6e1d5, 0xc9c3b6, 0xd2d6d8, 0xdad3c4, 0xa9a59c, 0xcfcfca],
  // A tower's glass (a building over 45 m): pale blue, sea green, white, silver.
  glass: [0x9fc9de, 0x86b7c9, 0xe9eef0, 0xb5c7d2, 0x7fb0bf],
  trim: 0xffffff,
  canopy: [0x3f9d4c, 0x4fb056, 0x358f45, 0x62b858, 0x74c05a],
  // The bushes: green, and bougainvillea in full bloom (magenta, orange-red, pink) and a white oleander.
  bush: [0x3f9a48, 0x55a94c, 0xe0218a, 0x4a9f46, 0xff5a3c, 0xf46fb0, 0x5fae52, 0xf7f3ea],
  flowers: [0xff3d7f, 0xffb11f, 0xffffff, 0xff6a2a],
  // Lawns cut short: fewer tufts of long grass than a Swedish town (and room in the budget for the plants).
  tufts: 0.42,
  awnings: [0xff5fa2, 0x19b5c8, 0xffc23a, 0xff7a4d, 0x7b5fe0, 0x2fbf71],
};

// The Everglades (Robin, 2026-11-30: "Needs to be swampy"): the marsh's own colours. Still dark water the colour
// of tea and moss, banks of olive grass, tree islands of leafy trees with a palm among them. Mine.
LOOKS.everglades = {
  ...LOOKS.miami,
  name: 'Everglades',
  palms: 0.3, // the share of the trees that are palms
  ground: 0x93ad5c,
  area: { ...LOOKS.miami.area, water: 0x4c7f6c, wood: 0x4e8f4a, park: 0x86b25e },
  canopy: [0x3f8a44, 0x4d9a4a, 0x2f7a3c, 0x5ea552, 0x6aa84e],
  bush: [0x3f8a44, 0x55994c, 0x6a9a48],
  tufts: 1.2,
};

const cache = new Map();

/** The look with its colours as THREE.Color (arrays and nested maps kept in shape), once per look. */
export function getLook(name = 'varm', override = null) {
  const key = override ? `${name}+custom` : name;
  if (cache.has(key)) return cache.get(key);
  const base = { ...(LOOKS[name] || LOOKS.varm), ...(override || {}) };
  const toColor = (v) => {
    if (typeof v === 'number') return new THREE.Color(v);
    if (Array.isArray(v)) return v.map(toColor);
    if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, toColor(x)]));
    return v;
  };
  const look = {};
  for (const [k, v] of Object.entries(base)) look[k] = k === 'day' || k === 'name' || k === 'startHour' || k === 'tufts' || k === 'palms' ? v : toColor(v);
  cache.set(key, look);
  return look;
}

/** The day's light at an hour (0..24), blended between the two nearest keys. */
export function lightAt(look, hour) {
  const keys = look.day;
  const h = ((hour % 24) + 24) % 24;
  let a = keys[0];
  let b = keys[keys.length - 1];
  for (let i = 0; i < keys.length - 1; i++) {
    if (h >= keys[i].h && h <= keys[i + 1].h) {
      a = keys[i];
      b = keys[i + 1];
      break;
    }
  }
  const t = b.h === a.h ? 0 : (h - a.h) / (b.h - a.h);
  const mix = (x, y) => new THREE.Color(x).lerp(new THREE.Color(y), t);
  return {
    sun: mix(a.sun, b.sun),
    sunI: a.sunI + (b.sunI - a.sunI) * t,
    hemiSky: mix(a.hemiSky, b.hemiSky),
    hemiGround: mix(a.hemiGround, b.hemiGround),
    hemiI: a.hemiI + (b.hemiI - a.hemiI) * t,
    horizon: mix(a.horizon, b.horizon),
    zenith: mix(a.zenith, b.zenith),
    night: a.night + (b.night - a.night) * t,
  };
}
