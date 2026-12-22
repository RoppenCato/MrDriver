// The car radio (Robin, 2026-11-20: a city radio; 2026-12-22: "so we have music channels as well"): Sveriges Radio
// live from its own fixed addresses, the town's channel first and then the music channels. Off until tapped, one
// channel at a time, and it says so when it cannot play.
import { afterEach, describe, expect, it } from 'vitest';
import { channelsFor, createRadio, RADIO_LOCAL, RADIO_MUSIC, streamOf } from '../src/audio/radio.js';

describe('the radio', () => {
  afterEach(() => {
    delete globalThis.fetch;
    delete globalThis.Audio;
  });

  it('has the town\'s own channel first and then the music channels, each over a safe address of Sveriges Radio', () => {
    const dial = channelsFor('norrkoping');
    expect(dial.map((c) => c.name)).toEqual(['P4 Östergötland', 'P3', 'P4 Plus', 'P3 Din gata', 'P2']);
    expect(channelsFor('knivsta')[0].name).toBe('P4 Uppland');
    expect(channelsFor('ornskoldsvik')[0].name).toBe('P4 Västernorrland');
    for (const c of dial) {
      expect(c.url).toMatch(/^https:\/\/live1\.sr\.se\/[a-z0-9]+-mp3-96$/);
      expect(c.note.length).toBeGreaterThan(3);
    }
    expect(streamOf('p3')).toBe('https://live1.sr.se/p3-mp3-96');
    expect(new Set(dial.map((c) => c.id)).size).toBe(dial.length);
    expect(Object.keys(RADIO_LOCAL).length).toBe(3);
    expect(RADIO_MUSIC.length).toBe(4);
  });

  it('a town abroad has no local channel, only the music ones', () => {
    expect(channelsFor('miami').map((c) => c.id)).toEqual(['p3', 'p4plus', 'dingata', 'p2']);
  });

  it('is off until asked, plays one channel at a time, asks nobody for the address, and lets go of the stream when turned off', async () => {
    const did = [];
    globalThis.fetch = async () => {
      throw new Error('the radio must not ask for anything: the addresses are fixed');
    };
    globalThis.Audio = class {
      async play() {
        did.push(this.src);
      }
      pause() {
        did.push('pause');
      }
      removeAttribute(name) {
        did.push(`drop ${name}`);
        delete this.src;
      }
      load() {
        did.push('load');
      }
    };
    const radio = createRadio({ volume: () => 0.4 });
    const [p4, p3] = channelsFor('norrkoping');
    expect(radio.on).toBe(false);
    expect(radio.channel).toBe(null);
    expect(await radio.play(p4)).toEqual({ on: true, name: 'P4 Östergötland', note: p4.note });
    expect(radio.channel).toBe('p4ostg');
    expect(await radio.play(p3)).toMatchObject({ on: true, name: 'P3' });
    expect(radio.channel).toBe('p3');
    radio.off();
    expect(radio.on).toBe(false);
    expect(did).toEqual([p4.url, 'pause', 'drop src', 'load', p3.url, 'pause', 'drop src', 'load']);
  });

  it('says so when there is no channel, no network, or the sound is off', async () => {
    let plays = 0;
    globalThis.Audio = class {
      async play() {
        plays++;
        throw new Error('offline');
      }
      pause() {}
    };
    const [p4] = channelsFor('norrkoping');
    expect((await createRadio().play(null)).error).toMatch(/Ingen radio/);
    expect((await createRadio().play({ id: 'x', name: 'X', url: 'http://osaker.example/x.mp3' })).error).toMatch(/Ingen radio/);
    const radio = createRadio();
    expect((await radio.play(p4)).error).toMatch(/gick inte att nå/);
    expect(radio.on).toBe(false);
    expect(plays).toBe(1);
    expect((await createRadio({ muted: true }).play(p4)).error).toMatch(/avstängt/);
    expect(plays).toBe(1);
  });
});

