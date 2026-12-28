// Short recorded sounds and time-indexed British English reading tracks.
// A new card or gesture cancels both the current clip and any outstanding load.
(() => {
  'use strict';
  const maths = document.body.dataset.subject === 'maths'; // the maths pages use this file too
  const base = new URL(maths ? '../maths/' : '.', document.currentScript.src);
  const files = new Map(); // fetched, waiting to be decoded
  const buffers = new Map();
  let context, active, epoch = 0, speechEnd;
  function unlock() {
    try {
      // Play even when an iPhone's silent switch is on. A spelling card is no use without its word.
      if (navigator.audioSession) navigator.audioSession.type = 'playback';
      context ??= new (window.AudioContext || window.webkitAudioContext)();
      if (context.state !== 'running') context.resume().catch(() => {});
    } catch { /* The reader can still use speech synthesis for words. */ }
  }
  function stop() {
    ++epoch;
    if (active) { active.stop(); active = null; }
    if (speechEnd) {
      speechEnd();
      window.speechSynthesis.cancel();
    }
  }
  // Where a recording lives: a letter sound, a timed part of this lesson's file,
  // or a timed part of the shared Reception files listed in words.js.
  function find({sound, text, clip, track}) {
    if (sound) return {key:sound, url:window.PhonicsAudio?.[sound], start:0};
    if (clip && track) return {key:track, url:new URL('audio/' + track, base).href, start:clip[0], length:clip[1], long:true};
    const [file, start, length] = window.PhonicsWords?.[text] || [];
    return file == null ? {} : {key:'words-' + file, url:new URL('audio/words-' + file + '.mp3', base).href, start, length, long:true};
  }
  function fetchFile(url) {
    return fetch(url).then(r => {
      if (!r.ok) throw Error('Audio unavailable');
      return r.arrayBuffer();
    });
  }
  // Fetch a file before it is needed, so the first tap answers straight away.
  function warm(item) {
    const {key, url, long} = find(item);
    if (!long || files.has(key) || buffers.has(key)) return;
    const file = fetchFile(url);
    file.catch(() => files.delete(key));
    files.set(key, file);
  }
  function load({key, url, long}) {
    if (!buffers.has(key)) {
      const promise = (files.get(key) || fetchFile(url)).then(data => {
        files.delete(key);
        return context.decodeAudioData(data);
      }).catch(error => {
        buffers.delete(key);
        throw error;
      });
      // Each decoded minute of audio takes about 11 MB. Keep only the
      // last two long tracks in memory on mobile, alongside the tiny sounds.
      // Maths keeps more, because its numbers are in twelve short files.
      if (long) {
        const tracks = [...buffers].filter(([,b]) => b.long);
        if (tracks.length >= (maths ? 14 : 2)) buffers.delete(tracks[0][0]);
      }
      promise.long = long;
      buffers.set(key, promise);
    }
    return buffers.get(key);
  }
  function speak(text) {
    return new Promise((resolve, reject) => {
      const synth = window.speechSynthesis;
      if (!synth) return reject(Error('No voice'));
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = 'en-GB';
      utterance.rate = 0.8;
      const voice = synth.getVoices().find(v => v.lang.replace('_','-') === 'en-GB' && v.localService);
      if (voice) utterance.voice = voice;
      const done = err => {
        if (speechEnd !== done) return;
        speechEnd = null;
        if (err) reject(err); else resolve();
      };
      speechEnd = done;
      utterance.onend = () => done();
      utterance.onerror = done;
      synth.speak(utterance);
    });
  }
  async function clip(item, token, onStart) {
    const found = find(item);
    try {
      if (!context || !found.url) throw Error('No recording');
      const buffer = await load(found);
      if (token !== epoch) return;
      if (context.state !== 'running') await context.resume();
      if (token !== epoch) return;
      await new Promise(resolve => {
        const source = context.createBufferSource();
        active = source;
        source.buffer = buffer;
        source.connect(context.destination);
        source.onended = () => {
          if (active === source) active = null;
          source.disconnect();
          resolve();
        };
        source.start(0, found.start, found.length ?? buffer.duration);
        onStart();
      });
    } catch (err) {
      if (token !== epoch) return;
      // Never pass a letter or digraph to a voice that would spell it out.
      if (!item.text) throw err;
      onStart();
      await speak(item.text);
    }
  }
  async function play(sequence, highlight, finish) {
    stop();
    unlock();
    const token = epoch;
    try {
      // Start fetching the whole word during the first sound, even on a cold visit.
      const last = find(sequence[sequence.length - 1]);
      if (sequence.length > 1 && context && last.long) load(last).catch(() => {});
      // A maths question is joined from several files, so get them all ready first.
      if (maths && context) await Promise.all(sequence.map(find).filter(found => found.long).map(found => load(found).catch(() => {})));
      for (let i = 0; i < sequence.length; i++) {
        if (epoch !== token) return;
        const item = sequence[i];
        await clip(item,token,() => highlight(item));
        if (epoch !== token) return;
        const next = sequence[i+1];
        if (next) await new Promise(resolve => setTimeout(resolve,next.gap ?? (next.text ? 260 : 110)));
      }
      if (epoch === token) finish(true);
    } catch {
      if (epoch === token) finish(false);
    }
  }
  // Browsers only allow sound after a tap or a key press.
  const ready = () => context?.state === 'running';
  window.ReadingAudio = {play, stop, unlock, warm, ready};
})();
