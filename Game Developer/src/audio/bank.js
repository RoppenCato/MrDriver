// Recorded sounds (Robin, 2026-12-22: "search online for good free sounds to use... We need to make the game sound
// better"): the files under public/audio, fetched and decoded the first time one is asked for and kept after.
// A sound that has not come yet, or never comes (no network, a file missing), plays nothing: `play` answers false and
// the caller's stand-in made in code plays instead, so nothing in the game waits for a file.
// Where every file comes from, its author and its licence: public/audio/CREDITS.md.

/**
 * @param ctx the sound device (an AudioContext)
 * @param base where the files are, with a slash at the end
 * @param fetcher how a file is fetched: (url) => Promise<{ ok, arrayBuffer() }>
 */
export function createBank(ctx, { base = 'audio/', fetcher = (u) => fetch(u) } = {}) {
  const got = new Map(); // file → AudioBuffer, or null when it could not be had
  const waits = new Map();

  /** The file's sound, decoded; null if it cannot be had. Asked for once, however many ask. */
  function load(file) {
    if (got.has(file)) return Promise.resolve(got.get(file));
    if (waits.has(file)) return waits.get(file);
    const p = (async () => {
      let buf = null;
      try {
        const res = await fetcher(base + file);
        if (res && res.ok) buf = await ctx.decodeAudioData(await res.arrayBuffer());
      } catch {
        buf = null;
      }
      got.set(file, buf || null);
      waits.delete(file);
      return buf || null;
    })();
    waits.set(file, p);
    return p;
  }

  /** The sound if it is here already (and asks for it if not): an AudioBuffer or null. */
  function get(file) {
    if (got.has(file)) return got.get(file);
    load(file);
    return null;
  }

  /**
   * Plays one of `files` (picked by chance: the variations of a hit) once into `out`. Returns false when none of
   * them is here yet, so the caller plays its stand-in. `rate` its speed (1 = as recorded), `spread` how far the
   * speed may stray each time (0.06 = six per cent up or down), so the same hit never sounds twice the same.
   */
  function play(files, out, { gain = 1, rate = 1, spread = 0, when = 0, rng = Math.random } = {}) {
    const list = (Array.isArray(files) ? files : [files]).filter((f) => get(f));
    if (!list.length) return false;
    const buf = got.get(list[Math.floor(rng() * list.length) % list.length]);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.value = rate * (1 + (rng() * 2 - 1) * spread);
    const g = ctx.createGain();
    g.gain.value = gain;
    src.connect(g).connect(out);
    src.start(when || ctx.currentTime);
    return true;
  }

  return { load, get, play, has: (file) => !!got.get(file) };
}