// The game's own stations (Robin, 2026-12-22: "add the free songs to the station"): free songs from the game's own
// files, song after song, tuned in to where the station is on the clock.
describe('the game\'s own stations', () => {
  afterEach(() => {
    delete globalThis.Audio;
  });
  const fakeAudio = () => {
    const made = [];
    globalThis.Audio = class {
      constructor() {
        this.src = '';
        this.volume = 1;
        this.plays = 0;
        made.push(this);
      }
      play() {
        this.plays++;
        return Promise.resolve();
      }
      pause() {}
      removeAttribute() {
        this.src = '';
      }
      load() {}
    };
    return made;
  };

  it('come first on the dial in every town: rock, the eighties, funk, each with songs that are files of the game', async () => {
    const { dialFor } = await import('../src/audio/radio.js');
    const { STATIONS } = await import('../src/audio/stations.js');
    const { existsSync } = await import('node:fs');
    expect(dialFor('norrkoping').map((c) => c.id)).toEqual(['rock', '80', 'funk', 'p4ostg', 'p3', 'p4plus', 'dingata', 'p2']);
    expect(dialFor('miami').slice(0, 3).map((c) => c.name)).toEqual(['Radio Rock', 'Radio 80', 'Radio Funk']);
    expect(new Set(dialFor('norrkoping').map((c) => c.id)).size).toBe(8);
    for (const st of STATIONS) {
      expect(st.tracks.length, st.id).toBeGreaterThanOrEqual(3);
      for (const t of st.tracks) {
        expect(existsSync(new URL('../public/audio/' + t.file, import.meta.url)), t.file).toBe(true);
        expect(t.title.length).toBeGreaterThan(2);
        expect(t.artist.length).toBeGreaterThan(2);
        expect(t.seconds).toBeGreaterThan(60);
        // (the budget: a song under 2.5 MB, so at most three minutes)
        expect(t.seconds).toBeLessThanOrEqual(180.5);
      }
    }
    expect(existsSync(new URL('../public/audio/MUSIC-CREDITS.md', import.meta.url))).toBe(true);
  });

  it('a station is where the clock says: in the middle of a song, round and round, never in a song\'s last seconds', async () => {
    const { whereAt } = await import('../src/audio/radio.js');
    const tracks = [{ seconds: 100 }, { seconds: 200 }, { seconds: 50 }];
    expect(whereAt(tracks, 0)).toEqual({ index: 0, at: 0 });
    expect(whereAt(tracks, 42.7)).toEqual({ index: 0, at: 42 });
    expect(whereAt(tracks, 150)).toEqual({ index: 1, at: 50 });
    expect(whereAt(tracks, 350 + 150)).toEqual({ index: 1, at: 50 });
    expect(whereAt(tracks, 95)).toEqual({ index: 1, at: 0 });
    expect(whereAt(tracks, 345)).toEqual({ index: 0, at: 0 });
    expect(whereAt([], 10)).toEqual({ index: 0, at: 0 });
  });

  it('plays from the game\'s own files, goes on to the next song when one ends and says which, and stops when turned off', async () => {
    const { createRadio, dialFor } = await import('../src/audio/radio.js');
    const made = fakeAudio();
    const told = [];
    // (Each song is fetched whole into memory: here "mem:" and its address; `freed` what was let go of.)
    const fetched = [];
    const freed = [];
    const radio = createRadio({ volume: () => 0.5, clock: () => 30, onTrack: (t, st) => told.push(`${st.id}:${t.title}`), fetchSong: async (u) => (fetched.push(u), 'mem:' + u), freeSong: (u) => freed.push(u) });
    const rock = dialFor('norrkoping')[0];
    const r = await radio.play(rock);
    expect(r).toMatchObject({ on: true, own: true, name: 'Radio Rock' });
    expect(r.track).toBe(rock.tracks[0]);
    expect(radio.channel).toBe('rock');
    expect(made[0].src).toBe(`mem:audio/${rock.tracks[0].file}`);
    expect(made[0].currentTime).toBe(30);
    expect(made[0].volume).toBe(0.5);
    // Twenty seconds from its end the next song is fetched, once.
    made[0].duration = 180;
    made[0].currentTime = 100;
    made[0].ontimeupdate();
    expect(fetched.length).toBe(1);
    made[0].currentTime = 165;
    made[0].ontimeupdate();
    made[0].ontimeupdate();
    expect(fetched).toEqual([`audio/${rock.tracks[0].file}`, `audio/${rock.tracks[1].file}`]);
    await made[0].onended();
    expect(made[0].src).toBe(`mem:audio/${rock.tracks[1].file}`);
    expect(fetched.length).toBe(2);
    expect(freed).toEqual([`mem:audio/${rock.tracks[0].file}`]);
    expect(told).toEqual([`rock:${rock.tracks[1].title}`]);
    // (the breath of silence in the tap, the first song, the second)
    expect(made[0].plays).toBe(3);
    // (round to the first again after the last)
    for (let i = 0; i < rock.tracks.length - 1; i++) await made[0].onended();
    expect(made[0].src).toBe(`mem:audio/${rock.tracks[0].file}`);
    radio.off();
    expect(radio.on).toBe(false);
    expect(made[0].src).toBe('');
    expect(made[0].onended).toBeNull();
    // Every song that was fetched has been let go of.
    expect(freed.length).toBe(fetched.length);
  });

  it('is silent with the sound off, and one of Sveriges Radio\'s channels still plays after it', async () => {
    const { createRadio, dialFor } = await import('../src/audio/radio.js');
    const made = fakeAudio();
    expect(await createRadio({ muted: true }).play(dialFor('norrkoping')[0])).toEqual({ on: false, error: 'Ljudet är avstängt.' });
    const radio = createRadio({ clock: () => 0, fetchSong: async (u) => 'mem:' + u, freeSong: () => {} });
    await radio.play(dialFor('norrkoping')[1]);
    const r = await radio.play(dialFor('norrkoping')[3]);
    expect(r).toMatchObject({ on: true, name: 'P4 Östergötland' });
    expect(made[made.length - 1].src).toBe('https://live1.sr.se/p4ostg-mp3-96');
    expect(made[made.length - 1].onended).toBeNull();
  });
});

describe('a station whose song cannot be had, or that is turned off while its song is on the way', () => {
  afterEach(() => {
    delete globalThis.Audio;
  });
  it('says so, and a late song never starts', async () => {
    const { createRadio, dialFor } = await import('../src/audio/radio.js');
    const made = [];
    globalThis.Audio = class {
      constructor() {
        this.src = '';
        made.push(this);
      }
      play() {
        return Promise.resolve();
      }
      pause() {}
      removeAttribute() {
        this.src = '';
      }
      load() {}
    };
    const gone = createRadio({ fetchSong: async () => { throw new Error('offline'); }, freeSong: () => {} });
    expect(await gone.play(dialFor('miami')[0])).toEqual({ on: false, error: 'Stationen gick inte att spela just nu.' });
    expect(gone.on).toBe(false);
    let arrive;
    const freed = [];
    const slow = createRadio({ fetchSong: () => new Promise((ok) => (arrive = ok)), freeSong: (u) => freed.push(u) });
    const asked = slow.play(dialFor('miami')[2]);
    slow.off();
    arrive('mem:late');
    expect((await asked).on).toBe(false);
    expect(slow.on).toBe(false);
    expect(freed).toEqual(['mem:late']);
    expect(made[made.length - 1].src).toBe('');
  });
});
