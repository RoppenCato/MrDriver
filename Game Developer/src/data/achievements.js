// The achievements (Robin, 2026-11-21: he asked for a list of achievements "with different goals and challenges.
// Some of the vehicles can come from there, like some fancy cars but also fun stupid ones. They should fit their
// respective achievement theme, like winning 10, 25, 50 races gets you race cars. Finding certain fun vehicles on
// the map (that are a bit hidden and out of the way) could make them unlock. When unlocked you should be able to
// buy them after that."). Each is a goal counted from the save, with a reward: money, or a vehicle unlocked at the
// dealer (it is still bought there). Which goals, how many and what each gives are mine (Arthur, GD). Pure data
// and pure functions; the rules (rules/game.js) hand the rewards out.

/** The vehicles that stand hidden in the town, found by stopping at them: the model's id, and a hint. */
export const HIDDEN = [
  { id: 'mower', hint: 'Den står vid en park långt från centrum.' },
  { id: 'golfbil', hint: 'Den står vid en idrottsplan i utkanten av stan.' },
  { id: 'glassbil', hint: 'Den står i slutet av en återvändsgata, längst ut i stan.' },
  // Three more (Robin, 2026-11-21: "Do 4, 5 and 8"; 8 was more hidden vehicles and more goals).
  { id: 'kundvagn', hint: 'Den står vid en mataffär långt från centrum.' },
  { id: 'traktor', hint: 'Den står vid en åker utanför stan.' },
  { id: 'polis', hint: 'Den står i slutet av en återvändsgata, långt från de andra.' },
];

const wins = (s) => s.stats.raceWins || 0;
const found = (s) => (s.found || []).length;

/**
 * { id, group, icon, name, text, goal, of(state) → how far he is, and one of: money (kr), unlock (a vehicle's id) }.
 * `hint`: where to look, for a find.
 */
