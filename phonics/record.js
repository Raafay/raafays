// Optional, adult-led listening practice. Keep the microphone and clip scoped
// to this dialog. An adult judges pronunciation. We can check level and timing.
(() => {
  'use strict';
  const micIcon = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="9" y="2" width="6" height="13" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v4M9 22h6"/></svg>';
  const stopIcon = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect fill="currentColor" x="5" y="5" width="14" height="14" rx="3"/></svg>';

  // Active duration (ms) in the bundled sustained sounds, excluding silence.
  // Compare only a single distinct burst, with a generous margin for tapping.
  const lengths = {m:520,n:460,ng:450,s:520,z:380,f:390,sh:350,v:370,l:470};
  function feedback(sound, levels) {
    if (levels.length < 6) return '';
    const peak = Math.max(...levels.map(frame => frame.level));
    if (peak < .004) return 'Very quiet. Try moving closer to the microphone.';
    const target = lengths[sound];
    if (!target) return '';
    const cutoff = Math.max(.004,peak*.14);
    const active = levels.filter(frame => frame.level >= cutoff);
    if (active.length < 3 || active.length > levels.length*.85 ||
        active.some((frame,i) => i && frame.time-active[i-1].time>100)) return '';
    const length = active[active.length-1].time - active[0].time;
    if (length < target*.64) return 'Shorter than the example. Try holding the sound a little longer.';
    if (length > target*1.6) return 'Longer than the example. Listen again and try matching its length.';
    return 'Your sound lasted about as long as the example.';
  }
  function open(card, onClose) {
    const {el, icon, panel} = window.Practice;
    const model = window.ReadingAudio;
    const sound = card.example && window.phonicsMarkSound(card.value,card.example);
    const target = sound ? {sound} : {text:card.value};
    const seconds = card.value.includes(' ') ? 10 : 5;
    const sheet = panel('Record & compare', () => { dispose(); onClose?.(); });
    sheet.classList.add('record-sheet');
    const prompt = el('div','rec-prompt',card.value);
    if (card.value.length > 3) prompt.classList.add('rec-long');
    if (card.example) prompt.append(el('span','', 'as in ' + card.example));
    const privacy = el('p','rec-private','Record with a grown-up. Your clip stays on this device and clears when you close.');
    const controls = el('div','rec-controls');
    const listen = el('button','rec-model');
    const hear = el('button','rec-hear');
    const button = el('button','rec-start');
    const status = el('p','rec-status');
    status.setAttribute('role','status');
    const rating = el('div','rec-rating');
    const options = el('div','rec-options');
    const remark = el('p','rec-feedback');
    remark.setAttribute('role','status');
    rating.append(el('h3','','Parent rating'),options,remark);
    controls.append(listen,hear,button);
    sheet.append(prompt,privacy,controls,status,rating);

    let stream, recorder, timeout, monitor, context, url, run = 0, closed = false;
    const playback = new Audio();
    const available = !!(navigator.mediaDevices?.getUserMedia && window.MediaRecorder);
    const stopTracks = input => input?.getTracks().forEach(track => track.stop());

    function label(node, svg, text) {
      node.innerHTML = svg;
      node.append(text);
    }
    function silence() {
      model.stop();
      playback.pause();
      listen.removeAttribute('aria-pressed');
      hear.removeAttribute('aria-pressed');
    }
    function forget() {
      silence();
      if (url) {
        playback.removeAttribute('src');
        playback.load();
        URL.revokeObjectURL(url);
        url = null;
      }
    }
    function release() {
      clearTimeout(timeout);
      clearInterval(monitor);
      if (recorder?.state === 'recording') recorder.stop();
      stopTracks(stream);
      stream = recorder = null;
      context?.close().catch(() => {});
      context = null;
    }
    function dispose() {
      if (closed) return;
      closed = true;
      ++run;
      release();
      forget();
      window.removeEventListener('pagehide', exit);
      window.removeEventListener('popstate', exit);
      document.removeEventListener('visibilitychange', visibility);
    }
    function exit() {
      dispose();
      if (sheet.open) sheet.close();
    }
    function visibility() { if (document.hidden) exit(); }
    window.addEventListener('pagehide',exit);
    window.addEventListener('popstate',exit);
    document.addEventListener('visibilitychange',visibility);

    function render(state, message = '') {
      const recording = state === 'recording';
      const ready = state === 'ready';
      const waiting = state === 'waiting';
      status.textContent = message;
      rating.hidden = hear.hidden = !ready;
      listen.disabled = recording || waiting;
      button.disabled = waiting || !available;
      button.classList.toggle('rec-live',recording);
      controls.classList.toggle('rec-ready',ready);
      label(button,recording ? stopIcon : micIcon,recording ? 'Stop' : ready ? 'Record again' : 'Record');
      if (!ready) {
        remark.textContent = '';
        for (const item of options.children) item.setAttribute('aria-pressed','false');
      }
    }
    function fail(message) {
      ++run;
      release();
      render('idle',message);
    }
    async function begin() {
      if (closed || !available) return;
      const id = ++run;
      forget();
      render('waiting','Waiting for the microphone…');
      try {
        const input = await navigator.mediaDevices.getUserMedia({audio:true});
        // A permission prompt can outlive the dialog.
        if (id !== run || !sheet.open || document.hidden) { stopTracks(input); return; }
        stream = input;
        const current = recorder = new MediaRecorder(input);
        const chunks = [];
        const levels = [];
        try {
          context = new (window.AudioContext || window.webkitAudioContext)();
          if (context.state !== 'running') context.resume().catch(() => {});
          const meter = context.createAnalyser();
          meter.fftSize = 2048;
          context.createMediaStreamSource(input).connect(meter);
          const samples = new Float32Array(meter.fftSize);
          monitor = setInterval(() => {
            if (context?.state !== 'running') return;
            meter.getFloatTimeDomainData(samples);
            let energy = 0;
            for (const x of samples) energy += x*x;
            levels.push({time:performance.now(),level:Math.sqrt(energy/samples.length)});
          },30);
        } catch { /* Recording also works without a level meter. */ }
        current.ondataavailable = e => { if (id === run && e.data.size) chunks.push(e.data); };
        current.onerror = () => {
          if (id === run) fail('Recording stopped. Please try again.');
        };
        current.onstop = () => {
          if (id !== run || !sheet.open) return;
          release();
          if (!chunks.length) { fail('Try recording again.'); return; }
          url = URL.createObjectURL(new Blob(chunks,{type:current.mimeType || chunks[0].type}));
          playback.src = url;
          render('ready',feedback(sound,levels));
        };
        current.start();
        render('recording','Listening for up to ' + seconds + ' seconds…');
        timeout = setTimeout(stop,seconds*1000);
      } catch (error) {
        if (id !== run) return;
        fail(error.name === 'NotAllowedError' ? 'To record, allow microphone access in your browser settings.' : 'Microphone unavailable. Try again or just listen.');
      }
    }
    function stop() {
      if (!recorder) return;
      render('waiting','Getting your clip ready…');
      release();
    }
    label(listen,icon('listen'),'Example');
    label(hear,icon('play'),'My voice');
    listen.onclick = () => {
      silence();
      listen.setAttribute('aria-pressed','true');
      model.play([target], () => {}, ok => {
        listen.removeAttribute('aria-pressed');
        if (!ok) status.textContent = 'Couldn’t play the example. Please try again.';
      });
    };
    button.onclick = () => recorder ? stop() : begin();
    hear.onclick = () => {
      silence();
      if (!url) return;
      playback.currentTime = 0;
      hear.setAttribute('aria-pressed','true');
      playback.play().catch(e => {
        if (url && e.name !== 'AbortError') {
          hear.removeAttribute('aria-pressed');
          status.textContent = 'Couldn’t play this clip. Try recording again.';
        }
      });
    };
    playback.onended = () => hear.removeAttribute('aria-pressed');
    const tip = (sound && window.SoundMouth?.tip?.(sound)) || card.note ||
      (card.value.includes(' ') ? 'Try reading slowly, one word at a time.' :
       card.part === 'Tricky words' ? 'Listen and say the whole word together.' :
       'Say each sound slowly, then join them into one word.');
    for (const [name, feedback] of [
      ['With help','Let’s try together. ' + tip],
      ['Nearly','Nearly there! ' + tip],
      ['Got it',card.example ? 'Well done! Now try saying “' + card.example + '”.' : 'Well done! Try it once more on your own.']
    ]) {
      const item = el('button','',name);
      item.onclick = () => {
        for (const choice of options.children) choice.setAttribute('aria-pressed',choice === item);
        remark.textContent = feedback;
        sheet.scrollTop = sheet.scrollHeight;
      };
      options.append(item);
    }
    render('idle', available ? '' : 'Recording is unavailable in this browser. You can still listen.');
    if (!available) button.hidden = true;
    sheet.showModal();
  }
  window.PhonicsRecord = {open};
})();
