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
