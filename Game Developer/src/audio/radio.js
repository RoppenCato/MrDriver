// The car radio (Robin, 2026-11-20: a city radio, looked up through an API): the town's local channel of Sveriges
// Radio, live. The channel's stream address is asked for from Sveriges Radio's open API (api.sr.se, which answers
// any web page) the first time the radio is turned on, and played straight from their servers by the phone: nothing
// is copied or kept. Off until he taps it; silent with `?mute=1`. What the API's page says (read 2026-11-21): the
// API "underhålls inte längre men går att använda tillsvidare", and its material may not be used in a way that
// could harm Sveriges Radio's independence or credibility. The full terms' page gave an error and was not read:
// whether the radio stays is Robin's to say.
const API = 'https://api.sr.se/api/v2/channels?format=json&pagination=false';
/** The local channel by town. */
export const RADIO_CHANNEL = { norrkoping: 'P4 Östergötland', knivsta: 'P4 Uppland' };

/** The channel's name and live stream out of the API's answer, or null. */
export function pickChannel(answer, name) {
  const c = ((answer && answer.channels) || []).find((x) => x.name === name);
  return c && c.liveaudio && /^https:\/\//.test(c.liveaudio.url || '') ? { name: c.name, url: c.liveaudio.url } : null;
}

export function createRadio({ muted = false, volume = () => 0.6 } = {}) {
  let audio = null;
  let on = false;
  const found = new Map();

  async function channel(town) {
    const name = RADIO_CHANNEL[town];
    if (!name) return null;
    if (found.has(name)) return found.get(name);
    const res = await fetch(API);
    if (!res.ok) throw new Error(`radio ${res.status}`);
    const c = pickChannel(await res.json(), name);
    if (c) found.set(name, c);
    return c;
  }

  return {
    get on() {
      return on;
    },
    /** Turns the radio on (the town's channel) or off. Returns { on, name } or { on: false, error }. */
    async toggle(town) {
      if (on) {
        on = false;
        if (audio) audio.pause();
        return { on };
      }
      if (muted) return { on: false, error: 'Ljudet är avstängt.' };
      try {
        const c = await channel(town);
        if (!c) return { on: false, error: 'Ingen lokalradio för den här stan.' };
        if (!audio) audio = new Audio();
        audio.src = c.url;
        audio.volume = Math.max(0, Math.min(1, volume()));
        await audio.play();
        on = true;
        return { on, name: c.name };
      } catch {
        on = false;
        return { on: false, error: 'Radion gick inte att nå just nu.' };
      }
    },
    setVolume(v) {
      if (audio) audio.volume = Math.max(0, Math.min(1, v));
    },
    off() {
      on = false;
      if (audio) audio.pause();
    },
  };
}
