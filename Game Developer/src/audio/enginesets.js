// The recorded engines: which loops make up each one (audio/engine.js plays them). A set:
//   idle, redline   the engine's own revs standing still and at the top of a gear (per minute)
//   gain            how loud the whole set is against the others (1 = as levelled)
//   layers          the loops: { file (under public/audio/), rpm (the revs it was recorded at), load ('on' pulling,
//                   'off' coasting, or left out), gain, loop: [start, end] in seconds if not the whole file }
// Which car has which set is the cars' own data (`sound` in data/cars.js, read by `soundOf`). A car whose set is not
// here, or whose files have not come, keeps the engine made in code (audio/sound.js).
// Where every file comes from, its author and its licence: public/audio/CREDITS.md.
export const ENGINE_SETS = {};
