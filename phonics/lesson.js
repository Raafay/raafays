(() => {
  'use strict';
  // Reads one lesson, a card at a time. The maths pages use it too, with their own cards.
  if (!window.Practice || !window.ReadingAudio) return;
  const {el, control, read, save, day, due, panel, guide, year, readAgain} = window.Practice;
  const audio = window.ReadingAudio;
  const maths = window.MathsCards;
  const makers = maths || window.PhonicsTasks;
  const {lesson, title} = document.body.dataset;
  const main = document.querySelector('main');
  const end = main.querySelector('.end');
  const home = end.querySelector('a').href;
  let store = read();
  let week = store.weeks[lesson] || {};
  const params = new URLSearchParams(location.search);
  const recap = params.get('practice') === 'recap';
  const repeat = params.has('restart');
  const original = maths ? maths.fresh([...main.querySelectorAll('section:not(.end)')]) : [...main.querySelectorAll('section:not(.end)')].map((section, idx) => {
    const text = cls => section.querySelector('.'+cls)?.textContent || '';
    // Newer cards carry their own recordings and answers. The year and track go
    // with them, so a card saved for revision still works on another day's page.
    const more = section.dataset.card && {...JSON.parse(section.dataset.card),track:document.body.dataset.track,year};
    return {idx, part:text('part'), value:text('mark') || text('word') || text('sentence'),
      example:text('example'), note:text('note'), suffix:text('then'), ...more};
  });
  const pending = due(store);
  if (recap && !pending.length) { location.replace(home); return; }
  const cards = recap ? pending.map((item,idx) => ({...(maths ? maths.restore(item.card) : item.card),idx})) : original;
  const limit = cards.length;
  const keyOf = window.Practice.cardKey;
  const label = c => c.short ? c.short.replace(/\{(?:(\S+) )?(\S+)\/(\S+)\}/g,(_,w,a,b) => (w ? w + ' ' : '') + a + '/' + b).replace(/_/g,'?') : c.kind === 'pick' ? c.options[c.right] : c.example ? c.value + ' (' + c.example + ')' : c.value;
  const isTask = c => c?.kind === 'spell' || c?.kind === 'pick' || !!c?.task;
  // Old decks inserted optional repeats into the scroll positions. Map the
  // saved position back to the next original card before dropping the extras.
  if (Array.isArray(week.extras)) {
    const before = week.extras.filter(([at]) => at < week.index).length;
    week.index = Math.max(0, Math.min(original.length-1,week.index-before));
  }
  const helped = new Map();
  const viewed = new Set();
  const answered = new Map(); // each card answered, and whether it was right first time
  const words = new Set();
  const actualTitle = recap ? 'Today’s revision' : title;
  const star = end.querySelector('.star');
  star.remove();
  const together = end.querySelector('.together'); // something to try away from the screen
  const top = el('header','reader-top');
  const pause = control('pause','Pause practice');
  const track = el('div','track');
  const fill = el('div');
  track.append(fill);
  top.append(pause,track);
  const nav = el('nav','reader-nav');
  const listen = control('listen','Listen','kid-key audio-action');
  const next = control('forward','Next card','kid-key primary');
  nav.append(listen,next);
  const notice = el('div','notice');
  notice.setAttribute('role','status');
  const live = el('div','hide');
  live.setAttribute('aria-live','polite');
  document.body.append(top,nav,notice,live);
  let pos = -1;
  let time = 0, since = null, checkpoint = 300000;
  let lastShown = -1, msgTimer, stroke, held, arrive, ignoreClick = 0, scheduled = false;
  const sections = [], tasks = [];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  function vibrate(ms) {
    if (!reduce.matches && navigator.vibrate && navigator.userActivation?.hasBeenActive) navigator.vibrate(ms);
  }
  function message(text) {
    notice.textContent = text;
    clearTimeout(msgTimer);
    msgTimer = setTimeout(() => { notice.textContent = ''; }, 3200);
  }
  function elapsed() {
    return time + (since === null ? 0 : performance.now() - since);
  }
  function timer(on) {
    time = elapsed();
    since = on && !document.hidden && pos < cards.length && !document.querySelector('dialog[open]') ? performance.now() : null;
  }
  function clock() {
    const total = Math.floor(elapsed()/1000);
    return Math.floor(total/60) + 'm ' + (total%60) + 's';
  }
  // The speaker and the printed word share one action, including examples.
  // Only use the curated sound groups. Splitting the spelling would break sh, oo, etc.
  function reading(c) {
    if (maths) return {text:c.short,whole:{text:c.short},on:[],groups:null,sounds:null,label:c.hear};
    const text = c.example || c.value;
    const groups = c.kind ? c.units : (c.example || c.part === 'Words') && window.PhonicsBlends?.[text];
    const sounds = c.kind ? c.sounds : groups && window.PhonicsSounds?.[text];
    // Which letters light up for each sound. In cake, the a and the e light up together.
    const on = c.on || groups?.map?.((_,i) => [i]);
    const blend = groups?.length > 1 && sounds?.length === on.length;
    const whole = {text,...(c.clip && {clip:c.clip,track:c.track})};
    return {text,whole,on,groups:blend ? groups : null,sounds:blend ? sounds : null,
      label:c.kind === 'spell' ? 'Hear the word' : c.kind === 'pick' ? 'Hear the question' :
        blend ? 'Sound out ' + text + ', then hear the whole word' : 'Hear ' + text};
  }
  const readings = cards.map(reading);
  // The small label at the top of the newer kinds of card.
  function tag(c) {
    const name = c.tag ? c.tag : maths ? c.stretch ? 'Think hard' : '' : c.kind === 'spell' ? 'Spell it' : c.kind === 'pick' ? 'Which one?' : c.kind === 'rule' ? 'The pattern' :
      c.made ? 'Made-up word' : c.know ? 'Word to know' : c.stretch ? 'Read it' : '';
    if (!name) return '';
    const line = el('p','tag');
    if (c.stretch) line.append(el('b','','Stretch'));
    line.append(name);
    return line;
  }
  // The longest line once a long phrase or pattern wraps onto two.
  function widest(text) {
    const words = text.split(' ');
    return words.length < 2 ? text.length : Math.max(...words.map(word => word.length),Math.ceil(text.length*.58));
  }
  function cardElement(c, index) {
    const node = el('section','card');
    node.inert = true;
    node.setAttribute('aria-hidden','true');
    if (isTask(c) || maths) {
      const task = tasks[index] = makers.make(c,scorer(c,node));
      node.classList.add('task');
      if (maths) node.classList.add('maths','is-' + (c.how || c.kind),...(c.pic || c.how === 'column' ? ['has-pic'] : []));
      node.append(tag(c),...task.nodes);
      return node;
    }
    const {text,groups,label} = readings[index];
    const type = c.example ? 'example' : ['Sentences','Captions'].includes(c.part) || c.kind === 'sentence' ? 'sentence target' : 'word target';
    const word = el('button',type);
    word.setAttribute('aria-label',label);
    word.style.setProperty('--n',widest(text));
    if (text.includes(' ')) word.classList.add('phrase');
    if (groups) {
      let offset = 0;
      // In the example for a new spelling, colour the letters it is there to show.
      const shown = c.kind === 'sound' ? readings[index].on.find((group,i) => c.sounds[i] === c.mark && c.value.split(' ').includes(group.map(n => groups[n]).join('-'))) || [] : [];
      groups.forEach((letters,i) => {
        const unit = el('span','unit',letters);
        if (shown.includes(i) || c.suffix && offset >= text.length - c.suffix.length) unit.classList.add('tail');
        offset += letters.length;
        word.append(unit);
      });
      word.classList.add('blendable');
      word.setAttribute('aria-description','Slide across the letters to hear them at your own pace.');
    } else if (c.parts) {
      for (const [letters,lit] of c.parts) word.append(el('span',lit ? 'lit' : '',letters));
    } else word.textContent = text;
    if (c.example) {
      const rule = c.kind === 'rule';
      const mark = el(rule ? 'p' : 'button','mark' + (rule ? '' : ' target'),c.value);
      if (!rule) mark.setAttribute('aria-label','Hear the sound in ' + c.example);
      if (c.value.length > 2) mark.classList.add('long-mark');
      mark.style.setProperty('--n',widest(c.value));
      node.classList.add(rule ? 'rule-card' : 'sound-card');
      node.append(mark);
    }
    if (c.made) node.insertAdjacentHTML('beforeend',makers.creature(c.value));
    node.prepend(tag(c));
    node.append(word);
    if (c.kind === 'rule' || c.meaning) node.append(el('p','explain',c.note));
    return node;
  }
  // What a spelling or choosing card can ask for: a sound, and a note of how it went.
  function scorer(c, node) {
    const {whole} = reading(c);
    const sentence = c.kind === 'pick' ? c.value.replace('...',c.options[c.right]) : '';
    const named = {word:whole,answer:{text:sentence,clip:c.full || c.clip,track:c.track,gap:200}};
    return {
      play(sequence) {
        clearTimeout(arrive);
        if (sequence.length) audio.play(sequence.map(item => named[item] || item),() => {},() => {});
      },
      wrong(text, one) { // "one" is a single fact out of a set
        answered.set(c.idx,false);
        const single = one && maths.single(c,one);
        remember(single ? maths.restore(single) : c);
        live.textContent = text;
        vibrate([18,50,18]);
      },
      solved(first, sequence, focused) {
        if (!answered.has(c.idx)) answered.set(c.idx,first);
        node.classList.add('solved');
        next.classList.add('ready');
        live.textContent = 'Right! ' + label(c);
        vibrate(22);
        if (focused) next.focus({preventScroll:true});
        this.play(sequence);
      }
    };
  }
  const fragment = document.createDocumentFragment();
  for (const c of cards) {
    const section = cardElement(c,sections.length);
    sections.push(section);
    fragment.append(section);
  }
  main.replaceChildren(fragment,end);
  document.body.classList.add('reader');
  end.inert = true;
  main.setAttribute('aria-label',actualTitle);
  // Only original cards count towards progress on the week picker.
  function refresh() {
    // Another tab may have recorded progress since this page opened.
    if (!document.body.dataset.storage) store = read();
  }
  function persist(finished = false, refreshed = false) {
    if (!refreshed) refresh();
    if (!recap) {
      const card = cards[pos];
      week = {index:finished ? 0 : pos, finished,
        completed:store.weeks[lesson]?.completed || week.completed || finished,
        seen:Math.max(store.weeks[lesson]?.seen || 0,week.seen || 0,finished ? limit : (card?.idx ?? 0)+1)};
      store.weeks[lesson] = week;
      store.last = lesson;
      (store.recent ??= {})[year] = lesson;
    }
    if (!save(store) && !document.body.dataset.storage) {
      document.body.dataset.storage = 'off';
      message('Progress can’t be saved in this browser.');
    }
  }
  function remember(c) {
    const key = keyOf(c);
    if (helped.has(key)) return;
    helped.set(key,c);
    refresh();
    store.review = store.review.filter(entry => keyOf(entry.card) !== key);
    store.review.push({card:c.saved || c, due:day(1)});
    store.review = store.review.slice(-400);
    persist(false,true);
  }
  function updateTop() {
    const c = cards[pos];
    if (!c) return;
    fill.style.transform = 'scaleX('+(pos+1)/cards.length+')';
    track.setAttribute('role','progressbar');
    track.setAttribute('aria-label','Card number');
    track.setAttribute('aria-valuemin',1);
    track.setAttribute('aria-valuenow',pos+1);
    track.setAttribute('aria-valuemax',limit);
    next.setAttribute('aria-label',pos === limit-1 ? 'Finish lesson' : 'Next card');
    listen.setAttribute('aria-label',readings[pos].label);
    next.classList.toggle('ready',isTask(c) && sections[pos].classList.contains('solved'));
    document.body.dataset.tone = c.tone ? c.tone : c.stretch ? 'stretch' : isTask(c) ? 'task' : c.example ? 'sound' :
      c.part === 'Tricky words' || c.know ? 'tricky' : 'read';
  }
  function summary(complete) {
    const body = el('div','report');
    if (complete && !recap) {
      star.removeAttribute('aria-hidden');
      star.setAttribute('role','img');
      star.setAttribute('aria-label','Gold star for completing the lesson');
      body.append(star);
    }
    body.append(el('h2','cheer',complete ? 'Well done!' : 'See you soon!'),el('p','context',actualTitle));
    const stats = el('dl','stats');
    if (startIndex > 0) body.append(el('h3','context','This visit'));
    for (const [name,result] of [['Cards viewed',viewed.size],...(maths ? [] : [['Words viewed',words.size]]),
        [answered.size ? 'Right first time' : 'Cards replayed',answered.size ? [...answered.values()].filter(Boolean).length + ' of ' + answered.size : helped.size],
        ['Time practising',clock()]]) {
      stats.append(el('dt','',name),el('dd','',result));
    }
    body.append(stats);
    if (together && complete && !recap) body.append(together);
    if (helped.size) {
      const list = [...helped.values()].sort((a,b) => (answered.get(a.idx) === false ? 0 : 1) - (answered.get(b.idx) === false ? 0 : 1) || label(a).length-label(b).length);
      body.append(el('p','suggest','Practise again'),el('p','examples',list.slice(0,4).map(label).join('  ·  ')));
    }
    const back = el('a','button','All weeks');
    back.href = home;
    body.append(back);
    if (!recap) {
      const again = el('a','again',complete ? readAgain : 'Continue practice');
      again.href = location.pathname + (complete ? '?restart=1' : '');
      body.append(again);
    }
    end.replaceChildren(body);
  }
  function complete(full) {
    timer(false);
    clearInteraction();
    refresh();
    if (recap && full) {
      const covered = new Set(pending.map(item => keyOf(item.card)));
      store.review = store.review.filter(entry => !covered.has(keyOf(entry.card)) || entry.due > day());
    }
    if (full) persist(true,true);
    top.hidden = nav.hidden = true;
    document.body.dataset.tone = 'end';
    summary(full);
    main.replaceChildren(end);
    end.inert = false;
    pos = cards.length;
    main.scrollTop = 0;
    end.querySelector('h2').tabIndex = -1;
    end.querySelector('h2').focus({preventScroll:true});
    vibrate(22);
  }
  function select(index) {
    if (index === pos || pos === cards.length) return;
    clearInteraction();
    if (index >= cards.length) { complete(true); return; }
    if (pos >= 0) {
      if (sections[pos].contains(document.activeElement)) main.focus({preventScroll:true});
      sections[pos].inert = true;
      sections[pos].setAttribute('aria-hidden','true');
      tasks[pos]?.leave?.();
    }
    pos = index;
    const c = cards[pos];
    sections[pos].inert = false;
    sections[pos].removeAttribute('aria-hidden');
    viewed.add(c.idx);
    if (!c.example && /words/i.test(c.part)) words.add(c.value);
    // A spelling card must not give its word away.
    live.textContent = (pos+1)+' of '+cards.length+'. '+c.part+'. '+(c.kind === 'spell' ? '' : c.kind === 'pick' ? c.value : maths ? c.ask || label(c) : label(c));
    updateTop();
    persist();
    timer(true);
    if (lastShown >= 0) vibrate(8);
    lastShown = pos;
    // Enter should not skip a card that is still being typed.
    if (isTask(c) && document.activeElement === next) next.blur();
    tasks[pos]?.arrive?.();
    if ((c.kind === 'spell' || c.aloud) && !sections[pos].classList.contains('solved')) {
      // Say the word as the card arrives. Until a first tap the browser stays silent,
      // so point to the speaker instead.
      if (audio.ready()) arrive = setTimeout(() => play('word'),260);
      else listen.classList.add('nudge');
    }
  }
  function go(index) {
    if (index < 0 || index > cards.length || pos >= cards.length) return;
    main.scrollTo({top:index * main.clientHeight,behavior:reduce.matches ? 'instant' : 'smooth'});
  }
  function pausePractice(deadline = false) {
    if (pos >= cards.length || document.querySelector('dialog[open]')) return;
    timer(false);
    clearInteraction();
    let after = () => timer(true);
    const sheet = panel(deadline ? 'Five minutes done!' : 'Practice paused', () => after());
    const current = cards[pos];
    sheet.append(el('p','context',actualTitle+' · '+clock()));
    function option(name,cls,action) {
      const button = el('button',cls,name);
      button.onclick = () => { if (action) after = action; sheet.close(); };
      sheet.append(button);
    }
    option(deadline ? 'Keep going' : 'Continue','button');
    if (pos > 0) option('Previous card','again',() => {timer(true);go(pos-1);});
    // On newer cards the note is already showing, or it would give the answer away.
    const tip = !current.kind || current.kind === 'sound' ? current.note : '';
    option('Parent guide','again',() => guide(tip,() => timer(true)));
    option('Finish for now','again',() => complete(false));
    const back = el('a','again','All weeks');
    back.href = home;
    sheet.append(back);
    sheet.showModal();
  }
  pause.onclick = () => pausePractice();
  listen.onclick = () => play('word',true);
  next.onclick = () => go(pos+1);
  setInterval(() => {
    if (since !== null && elapsed() >= checkpoint && !stroke && !main.querySelector('.playing') && !tasks[pos]?.busy()) {
      checkpoint += 300000;
      pausePractice(true);
    }
  },500);

  function clearInteraction() {
    clearTimeout(held);
    clearTimeout(arrive);
    stroke = null;
    audio.stop();
    resetHighlights();
  }
  function resetHighlights() {
    const section = sections[pos];
    listen.classList.remove('active');
    section?.classList.remove('playing','separated','joined');
    section?.querySelectorAll('.sounding').forEach(unit => unit.classList.remove('sounding'));
  }
  // "again" is a tap on the speaker, which gives more help than hearing a word once.
  function play(action, again) {
    const c = cards[pos], section = sections[pos];
    if (!c) return;
    const {text,whole,sounds,on} = readings[pos];
    let sequence;
    clearTimeout(arrive);
    listen.classList.remove('nudge');
    if (maths) { sequence = c.said; if (!sequence.length) return; }
    else if (c.kind === 'pick') {
      const [before,after] = c.value.split('...');
      sequence = [{...whole,text:after == null ? c.value : c.full ? before : c.value.replace('...',c.options[c.right])}];
    } else if (c.kind === 'spell') {
      sequence = [whole];
      if (c.line) sequence.push({text:c.gap ? c.gap.join(c.answer) : c.said,clip:c.line,track:c.track,gap:420},{...whole,gap:420});
      else if (again && sounds) sequence.push(...sounds.map(sound => ({sound,gap:200})),whole);
    } else if (action === 'mark') {
      sequence = [{sound:c.mark || window.phonicsMarkSound?.(c.value,c.example) || c.value}];
    } else if (action === 'slide' && sounds) {
      const at = on.findIndex(group => group.includes(again));
      sequence = [{sound:sounds[at],on:on[at]}];
    } else if (sounds) {
      sequence = sounds.map((sound,i) => ({sound,on:on[i]})).concat(whole);
    } else sequence = [whole];
    resetHighlights();
    listen.classList.add('active');
    section.classList.add('playing');
    audio.play(sequence, item => {
      section.querySelectorAll('.sounding').forEach(unit => unit.classList.remove('sounding'));
      section.classList.toggle('separated',!!item.on);
      section.classList.toggle('joined',!!item.text && !!sounds);
      const units = section.querySelectorAll('.unit');
      item.on?.forEach(i => units[i]?.classList.add('sounding'));
    }, ok => {
      listen.classList.remove('active');
      // A spelling is saved for revision when it goes wrong, not for being heard.
      if (ok) { if (!isTask(c) && !maths) remember(c); }
      else message('Couldn’t play this sound. Please try again.');
      if (action === 'slide' && stroke?.drag) section.classList.remove('playing');
      else resetHighlights();
    });
  }
  main.addEventListener('click', event => {
    const btn = event.target.closest('button');
    if (!btn || !sections[pos]?.contains(btn) || tasks[pos]) return;
    if (event.detail && performance.now() < ignoreClick) return;
    play(btn.matches('.mark') ? 'mark' : 'word');
  });
  function point(x) {
    const units = stroke.units;
    const index = units.findIndex(edge => x <= edge);
    return index < 0 ? units.length - 1 : index;
  }
  main.addEventListener('pointerdown', event => {
    if (event.button !== 0 || !event.isPrimary) return;
    ignoreClick = 0;
    const word = event.target.closest('.blendable');
    if (!word || !sections[pos]?.contains(word) || word.children.length < 2) return;
    audio.unlock();
    const units = [...word.children].map(unit => unit.getBoundingClientRect().right);
    stroke = {id:event.pointerId, x:event.clientX, y:event.clientY, units};
    word.setPointerCapture(event.pointerId);
    held = setTimeout(() => {
      if (!stroke) return;
      stroke.long = true;
      vibrate(12);
      play('word');
    },430);
  });
  main.addEventListener('pointermove', event => {
    if (!stroke || stroke.id !== event.pointerId) return;
    const dx = Math.abs(event.clientX - stroke.x);
    const dy = Math.abs(event.clientY - stroke.y);
    if (!stroke.drag && dy > 9 && dy > dx) {
      clearTimeout(held);
      stroke = null;
      ignoreClick = performance.now()+500;
      return;
    }
    if (!stroke.drag && dx < 8) return;
    clearTimeout(held);
    const index = point(stroke.drag ? event.clientX : stroke.x);
    stroke.drag = true;
    if (index !== stroke.i) {
      stroke.i = index;
      play('slide',index);
    }
  });
  function release(event) {
    if (stroke?.id !== event.pointerId) return;
    clearTimeout(held);
    if (stroke.long || stroke.drag) ignoreClick = performance.now()+500;
    if (stroke.drag && !sections[pos].classList.contains('playing')) resetHighlights();
    stroke = null;
  }
  main.addEventListener('pointerup',release);
  main.addEventListener('pointercancel',release);
  document.addEventListener('keydown', event => {
    if (document.querySelector('dialog[open]') || event.metaKey || event.altKey || event.ctrlKey || !cards[pos]) return;
    if (event.key === 'Enter' && next.classList.contains('ready') && !event.target.closest('button,a')) { go(pos+1); return; }
    if (tasks[pos] && !event.repeat && tasks[pos].key(event)) { event.preventDefault(); return; }
    if (tasks[pos] && event.key === ' ' && !event.target.closest('button,a')) event.preventDefault();
    if (['ArrowRight','ArrowDown','PageDown','ArrowLeft','ArrowUp','PageUp'].includes(event.key)) {
      event.preventDefault();
      go(pos + (['ArrowRight','ArrowDown','PageDown'].includes(event.key) ? 1 : -1));
    }
    if (event.key.toLowerCase() === 'b' && !tasks[pos] && sections[pos].querySelector('.blendable')) play('word');
    if (event.key === 'Escape') { event.preventDefault(); pausePractice(); }
  });
  main.addEventListener('scroll', () => {
    if (scheduled || pos >= cards.length) return;
    scheduled = true;
    requestAnimationFrame(() => {
      scheduled = false;
      if (!main.clientHeight || pos >= cards.length) return;
      const page = main.scrollTop/main.clientHeight;
      // Only count a card once a gesture has settled. A tentative swipe
      // should never complete the last card or overwrite the saved place.
      const nearest = Math.max(0, Math.min(cards.length, Math.round(page)));
      if (Math.abs(page-nearest) < (nearest === cards.length ? .005 : .10)) select(nearest);
    });
  },{passive:true});
  window.addEventListener('resize', () => {
    if (pos >= 0 && pos < cards.length) main.scrollTop = pos*main.clientHeight;
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) clearInteraction();
    timer(!document.hidden);
  });
  window.addEventListener('pagehide', () => { clearInteraction(); timer(false); });
  // Get sound ready on the first tap anywhere, so spelling cards can speak as they arrive.
  if (maths || cards.some(isTask)) for (const type of ['pointerup','touchend','click','keydown']) document.addEventListener(type,audio.unlock);
  // Safari on iPhone only shows a key being pressed if the page listens for touches.
  document.addEventListener('touchstart',() => {},{passive:true});
  window.addEventListener('pageshow', e => { if (e.persisted) timer(true); });
  const startIndex = recap || repeat || week.finished ? 0 : Math.min(cards.length-1,Math.max(0,week.index || 0));
  if (repeat) { try { history.replaceState(null,'',location.pathname); } catch {} }
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  select(startIndex);
  main.scrollTop = startIndex * main.clientHeight;
  const recorded = maths ? cards.flatMap(c => c.said || []).filter(item => item.clip) : cards.filter(c => c.clip).slice(0,1);
  if (!navigator.connection?.saveData) setTimeout(() => recorded.forEach(audio.warm),600);
})();
