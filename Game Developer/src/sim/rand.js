// A seeded random stream (mulberry32) and a string hash, so a town looks the same on every device.

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A 32-bit hash of a string or a number (FNV-1a). */
export function hash(s) {
  const str = String(s);
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** A number in [0, 1) that depends only on the key. */
export function unit(key) {
  return hash(key) / 4294967296;
}

/**
 * A number 0..1 for a string key, well mixed: keys that differ in one character, anywhere, give numbers that have
 * nothing to do with each other. (`unit` does not: its last characters hardly move its number, and two keys with
 * the same tail lean the same way. The towns' older things keep `unit`, so that they stay where they are.)
 */
export function mixed(key) {
  let h = hash(key);
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
