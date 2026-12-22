// Written by tools/dev/sound-build.mjs from tools/dev/sound-recipes.mjs: change the recipe and run it, not this file.
// The recorded engines: which loops make up each one (audio/engine.js plays them). A set: idle and redline (the
// engine's own revs standing still and at the top of a gear), gain (how loud against the others), and the loops:
// { file (under public/audio/), rpm (the revs it was recorded at), load ('on' pulling, 'off' coasting, or left out),
// gain, loop: [start, end] in seconds }. Which car has which set is the cars' own data (`sound` in data/cars.js).
// Where every file comes from, its author and its licence: public/audio/CREDITS.md.
export const ENGINE_SETS = {
  // a diesel four: a BMW 120d standing, recorded outside at four speeds (GiocoSound)
  "diesel": { idle: 840, redline: 4300, gain: 1, layers: [
    {"file":"engines/diesel-1.mp3","rpm":840,"gain":0.9,"loop":[0.06,2.3537]},
    {"file":"engines/diesel-2.mp3","rpm":1476,"loop":[0.06,1.686]},
    {"file":"engines/diesel-3.mp3","rpm":2010,"loop":[0.06,2.508]},
    {"file":"engines/diesel-4.mp3","rpm":2550,"loop":[0.06,1.7074]},
  ] },
  // a small petrol four: a small car at idle (seth-m), a Hyundai Kona standing at 2200 and 2900 revs (KVV_Audio)
  "small": { idle: 850, redline: 6200, gain: 1, layers: [
    {"file":"engines/small-1.mp3","rpm":882,"gain":0.9,"loop":[0.06,2.1068]},
    {"file":"engines/small-2.mp3","rpm":2235,"loop":[0.06,2.966]},
    {"file":"engines/small-3.mp3","rpm":2913,"loop":[0.06,2.7439]},
  ] },
  // a loud petrol four: a rally car at idle, low, middle and high revs (Pól)
  "rally": { idle: 900, redline: 7200, gain: 1, layers: [
    {"file":"engines/rally-1.mp3","rpm":800,"gain":0.9,"loop":[0.06,3.0619]},
    {"file":"engines/rally-2.mp3","rpm":2256,"load":"off","loop":[0.06,3.062]},
    {"file":"engines/rally-3.mp3","rpm":2256,"load":"on","loop":[0.06,2.9754]},
    {"file":"engines/rally-4.mp3","rpm":3306,"loop":[0.06,3.008]},
  ] },
  // an American V8: an old eight at a lumpy idle (Lumamorph), a muscle car low and revving (FreeCarSoundsGaming), a Corvette LS6 held at 2900 (cr4sht3st)
  "v8": { idle: 650, redline: 6400, gain: 1, layers: [
    {"file":"engines/v8-1.mp3","rpm":548,"gain":0.9,"loop":[0.06,3.1285]},
    {"file":"engines/v8-2.mp3","rpm":1620,"loop":[0.06,1.7813]},
    {"file":"engines/v8-3.mp3","rpm":2121,"loop":[0.06,1.478]},
    {"file":"engines/v8-4.mp3","rpm":2865,"loop":[0.06,2.5399]},
    {"file":"engines/v8-5.mp3","rpm":5442,"loop":[0.06,1.1408]},
    {"file":"engines/v8-6.mp3","rpm":5982,"loop":[0.06,1.324]},
  ] },
  // a V10: an Audi R8 (the engine of the Huracán) standing, at idle and held at 2800, 3200 and 4100 revs (Jonas_Jocys)
  "v10": { idle: 850, redline: 8500, gain: 1, layers: [
    {"file":"engines/v10-1.mp3","rpm":833,"gain":0.9,"loop":[0.06,3.1176]},
    {"file":"engines/v10-2.mp3","rpm":2774,"loop":[0.06,2.9986]},
    {"file":"engines/v10-3.mp3","rpm":3230,"loop":[0.06,3.116]},
    {"file":"engines/v10-4.mp3","rpm":4068,"loop":[0.06,3.1593]},
  ] },
  // a small modern diesel four held at five speeds (Mihacappy)
  "diesel2": { idle: 820, redline: 4400, gain: 1, layers: [
    {"file":"engines/diesel2-1.mp3","rpm":822,"gain":0.9,"loop":[0.06,2.6933]},
    {"file":"engines/diesel2-2.mp3","rpm":1938,"loop":[0.06,2.5733]},
    {"file":"engines/diesel2-3.mp3","rpm":2412,"loop":[0.06,2.6553]},
    {"file":"engines/diesel2-4.mp3","rpm":2820,"loop":[0.06,2.1545]},
    {"file":"engines/diesel2-5.mp3","rpm":3384,"loop":[0.06,2.6938]},
  ] },
  // an old diesel van: a Volkswagen T4 1.9 TD at 2000 revs, one loop (grauxonen)
  "van": { idle: 900, redline: 4300, gain: 1, layers: [
    {"file":"engines/van-1.mp3","rpm":2000,"loop":[0.06,1.982]},
  ] },
  // a turbo petrol four: an Audi 2.0 TFSI standing, at idle and run slowly up to 5400 revs (Soundholder)
  "turbo4": { idle: 813, redline: 6600, gain: 1, layers: [
    {"file":"engines/turbo4-1.mp3","rpm":813,"gain":0.9,"loop":[0.06,2.3416]},
    {"file":"engines/turbo4-2.mp3","rpm":1026,"loop":[0.06,1.3764]},
    {"file":"engines/turbo4-3.mp3","rpm":3576,"loop":[0.06,0.9892]},
    {"file":"engines/turbo4-4.mp3","rpm":4308,"loop":[0.06,0.9792]},
    {"file":"engines/turbo4-5.mp3","rpm":4932,"loop":[0.06,0.9609]},
    {"file":"engines/turbo4-6.mp3","rpm":5424,"loop":[0.06,1.7835]},
  ] },
  // an old petrol four with a carburettor: a Renault 19, recorded under the bonnet at idle, 2400 and 3500 revs (lovretta)
  "oldcarb": { idle: 780, redline: 5800, gain: 1, layers: [
    {"file":"engines/oldcarb-1.mp3","rpm":768,"gain":0.9,"loop":[0.06,2.3425]},
    {"file":"engines/oldcarb-2.mp3","rpm":2445,"loop":[0.06,1.4483]},
    {"file":"engines/oldcarb-3.mp3","rpm":3531,"loop":[0.06,1.5417]},
  ] },
  // a motorbike four: a Honda CB400 standing (AlexanderChe) and a Hornet 600 ridden at 7500 revs (martian)
  "bike": { idle: 1500, redline: 12000, gain: 1, layers: [
    {"file":"engines/bike-1.mp3","rpm":2385,"loop":[0.06,2.3737]},
    {"file":"engines/bike-2.mp3","rpm":7500,"loop":[0.06,2.3954]},
  ] },
  // a big V-twin at its slow idle: a Harley (allencote)
  "harley": { idle: 1032, redline: 2700, gain: 1, layers: [
    {"file":"engines/harley-1.mp3","rpm":1032,"loop":[0.06,3.0921]},
  ] },
  // a scooter: one cylinder, one loop (Dmitry_mansurev64)
  "scooter": { idle: 1700, redline: 8200, gain: 1, layers: [
    {"file":"engines/scooter-1.mp3","rpm":3408,"loop":[0.06,3.1593]},
  ] },
  // a quad bike: one big cylinder at idle (Alex_hears_things)
  "quad": { idle: 1266, redline: 3200, gain: 1, layers: [
    {"file":"engines/quad-1.mp3","rpm":1266,"loop":[0.06,3.1013]},
  ] },
  // a bus: a diesel six at idle and at 1900 revs (Mihacappy)
  "bus": { idle: 600, redline: 2600, gain: 1, layers: [
    {"file":"engines/bus-1.mp3","rpm":600,"gain":0.9,"loop":[0.06,3.0614]},
    {"file":"engines/bus-2.mp3","rpm":1896,"loop":[0.06,2.368]},
  ] },
  // an outboard motor on a river boat at a steady speed (nomadas)
  "outboard": { idle: 1500, redline: 4700, gain: 1, layers: [
    {"file":"engines/outboard-1.mp3","rpm":3000,"loop":[0.06,3.341]},
  ] },
  // an outboard motor flat out, recorded on board (kyles)
  "outboard2": { idle: 1400, redline: 3900, gain: 1, layers: [
    {"file":"engines/outboard2-1.mp3","rpm":3000,"loop":[0.06,3.3786]},
  ] },
  // a speedboat, one loop (morganpurkis)
  "speedboat": { idle: 1500, redline: 4500, gain: 1, layers: [
    {"file":"engines/speedboat-1.mp3","rpm":3000,"loop":[0.06,3.2698]},
  ] },
  // a marine diesel (AugustSandberg)
  "marine": { idle: 800, redline: 2300, gain: 1, layers: [
    {"file":"engines/marine-1.mp3","rpm":1200,"loop":[0.06,3.3397]},
  ] },
  // a jet ski held at speed (wjauch)
  "jetski": { idle: 1700, redline: 5400, gain: 1, layers: [
    {"file":"engines/jetski-1.mp3","rpm":3600,"loop":[0.06,2.1408]},
  ] },
  // an airboat: an aero engine and its propeller (Watchforsnakes)
  "airboat": { idle: 1500, redline: 3900, gain: 1, layers: [
    {"file":"engines/airboat-1.mp3","rpm":2700,"loop":[0.06,3.1909]},
  ] },
};
