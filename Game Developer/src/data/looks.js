// How the people of the town look (from the street game, where Robin, 2026-11-20, asked for "better models for
// people walking around"; here since 2026-11-21: "update the human models"): each person's skin, hair, clothes and
// build from a number, so every phone shows the same people. The figure itself is drawn by view/figures.js from
// these. All mine (Arthur, GD) and a stand-in until Walter, AD has drawn the people. Pure.

const SKIN = [0xf1c9a5, 0xe0b48f, 0xc98f66, 0xa66d47, 0x7a4b2e, 0x5a3520];
const HAIR = [0x1c1410, 0x3a2a20, 0x6b4a2b, 0x9a6b3a, 0xd9b36a, 0xa33b1e, 0x8f8f8f, 0xe8e4dc];
const TOPS = [0xd94f4f, 0x3b82f6, 0x22a35a, 0xf59e0b, 0x8b5cf6, 0xf2f3f0, 0x1f2937, 0xec4899, 0x14b8a6, 0xa16207, 0x64748b, 0x7c2d12, 0x0f4c81, 0xbfd8e6];
const BOTTOMS = [0x27405e, 0x1f2937, 0x4b5563, 0x6b5b45, 0x2f3b2f, 0x111827, 0x8b8f97, 0x3b2f4a];
const SHOES = [0x1c1f24, 0xf1f1ee, 0x7a4b2e, 0xc8102e];
const HATS = [0xc8102e, 0x1d4ed8, 0x15171a, 0xf2f3f0, 0x166534];

/** The hair or the hat: none, short, long, a cap with a peak, a knitted hat, a straw hat with a brim. */
export const HAIR_STYLES = ['none', 'short', 'long', 'cap', 'beanie', 'straw'];
// A warm town's own (Robin, 2026-11-30: "No Cubans among the people who walk, only at the tables"): one walker in
// five is an older man or woman of Little Havana: a straw hat, a light guayabera with short sleeves, light
// trousers or a skirt, and for two in five of them a cigar. Mine.
const GUAYABERAS = [0xffffff, 0xbfe3f7, 0xfff2a8, 0xc9f0dc, 0xffd3d9, 0xf4ead4];
const SLACKS = [0xcbb994, 0xe8e1cf, 0x6b5a48, 0x4a4e57, 0x9a8f7a];
const STRAW = [0xf2e3b3, 0xe8d49a, 0xf7f0dc];
const GREY = [0x8f8f8f, 0xe8e4dc, 0x3a2a20];
export const CUBAN_SHARE = 0.2;
/** What is on the legs: long trousers, shorts, a skirt. */
export const LEGS = ['long', 'shorts', 'skirt'];

function stream(seed) {
  let a = (seed >>> 0) || 1;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * A person's look from a whole number: { skin, hair, hairStyle, hat, top, sleeves ('long' | 'short'), bottom, legs,
 * shoes, pack (a bag on the back), h (height, 1 is 1.75 m), w (build) }. Colours are hex numbers.
 */
export function lookOf(seed, { warm = false } = {}) {
  const r = stream(seed * 2654435761 + 97);
  const pick = (list) => list[Math.floor(r() * list.length)];
  const skin = pick(SKIN);
  if (warm) {
    // (Its own stream, so the other people of a warm town look as they would anywhere.)
    const c = stream(seed * 40503 + 7);
    const of = (list) => list[Math.floor(c() * list.length)];
    if (c() < CUBAN_SHARE) {
      const woman = c() < 0.3;
      return { skin, hair: of(GREY), hairStyle: 'straw', hat: of(STRAW), top: of(GUAYABERAS), sleeves: 'short', bottom: of(SLACKS), legs: woman ? 'skirt' : 'long', shoes: of([0x7a4b2e, 0xf1f1ee]), pack: false, cigar: !woman && c() < 0.55, cuban: true, h: 0.9 + c() * 0.14, w: 0.98 + c() * 0.2 };
    }
  }
  const style = r();
  // Most have short or long hair; a few a cap or a knitted hat; now and then a bald head.
  const hairStyle = style < 0.42 ? 'short' : style < 0.74 ? 'long' : style < 0.86 ? 'cap' : style < 0.95 ? 'beanie' : 'none';
  const legsRoll = r();
  const legs = legsRoll < 0.68 ? 'long' : legsRoll < 0.86 ? 'shorts' : 'skirt';
  return {
    skin,
    hair: pick(HAIR),
    hairStyle,
    hat: pick(HATS),
    top: pick(TOPS),
    sleeves: r() < 0.6 ? 'long' : 'short',
    bottom: pick(BOTTOMS),
    legs,
    shoes: pick(SHOES),
    pack: r() < 0.22,
    h: 0.9 + r() * 0.2,
    w: 0.9 + r() * 0.22,
  };
}

/** The rider (him): a yellow jacket, jeans, a red cap, white shoes and a dark bag, so he reads from behind at a glance. */
export const HERO_LOOK = { skin: 0xe0b48f, hair: 0x3a2a20, hairStyle: 'cap', hat: 0xc8102e, top: 0xf2b705, sleeves: 'long', bottom: 0x27405e, legs: 'long', shoes: 0xf1f1ee, pack: true, packColor: 0x1f2937, h: 1.04, w: 1.0 };