export const ACHIEVEMENTS = [
  // Races won (first against other cars, or three stars against the clock): race cars.
  { id: 'win10', group: 'Gatulopp', icon: '🏁', name: 'Vinnare', text: 'Vinn 10 gatulopp', goal: 10, of: wins, unlock: 'rally' },
  { id: 'win25', group: 'Gatulopp', icon: '🏆', name: 'Mästare', text: 'Vinn 25 gatulopp', goal: 25, of: wins, unlock: 'formel' },
  { id: 'win50', group: 'Gatulopp', icon: '🚀', name: 'Legend', text: 'Vinn 50 gatulopp', goal: 50, of: wins, unlock: 'raket' },
  // Jobs done: money, then the car a driver for hire dreams of.
  { id: 'jobs10', group: 'Jobb', icon: '💼', name: 'På väg', text: 'Gör 10 jobb', goal: 10, of: (s) => s.stats.jobs, money: 3000 },
  { id: 'jobs50', group: 'Jobb', icon: '💼', name: 'Flitig', text: 'Gör 50 jobb', goal: 50, of: (s) => s.stats.jobs, money: 10000 },
  { id: 'jobs100', group: 'Jobb', icon: '🎩', name: 'Privatchaufför', text: 'Gör 100 jobb', goal: 100, of: (s) => s.stats.jobs, unlock: 'limo' },
  // The hidden vehicles: each found is its own, and all of them pay.
  ...HIDDEN.map((h) => ({ id: `find:${h.id}`, group: 'Gömda fordon', icon: '🔎', name: null, model: h.id, text: 'Hitta den i stan', hint: h.hint, goal: 1, of: (s) => ((s.found || []).includes(h.id) ? 1 : 0), unlock: h.id })),
  { id: 'findAll', group: 'Gömda fordon', icon: '🗝️', name: 'Skattletare', text: 'Hitta alla gömda fordon', goal: HIDDEN.length, of: found, money: 20000 },
  // Tricks and jumps (the skatepark and the ramps): a bicycle and a board made for it, that jump higher.
  { id: 'trick25', group: 'Trick och hopp', icon: '🛹', name: 'Trixare', text: 'Gör 25 trick i luften', goal: 25, of: (s) => s.stats.tricks || 0, unlock: 'bmx' },
  { id: 'trick100', group: 'Trick och hopp', icon: '🤸', name: 'Proffs', text: 'Gör 100 trick i luften', goal: 100, of: (s) => s.stats.tricks || 0, unlock: 'proboard' },
  { id: 'grind20', group: 'Trick och hopp', icon: '🛹', name: 'Räckesåkare', text: 'Grinda 20 räcken med en bräda. Hoppa upp på ett räcke i skateparken.', goal: 20, of: (s) => s.stats.grinds || 0, money: 3000 },
  { id: 'air', group: 'Trick och hopp', icon: '🪽', name: 'Flygare', text: 'Var i luften i 1,5 sekunder i ett enda hopp. Ta en stor ramp med en snabb bil.', goal: 1, of: (s) => ((s.stats.bestAir || 0) >= 1.5 ? 1 : 0), money: 4000 },
  // A vehicle's own jobs: the bus's rounds, the ice-cream van's, the mower's lawns.
  { id: 'tours20', group: 'Jobb', icon: '🍦', name: 'Arbetsmyra', text: 'Gör 20 turer med bussen, glassbilen eller gräsklipparen', goal: 20, of: (s) => s.stats.tours || 0, money: 8000 },
  // The town: its sights, the road itself.
  { id: 'gators10', group: 'Everglades', icon: '🐊', name: 'Alligatorspanare', text: 'Hitta 10 alligatorer. Hyr en sumpbåt i Everglades och kör nära dem.', goal: 10, of: (s) => (s.gators || []).length, money: 3000 },
  { id: 'bridge200', group: 'The Keys', icon: '🌉', name: 'Brofart', text: 'Kör 200 km/h på Sjumilabron, på vägen ner till Key West', goal: 200, of: (s) => Math.min(200, s.stats.bridgeTop || 0), money: 4000 },
  { id: 'bridge300', group: 'The Keys', icon: '🚀', name: 'Över havet i 300', text: 'Kör 300 km/h på Sjumilabron', goal: 300, of: (s) => Math.min(300, s.stats.bridgeTop || 0), money: 15000 },
  { id: 'gators40', group: 'Everglades', icon: '🐊', name: 'Träskets kung', text: 'Hitta 40 alligatorer', goal: 40, of: (s) => (s.gators || []).length, money: 12000 },
  { id: 'meet3', group: 'Rikedom', icon: '🚘', name: 'Snyggast på träffen', text: 'Vinn 3 bilträffar', goal: 3, of: (s) => s.stats.meetWins || 0, money: 6000 },
  { id: 'sights30', group: 'Stan', icon: '🗺️', name: 'Norrköpingskännare', text: 'Hitta 28 kända platser i stan', goal: 28, of: (s) => (s.sights || []).length, money: 15000 },
  { id: 'sights', group: 'Stan', icon: '📸', name: 'Turist', text: 'Hitta 13 sevärdheter', goal: 13, of: (s) => (s.sights || []).length, unlock: 'buss' },
  { id: 'km100', group: 'Stan', icon: '🛣️', name: 'Långkörare', text: 'Kör 100 km', goal: 100, of: (s) => Math.floor(s.stats.km), money: 5000 },
  { id: 'coins300', group: 'Stan', icon: '🪙', name: 'Myntsamlare', text: 'Plocka 300 mynt längs vägarna', goal: 300, of: (s) => s.stats.coins || 0, money: 5000 },
  { id: 'knock100', group: 'Stan', icon: '🚧', name: 'Bråkstake', text: 'Kör ner 100 koner, tunnor, skyltar och stolpar', goal: 100, of: (s) => s.stats.knocked || 0, money: 3000 },
  // Money and the garage: the fancy one.
  { id: 'own5', group: 'Rikedom', icon: '🅿️', name: 'Samlare', text: 'Äg 5 fordon samtidigt', goal: 5, of: (s) => s.cars.length, money: 5000 },
  { id: 'rich', group: 'Rikedom', icon: '👑', name: 'Guldkant', text: 'Tjäna 500 000 kr sammanlagt', goal: 500000, of: (s) => Math.floor(s.stats.earned), unlock: 'guld' },
];
export const ACHIEVEMENT_BY_ID = Object.fromEntries(ACHIEVEMENTS.map((a) => [a.id, a]));

/** The achievement that unlocks a vehicle, or undefined. */
export const unlockedBy = (modelId) => ACHIEVEMENTS.find((a) => a.unlock === modelId);

/** How he stands on each: [{ ...achievement, n (clamped to the goal), done }]. */
export function achievementProgress(state) {
  const got = new Set(state.ach || []);
  return ACHIEVEMENTS.map((a) => ({ ...a, n: Math.max(0, Math.min(a.goal, a.of(state))), done: got.has(a.id) }));
}

/** The achievements reached and not yet handed out. */
export function achievementsDue(state) {
  const got = new Set(state.ach || []);
  return ACHIEVEMENTS.filter((a) => !got.has(a.id) && a.of(state) >= a.goal);
}
