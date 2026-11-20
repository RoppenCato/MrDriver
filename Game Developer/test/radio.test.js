// Group 11 of Robin's second list (2026-11-20): the town's radio, looked up through an API. The radio is off until
// tapped, asks Sveriges Radio's open API once for the channel's live stream, and says so when it cannot.
import { afterEach, describe, expect, it } from 'vitest';
import { createRadio, pickChannel, RADIO_CHANNEL } from '../src/audio/radio.js';

const answer = { channels: [{ id: 164, name: 'P3', liveaudio: { url: 'https://example.org/p3.mp3' } }, { id: 222, name: 'P4 Östergötland', liveaudio: { url: 'https://example.org/222.mp3' } }, { id: 9, name: 'Osäker', liveaudio: { url: 'http://example.org/x.mp3' } }] };

describe('the radio', () => {
  afterEach(() => {
    delete globalThis.fetch;
    delete globalThis.Audio;
  });

  it('has a local channel for each town, found by its name in the answer, only over a safe address', () => {
    expect(RADIO_CHANNEL.norrkoping).toBe('P4 Östergötland');
    expect(RADIO_CHANNEL.knivsta).toBe('P4 Uppland');
    expect(pickChannel(answer, 'P4 Östergötland')).toEqual({ name: 'P4 Östergötland', url: 'https://example.org/222.mp3' });
    expect(pickChannel(answer, 'P4 Uppland')).toBe(null);
    expect(pickChannel(answer, 'Osäker')).toBe(null);
    expect(pickChannel(null, 'P3')).toBe(null);
  });

  it('is off until tapped, asks once, plays the stream, and a second tap turns it off', async () => {
    let asked = 0;
    const played = [];
    globalThis.fetch = async (url) => {
      asked++;
      expect(url).toMatch(/^https:\/\/api\.sr\.se\//);
      return { ok: true, json: async () => answer };
    };
    globalThis.Audio = class {
      async play() {
        played.push(this.src);
        this.playing = true;
      }
      pause() {
        played.push('pause');
      }
    };
    const radio = createRadio({ volume: () => 0.4 });
    expect(radio.on).toBe(false);
    expect(asked).toBe(0);
    expect(await radio.toggle('norrkoping')).toEqual({ on: true, name: 'P4 Östergötland' });
    expect(played).toEqual(['https://example.org/222.mp3']);
    expect(await radio.toggle('norrkoping')).toEqual({ on: false });
    expect(await radio.toggle('norrkoping')).toMatchObject({ on: true });
    expect(asked).toBe(1);
    expect(played).toEqual(['https://example.org/222.mp3', 'pause', 'https://example.org/222.mp3']);
  });

  it('says so when there is no channel, no network, or the sound is off', async () => {
    globalThis.Audio = class {
      async play() {}
      pause() {}
    };
    globalThis.fetch = async () => ({ ok: true, json: async () => answer });
    expect((await createRadio().toggle('elsewhere')).error).toMatch(/Ingen lokalradio/);
    expect((await createRadio().toggle('knivsta')).error).toMatch(/Ingen lokalradio/);
    globalThis.fetch = async () => {
      throw new Error('offline');
    };
    expect((await createRadio().toggle('norrkoping')).error).toMatch(/gick inte att nå/);
    let asked = 0;
    globalThis.fetch = async () => {
      asked++;
      return { ok: true, json: async () => answer };
    };
    expect((await createRadio({ muted: true }).toggle('norrkoping')).error).toMatch(/avstängt/);
    expect(asked).toBe(0);
  });
});
