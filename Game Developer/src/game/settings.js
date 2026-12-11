// The player's settings on the device, apart from the game's save: under one key with a version and a migration a
// step (the template's rule); a broken or missing one gives the defaults, never a crash.

const KEY = 'mrdriver.settings';
export const SETTINGS_VERSION = 1;

export function defaultSettings() {
  return {
    v: SETTINGS_VERSION,
    quality: 'auto', // 'auto' | 'high' | 'medium' | 'low'
    detected: null, // the level auto mode settled on last time
    detectedScale: null, // the picture's size auto mode settled on last time, when under 1 (view/quality.js, SCALES)
    volume: { master: 0.8, music: 0.6, sfx: 0.9 },
    controls: 'stick', // 'stick' | 'pedals' (Robin, 2026-11-05: the stick, "kind of like a joystick"; the pedals before)
    stickSide: 'right', // where the stick's pad sits: 'left' | 'middle' | 'right' (Robin, 2026-11-05: "move it to left, middle or right in menu"; the right is mine)
    navMode: 'full', // the navigation: 'full' (the line on the road and the turn sign) | 'simple' (the sign near a turn) | 'off' (Robin, 2026-11-10)
    startHints: 0, // how many times the driving hint was shown at a start (three, then no more)
    steering: 'touch', // 'touch' | 'tilt'
    sensitivity: 1,
    fuelWear: true,
    song: 'solsken', // the music while driving: 'solsken' | 'kvall' | 'landsvag' | 'off' (Robin, 2026-11-23; the default is mine)
    howtoSeen: false, // "Så spelar du" shown once at the first start (step 17)
  };
}

const MIGRATIONS = {
  // 0 → 1: the first version; nothing to move.
};

/** Reads the settings from a storage (localStorage by default); defaults when missing or unreadable. */
export function loadSettings(storage = safeStorage()) {
  try {
    const raw = storage && storage.getItem(KEY);
    if (!raw) return defaultSettings();
    let s = JSON.parse(raw);
    if (!s || typeof s !== 'object') return defaultSettings();
    let v = s.v || 0;
    while (v < SETTINGS_VERSION) {
      const m = MIGRATIONS[v];
      if (m) s = m(s);
      v++;
      s.v = v;
    }
    const d = defaultSettings();
    return { ...d, ...s, volume: { ...d.volume, ...(s.volume || {}) } };
  } catch {
    return defaultSettings();
  }
}

export function saveSettings(settings, storage = safeStorage()) {
  try {
    if (storage) storage.setItem(KEY, JSON.stringify(settings));
    return true;
  } catch {
    return false;
  }
}

function safeStorage() {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null;
  }
}
