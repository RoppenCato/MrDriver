// The car radio (Robin, 2026-11-20: a city radio; 2026-12-22: "look for other radio channels that can be used, so
// we have music channels as well"): Sveriges Radio, live. The town's own P4 first, then the channels that are
// mostly music. Each is played straight from Sveriges Radio's servers by the phone: nothing is copied or kept.
// Off until he taps it; silent with `?mute=1`.
//
// The addresses are the fixed ones Sveriges Radio publishes itself ("Länkar till ljudströmmar", "till exempel för
// internetradioapparater": om.sverigesradio.se/lankar-till-ljudstrommar-for-alla-kanaler, read 2026-12-22), in MP3
// at 96 kbps: it plays in every browser and is about 43 MB an hour. Until 2026-12-22 the address was asked for
// from Sveriges Radio's open API (api.sr.se); they said on 2026-12-21 that the API is being closed
// (sverigesradio.se/artikel/sveriges-radios-oppna-api-avvecklas), so the game no longer asks it. The same page
// says they point listeners first to their own platforms: whether the radio stays is Robin's to say.
// Other stations were looked at the same day and are not here: the ones that fit best say in writing that other
// apps may not play them, or say nothing either way (docs/state/sound.md, "The radio").

import { STATIONS } from './stations.js';

/** A channel's live stream. */
export const streamOf = (code) => `https://live1.sr.se/${code}-mp3-96`;

/** The local channel by town: [code, name]. A town abroad has none. */
export const RADIO_LOCAL = {
  norrkoping: ['p4ostg', 'P4 Östergötland'],
  knivsta: ['p4uppl', 'P4 Uppland'],
  ornskoldsvik: ['p4vnrl', 'P4 Västernorrland'],
};

/** The channels that are mostly music, in the order they come on the dial (the order and the notes are mine). */
export const RADIO_MUSIC = [
  ['p3', 'P3', 'ny pop och hiphop'],
  ['p4plus', 'P4 Plus', 'äldre hits'],
  ['dingata', 'P3 Din gata', 'hiphop och r&b'],
  ['p2', 'P2', 'klassiskt och jazz'],
];

/** The dial in a town: its own channel first if it has one, then the music channels. */
export function channelsFor(town) {
  const local = RADIO_LOCAL[town];
  const list = local ? [[local[0], local[1], 'lokalradio: musik, nyheter och prat']] : [];
  return [...list, ...RADIO_MUSIC].map(([id, name, note]) => ({ id, name, note, url: streamOf(id) }));
}

/**
 * The game's own stations (Robin, 2026-12-22: "add the free songs to the station"): free songs played from the
 * game's own files, one after the other (audio/stations.js; who made them: public/audio/MUSIC-CREDITS.md). They come
 * first on the dial, in every town, then Sveriges Radio's.
 */
export function dialFor(town) {
  return [...STATIONS.map((s) => ({ ...s, own: true })), ...channelsFor(town)];
}

/**
 * Where a station is at `seconds` on the clock: its songs go round and round, so tuning in lands in the middle of
 * a song, as on a real radio. Returns { index, at } (which song, how far in). A song with under ten seconds left
 * is skipped to the start of the next. Pure.
 */
export function whereAt(tracks, seconds) {
  const total = tracks.reduce((t, x) => t + x.seconds, 0);
  if (!tracks.length || !(total > 0)) return { index: 0, at: 0 };
  let pos = ((seconds % total) + total) % total;
  for (let i = 0; i < tracks.length; i++) {
    if (pos < tracks[i].seconds) return pos > tracks[i].seconds - 10 ? { index: (i + 1) % tracks.length, at: 0 } : { index: i, at: Math.floor(pos) };
    pos -= tracks[i].seconds;
  }
  return { index: 0, at: 0 };
}

/**
 * @param muted the game runs silent (`?mute=1`)
 * @param volume () => the radio's level, 0..1
 * @param onTrack (track, station) => told when one of the game's own stations goes on to its next song
 * @param clock () => seconds, the clock a station's place is read from
 * @param base where the game's own songs are, with a slash at the end
 */
export function createRadio({ muted = false, volume = () => 0.6, onTrack = null, clock = () => Date.now() / 1000, base = 'audio/' } = {}) {
  let audio = null;
  let playing = null; // the channel's id

  function stop() {
    playing = null;
    if (!audio) return;
    audio.onended = null;
    audio.pause();
    // (A paused stream keeps coming down the line: let go of it, or a phone burns its data.)
    if (audio.removeAttribute) audio.removeAttribute('src');
    if (audio.load) audio.load();
  }

  /** One of the game's own stations: from where it is on the clock, then song after song. */
  async function playOwn(station) {
    const tracks = station.tracks;
    // (Each station from its own place on the clock, so the three are never at the same point of their rounds.)
    const w = whereAt(tracks, clock() + STATIONS.findIndex((s) => s.id === station.id) * 97);
    const start = (i, at = 0) => {
      // (`#t=`: the browser starts the file that far in, without fetching what comes before.)
      audio.src = base + tracks[i].file + (at > 0 ? `#t=${at}` : '');
      audio.volume = Math.max(0, Math.min(1, volume()));
      audio.onended = () => {
        if (playing !== station.id) return;
        const next = (i + 1) % tracks.length;
        start(next);
        Promise.resolve(audio.play()).catch(() => stop());
        if (onTrack) onTrack(tracks[next], station);
      };
    };
    try {
      if (!audio) audio = new Audio();
      start(w.index, w.at);
      await audio.play();
      playing = station.id;
      return { on: true, own: true, name: station.name, note: station.note, track: tracks[w.index] };
    } catch {
      stop();
      return { on: false, error: 'Stationen gick inte att spela just nu.' };
    }
  }

  return {
    get on() {
      return !!playing;
    },
    /** The id of the channel playing now, or null. */
    get channel() {
      return playing;
    },
    /**
     * Plays a channel of `dialFor`: one of the game's own stations or one of Sveriges Radio's. Returns
     * { on: true, name, note } (and `own`, `track` for the game's own) or { on: false, error }.
     */
    async play(channel) {
      stop();
      if (muted) return { on: false, error: 'Ljudet är avstängt.' };
      if (channel && channel.tracks && channel.tracks.length) return playOwn(channel);
      if (!channel || !/^https:\/\//.test(channel.url || '')) return { on: false, error: 'Ingen radio för den här stan.' };
      try {
        if (!audio) audio = new Audio();
        audio.src = channel.url;
        audio.volume = Math.max(0, Math.min(1, volume()));
        await audio.play();
        playing = channel.id;
        return { on: true, name: channel.name, note: channel.note };
      } catch {
        stop();
        return { on: false, error: 'Radion gick inte att nå just nu.' };
      }
    },
    setVolume(v) {
      if (audio) audio.volume = Math.max(0, Math.min(1, v));
    },
    off: stop,
  };
}
