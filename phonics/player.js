// Short recorded sounds and time-indexed British English reading tracks.
// A new card or gesture cancels both the current clip and any outstanding load.
(() => {
  'use strict';
  const base = new URL('.', document.currentScript.src);
  const buffers = new Map();
  let context, active, epoch = 0, speechEnd;
  function unlock() {
    try {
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
  function load(key, url) {
    if (!buffers.has(key)) {
      const promise = fetch(url).then(r => {
        if (!r.ok) throw Error('Audio unavailable');
        return r.arrayBuffer();
      }).then(data => context.decodeAudioData(data)).catch(error => {
        buffers.delete(key);
        throw error;
      });
      // Each decoded minute of audio takes about 11 MB. Keep only the
      // last two word tracks in memory on mobile, alongside the tiny sounds.
      if (typeof key === 'number') {
        const tracks = [...buffers.keys()].filter(k => typeof k === 'number');
        if (tracks.length >= 2) buffers.delete(tracks[0]);
      }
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
  async function clip({sound, text}, token, onStart) {
    const [file, start = 0, duration] = window.PhonicsWords?.[text] || [];
    try {
      const url = sound ? window.PhonicsAudio?.[sound] : file != null &&
        new URL('audio/words-' + file + '.mp3', base).href;
      if (!context || !url) throw Error('No recording');
      const buffer = await load(sound || file, url);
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
        source.start(0, start, duration ?? buffer.duration);
        onStart();
      });
    } catch (err) {
      if (token !== epoch) return;
      // Never pass a letter or digraph to a voice that would spell it out.
      if (!text) throw err;
      onStart();
      await speak(text);
    }
  }
  async function play(sequence, highlight, finish) {
    stop();
    unlock();
    const token = epoch;
    try {
      // Start fetching the whole word during the first sound, even on a cold visit.
      const last = sequence[sequence.length - 1];
      const file = window.PhonicsWords?.[last.text]?.[0];
      if (sequence.length > 1 && context && file != null) {
        load(file,new URL('audio/words-' + file + '.mp3',base).href).catch(() => {});
      }
      for (let i = 0; i < sequence.length; i++) {
        if (epoch !== token) return;
        const item = sequence[i];
        await clip(item,token,() => highlight(item));
        if (epoch !== token) return;
        const next = sequence[i+1];
        if (next) await new Promise(resolve => setTimeout(resolve,next.text ? 260 : 110));
      }
      if (epoch === token) finish(true);
    } catch {
      if (epoch === token) finish(false);
    }
  }
  window.ReadingAudio = {play, stop, unlock};
})();
