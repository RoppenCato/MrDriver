// The landmarks' signs (Robin, 2026-11-04: "obvious landmarks like trainstation, Ica, Willys etc."): a board that
// always faces the camera, in the brand's colours when the name says the brand, else the kind's; over its building
// on a short post, or on a post of its own.
import * as THREE from 'three';
import { HAS_DOM } from './kit.js';

const BRANDS = [
  ['ica', 0xe2001a, 0xffffff], ['willys', 0xd71920, 0xffffff], ['coop', 0x00a651, 0xffffff], ['lidl', 0x0050aa, 0xffd800],
  ['hemköp', 0xd1121c, 0xffffff], ['systembolaget', 0x00703c, 0xffffff], ['pressbyrån', 0x007a33, 0xffffff], ['7-eleven', 0x008061, 0xffffff],
  ['circle k', 0xe31837, 0xffffff], ['okq8', 0x0b3b8c, 0xffffff], ['preem', 0x009b3a, 0xffffff], ['st1', 0xd52b1e, 0xffffff], ['ingo', 0xe30613, 0xffffff],
  ['apotek hjärtat', 0xd81e2a, 0xffffff], ['apoteket', 0x00843d, 0xffffff], ['kronans', 0x6a1b9a, 0xffffff],
  ['mcdonald', 0xda291c, 0xffc72c], ['max', 0x1b2a49, 0xffffff], ['burger king', 0xf5821f, 0xffffff], ['subway', 0x028940, 0xffd000],
  ['espresso house', 0x3a2416, 0xf2e6d0], ['biltema', 0x0a4ea0, 0xffffff], ['jula', 0xe3001b, 0xffffff], ['clas ohlson', 0x1f3f8f, 0xffffff],
  ['elgiganten', 0x1c6fe8, 0xffffff], ['rusta', 0xf9c80e, 0x1a1a1a], ['dollarstore', 0xffd400, 0x1a1a1a], ['scandic', 0x3f2a56, 0xffffff],
];
const SIGN_BY_TYPE = {
  station: [0x1f3b73, 0xffffff], airport: [0x1f3b73, 0xffffff], road: [0x0b6b3a, 0xffffff], boats: [0x0e7490, 0xffffff], supermarket: [0xc8102e, 0xffffff], shop: [0x2f4f8f, 0xffffff], fuel: [0xe8731a, 0xffffff],
  pharmacy: [0x00843d, 0xffffff], hospital: [0xffffff, 0xd32f2f], church: [0x5b4a7a, 0xffffff], school: [0xf2b705, 0x1a1a1a],
  civic: [0x2f5aa6, 0xffffff], hotel: [0x0f766e, 0xffffff], food: [0xf2a007, 0x1a1a1a], culture: [0x7b3fa0, 0xffffff], sport: [0x2e8b57, 0xffffff],
  dealer: [0x111827, 0xffd400], garage: [0x334155, 0xffffff], carwash: [0x0ea5e9, 0xffffff], estate: [0x7c2d12, 0xffffff],
};
export const BRAND_ROOF = new Set(['supermarket', 'shop', 'fuel', 'food', 'station', 'dealer', 'garage', 'carwash']);

/** The sign's colours [background, text] for a landmark's name and kind. */
export function signColors(name, type) {
  const n = String(name).toLowerCase();
  for (const [key, bg, fg] of BRANDS) if (n.includes(key)) return [bg, fg];
  return SIGN_BY_TYPE[type] || [0x333333, 0xffffff];
}

const hex = (c) => '#' + c.toString(16).padStart(6, '0');

/** A sign board drawn on a canvas: the name in the text colour on a rounded background. Null without a DOM. */
export function signTexture(text, bg, fg) {
  if (!HAS_DOM) return null;
  const W = 384;
  const H = 120;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  ctx.beginPath();
  ctx.roundRect(4, 4, W - 8, H - 8, 22);
  ctx.fillStyle = hex(bg);
  ctx.fill();
  ctx.lineWidth = 5;
  ctx.strokeStyle = 'rgba(255,255,255,0.6)';
  ctx.stroke();
  ctx.fillStyle = hex(fg);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  let size = 66;
  ctx.font = `bold ${size}px system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif`;
  while (ctx.measureText(text).width > W - 44 && size > 26) {
    size -= 4;
    ctx.font = `bold ${size}px system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif`;
  }
  ctx.fillText(text, W / 2, H / 2 + 3);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

// When a tile has more signs than it may show, the kinds a driver looks for come first.
const FIRST = { road: 0, station: 0, airport: 0, boats: 1, dealer: 1, fuel: 1, garage: 2, carwash: 2, estate: 2, marina: 2, supermarket: 3, pharmacy: 3, hospital: 3, hotel: 5, food: 5 };

/**
 * The landmarks' signs into the tiles (sprites as items, posts into the roofs' builders). Returns how many.
 * `most`: how many a tile shows. Each sign is a picture of its own for the phone to keep and a batch of its own to
 * draw, and a street of Key West has twenty restaurants and hotels in two hundred metres (2026-11-30: its old
 * town held 319 signs, sixty megabytes of pictures). The rest keep their rings and their names on the map.
 */
export function addSigns(tiles, town, tops, hAt, look, most = 6) {
  let count = 0;
  const per = new Map();
  for (const m of town.landmarks || []) {
    const key = `${Math.floor(m.x / tiles.size)},${Math.floor(m.z / tiles.size)}`;
    if (!per.has(key)) per.set(key, []);
    per.get(key).push(m);
  }
  const shown = [];
  for (const list of per.values()) {
    if (list.length <= most) shown.push(...list);
    else shown.push(...list.map((m, i) => [FIRST[m.t] ?? 6, i, m]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).slice(0, most).map((e) => e[2]));
  }
  for (const m of shown) {
    const [bg, fg] = signColors(m.n, m.t);
    const onBuilding = m.b >= 0 && tops[m.b] !== undefined;
    const y0 = onBuilding ? tops[m.b] : hAt(m.x, m.z);
    tiles.spot('sign', m.x, m.z, { text: m.n, bg, fg, x: m.x, z: m.z, y: onBuilding ? y0 + 2.6 : y0 + 5.4, big: onBuilding });
    tiles.mb('roofs', m.x, m.z).box(m.x, onBuilding ? y0 - 0.5 : y0 - 0.2, m.z, 0.28, onBuilding ? 1.7 : 4.4, 0.28, look.post);
    count++;
  }
  return count;
}

/** The sprites of a tile's signs. */
export function signSprites(items) {
  const out = [];
  for (const s of items) {
    const map = signTexture(s.text, s.bg, s.fg);
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, color: map ? 0xffffff : s.bg }));
    sprite.scale.set(s.big ? 12 : 9, s.big ? 3.75 : 2.8, 1);
    sprite.position.set(s.x, s.y, s.z);
    out.push(sprite);
  }
  return out;
}
