// The engine as recorded loops (Robin, 2026-12-22: "massive improvements to the engine sounds... search online for
// good free sounds... some variation and also different car sounds"). A set is a few loops of one real engine, each
// held at a steady speed (`rpm`), some of them pulling (`load: 'on'`) and some coasting (`load: 'off'`). The voice
// plays all of a set's loops at once, each sped up or slowed down to the engine's revs, and lets only the two
// nearest be heard, fading from one to the next as the revs climb; on the gas the pulling loops are heard, off it
// the coasting ones. One loop alone works too: it is simply pitched over the whole range.
// The sets themselves are data: audio/enginesets.js. Their files: public/audio/engines.

/** How far a loop may be sped up or slowed down before it stops sounding like an engine. */
export const RATE_MIN = 0.45;
export const RATE_MAX = 2.6;

/** The speed a loop recorded at `layer.rpm` is played at for the engine to sound at `rpm`. */
export const layerRate = (layer, rpm) => Math.max(RATE_MIN, Math.min(RATE_MAX, rpm / Math.max(1, layer.rpm)));

/**
 * How loud each loop of a set is (0..1) at `rpm` with `load` (0 coasting .. 1 pulling). There are two rows of
 * loops, the pulling ones and the coasting ones; a loop that says neither (an idle, or every loop of a set recorded
 * one way only) is in both. Within a row the two nearest in revs share the sound (equal power, so the fade has no
 * dip); between the rows the load decides, again with equal power, so a loop that is in both keeps its strength. Pure.
 */
export function layerGains(layers, rpm, load) {
  const k = Math.max(0, Math.min(1, load));
  const power = layers.map(() => 0);
  for (const [kind, share] of [['on', k], ['off', 1 - k]]) {
    const row = layers.map((l, i) => i).filter((i) => layers[i].load === kind || (layers[i].load !== 'on' && layers[i].load !== 'off'));
    // (a set with no loop of its own for this row: the other row's loops are simply the engine)
    const idx = layers.some((l) => l.load === kind) ? row : layers.map((l, i) => i);
    if (!idx.length || share <= 0) continue;
    const sorted = [...idx].sort((p, q) => layers[p].rpm - layers[q].rpm);
    const hi = sorted.findIndex((i) => layers[i].rpm > rpm);
    if (hi === 0) power[sorted[0]] += share;
    else if (hi < 0) power[sorted[sorted.length - 1]] += share;
    else {
      const lo = sorted[hi - 1];
      const up = sorted[hi];
      const x = (rpm - layers[lo].rpm) / Math.max(1, layers[up].rpm - layers[lo].rpm);
      power[lo] += share * Math.cos((x * Math.PI) / 2) ** 2;
      power[up] += share * Math.sin((x * Math.PI) / 2) ** 2;
    }
  }
  return power.map(Math.sqrt);
}

/** The engine's revs (per minute) from the game's 0..1: 0.08 is standing still, 1 the top of a gear. */
export const revsOf = (set, rpm01) => set.idle + (set.redline - set.idle) * Math.max(0, Math.min(1, (rpm01 - 0.08) / 0.92));

/**
 * The voice: `use(set, buffers)` starts a set's loops (silent), `update` sets the revs, the load and the level
 * each frame, `use(null)` stops them. Everything goes through one low-pass (the engine dulls when the gas is let
 * up) into `out`.
 */
export function createEngineVoice(ctx, out) {
  const tone = ctx.createBiquadFilter();
  tone.type = 'lowpass';
  tone.frequency.value = 16000;
  tone.Q.value = 0.5;
  const level = ctx.createGain();
  level.gain.value = 0;
  tone.connect(level).connect(out);
  let live = [];
  let set = null;

  function stop() {
    const t = ctx.currentTime;
    for (const l of live) {
      l.g.gain.setTargetAtTime(0, t, 0.03);
      try {
        l.src.stop(t + 0.25);
      } catch {
        // (a source that never started)
      }
    }
    live = [];
    set = null;
  }

  return {
    get set() {
      return set;
    },
    /** Starts the loops of `s` from `buffers` (one per layer, in order), or stops the voice with null. */
    use(s, buffers = []) {
      stop();
      if (!s || !s.layers.length || buffers.length < s.layers.length || buffers.some((b) => !b)) return false;
      const t = ctx.currentTime;
      set = s;
      live = s.layers.map((layer, i) => {
        const src = ctx.createBufferSource();
        src.buffer = buffers[i];
        src.loop = true;
        if (layer.loop) {
          src.loopStart = layer.loop[0];
          src.loopEnd = layer.loop[1];
        }
        const g = ctx.createGain();
        g.gain.value = 0;
        src.connect(g).connect(tone);
        // (Each loop from its own place, so two loops of one engine never start in step.)
        src.start(t, ((i * 0.37) % 1) * Math.max(0, (buffers[i].duration || 1) - 0.05));
        return { src, g, layer };
      });
      return true;
    },
    /**
     * Each frame: the revs (per minute), the load (0 coasting .. 1 pulling), how loud (0 silences it) and how
     * open the sound is (0 dull .. 1 as recorded).
     */
    update({ rpm, load, loud, open = 1 }) {
      if (!set) return;
      const t = ctx.currentTime;
      const gains = layerGains(set.layers, rpm, load);
      live.forEach((l, i) => {
        l.g.gain.setTargetAtTime(gains[i] * (l.layer.gain ?? 1), t, 0.06);
        l.src.playbackRate.setTargetAtTime(layerRate(l.layer, rpm), t, 0.05);
      });
      tone.frequency.setTargetAtTime(1200 + 14800 * Math.max(0, Math.min(1, open)), t, 0.1);
      level.gain.setTargetAtTime(Math.max(0, loud) * (set.gain ?? 1), t, 0.1);
    },
    stop,
  };
}
