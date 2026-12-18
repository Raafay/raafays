(() => {
  'use strict';
  if (!window.Practice || !window.ReadingAudio) return;
  const {icon, el, control, read, save, day, due, panel, guide} = window.Practice;
  const audio = window.ReadingAudio;
  const {lesson, title} = document.body.dataset;
  const main = document.querySelector('main');
  const end = main.querySelector('.end');
  const home = end.querySelector('a').href;
  let store = read();
  let week = store.weeks[lesson] || {};
  const params = new URLSearchParams(location.search);
  const recap = params.get('practice') === 'recap';
  const repeat = params.has('restart');
  const original = [...main.querySelectorAll('section:not(.end)')].map((section, idx) => {
    const text = cls => section.querySelector('.'+cls)?.textContent || '';
    return {idx, part:text('part'), value:text('mark') || text('word') || text('sentence'),
      example:text('example'), note:text('note'), suffix:text('then')};
  });
  const pending = due(store);
  if (recap && !pending.length) { location.replace(home); return; }
  const cards = recap ? pending.map((item,idx) => ({...item.card,idx})) : original;
  const limit = cards.length;
  const keyOf = window.Practice.cardKey;
  const label = c => c.example ? c.value + ' (' + c.example + ')' : c.value;
  // Old decks inserted optional repeats into the scroll positions. Map the
  // saved position back to the next original card before dropping the extras.
  if (Array.isArray(week.extras)) {
    const before = week.extras.filter(([at]) => at < week.index).length;
    week.index = Math.max(0, Math.min(original.length-1,week.index-before));
  }
  const stars = new Set(recap || repeat || week.finished ? [] :
    week.stars || Array.from({length:week.index || 0},(_,i) => i));
  const helped = new Map();
  const viewed = new Set();
  const words = new Set();
  const actualTitle = recap ? 'Today’s revision' : title;
  const star = end.querySelector('.star');
  const top = el('header','reader-top');
  const pause = control('pause','Pause practice');
  const counter = el('div','counter');
  const total = el('span','',stars.size);
  counter.innerHTML = icon('gold');
  counter.append(total);
  const track = el('div','track');
  const fill = el('div');
  track.append(fill);
  top.append(pause,track,counter);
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
  let lastShown = -1, msgTimer, stroke, held, ignoreClick = 0, scheduled = false;
  const sections = [];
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
  function cardElement(c) {
    const node = el('section','card');
    node.inert = true;
    node.setAttribute('aria-hidden','true');
    const type = c.example ? 'mark' : ['Sentences','Captions'].includes(c.part) ? 'sentence' : 'word';
    const value = el('button', type + ' target');
    value.setAttribute('aria-label', c.example ? 'Hear the sound in ' + c.example : 'Hear ' + c.value);
    const groups = type === 'word' && c.part !== 'Tricky words' && window.PhonicsBlends?.[c.value];
    if (groups) {
      let offset = 0;
      groups.forEach((letters,i) => {
        const unit = el('span','unit',letters);
        unit.dataset.i = i;
        if (c.suffix && offset >= c.value.length - c.suffix.length) unit.classList.add('tail');
        offset += letters.length;
        value.append(unit);
      });
      value.classList.add('blendable');
    } else value.textContent = c.value;
    value.style.setProperty('--n',c.value.length);
    if (type === 'mark' && c.value.length > 2) value.classList.add('long-mark');
    if (c.example) {
      node.classList.add('sound-card');
      const pronunciation = window.phonicsMarkSound?.(c.value,c.example) || c.value;
      const example = el('button','example',c.example);
      example.setAttribute('aria-label','Hear '+c.example);
      const visual = el('div','letter-pair');
      visual.append(value,example);
      node.append(visual);
      if (window.SoundMouth) node.append(SoundMouth.make(pronunciation));
    } else {
      node.append(value);
      if (groups && groups.length > 1) value.setAttribute('aria-description','Hold to sound out, or slide across the letters.');
    }
    return node;
  }
  const fragment = document.createDocumentFragment();
  for (const c of cards) {
    const section = cardElement(c);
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
      week = {index:finished ? 0 : pos, stars:finished ? [] : [...stars], finished,
        completed:store.weeks[lesson]?.completed || week.completed || finished,
        seen:Math.max(store.weeks[lesson]?.seen || 0,week.seen || 0,finished ? limit : (card?.idx ?? 0)+1)};
      store.weeks[lesson] = week;
      store.last = lesson;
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
    store.review.push({card:c, due:day(1)});
    persist(false,true);
  }
  function updateTop() {
    const c = cards[pos];
    if (!c) return;
    total.textContent = stars.size;
    counter.setAttribute('aria-label', stars.size+' gold stars earned');
    fill.style.transform = 'scaleX('+(pos+1)/cards.length+')';
    track.setAttribute('role','progressbar');
    track.setAttribute('aria-label','Card number');
    track.setAttribute('aria-valuemin',1);
    track.setAttribute('aria-valuenow',pos+1);
    track.setAttribute('aria-valuemax',limit);
    next.setAttribute('aria-label',pos === limit-1 ? 'Finish lesson' : 'Next card');
    listen.setAttribute('aria-label',c.example ? 'Play sound' : 'Listen');
    document.body.dataset.tone = c.example ? 'sound' : c.part === 'Tricky words' ? 'tricky' : 'read';
  }
  function summary(complete) {
    const body = el('div','report');
    if (stars.size) {
      const prize = el('div','prize');
      prize.append(star,el('strong','',stars.size + (stars.size === 1 ? ' gold star' : ' gold stars')));
      body.append(prize);
    }
    body.append(el('h2','cheer',complete ? 'Well done!' : 'See you soon!'),el('p','context',actualTitle));
    const stats = el('dl','stats');
    if (stars.size > viewed.size) body.append(el('h3','context','This visit'));
    for (const [name,result] of [['Cards viewed',viewed.size],['Words viewed',words.size],
        ['Cards replayed',helped.size],['Time practising',clock()]]) {
      stats.append(el('dt','',name),el('dd','',result));
    }
    body.append(stats);
    if (helped.size) {
      const list = [...helped.values()].sort((a,b) => a.value.length-b.value.length);
      body.append(el('p','suggest','Practise again'),el('p','examples',list.slice(0,4).map(label).join('  ·  ')));
    }
    const back = el('a','button','All weeks');
    back.href = home;
    body.append(back);
    if (!recap) {
      const again = el('a','again',complete ? 'Read again' : 'Continue practice');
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
    if (pos >= 0 && index > pos && !stars.has(pos)) {
      stars.add(pos);
      if (!reduce.matches) counter.animate?.([
        {transform:'scale(1)'},{transform:'scale(1.26) rotate(-6deg)'},{transform:'scale(1)'}
      ],{duration:420,easing:'ease-out'});
    }
    if (index >= cards.length) { complete(true); return; }
    if (pos >= 0) {
      if (sections[pos].contains(document.activeElement)) main.focus({preventScroll:true});
      sections[pos].inert = true;
      sections[pos].setAttribute('aria-hidden','true');
    }
    pos = index;
    const c = cards[pos];
    sections[pos].inert = false;
    sections[pos].removeAttribute('aria-hidden');
    viewed.add(c.idx);
    if (!c.example && /words/i.test(c.part)) words.add(c.value);
    live.textContent = (pos+1)+' of '+cards.length+'. '+c.part+'. '+label(c);
    updateTop();
    persist();
    timer(true);
    if (lastShown >= 0) vibrate(8);
    lastShown = pos;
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
    sheet.classList.add('parent-menu');
    sheet.append(el('p','context',actualTitle+' · '+clock()));
    const tip = current.example && window.SoundMouth?.tip(window.phonicsMarkSound?.(current.value,current.example));
    if (tip) sheet.append(el('p','tip',tip));
    function option(name,cls,action) {
      const button = el('button',cls,name);
      button.onclick = () => { if (action) after = action; sheet.close(); };
      sheet.append(button);
    }
    option(deadline ? 'Keep going' : 'Continue','button');
    if (window.PhonicsRecord) {
      option('Record & compare','again record-entry',() => PhonicsRecord.open(current,() => timer(true)));
    }
    if (pos > 0) option('Previous card','again',() => {timer(true);go(pos-1);});
    option('Parent guide','again',() => guide(current.note,() => timer(true)));
    option('Finish for now','again',() => complete(false));
    const back = el('a','again','All weeks');
    back.href = home;
    sheet.append(back);
    sheet.showModal();
  }
  pause.onclick = () => pausePractice();
  listen.onclick = () => play('word');
  next.onclick = () => go(pos+1);
  setInterval(() => {
    if (since !== null && elapsed() >= checkpoint && !stroke && !main.querySelector('.playing')) {
      checkpoint += 300000;
      pausePractice(true);
    }
  },500);

  function clearInteraction() {
    clearTimeout(held);
    stroke = null;
    audio.stop();
    sections[pos]?.querySelector('.mouth-guide')?.guide.stop();
    resetHighlights();
  }
  function resetHighlights() {
    const section = sections[pos];
    listen.classList.remove('active');
    section?.classList.remove('playing','separated','spoken-example');
    section?.querySelector('.sounding')?.classList.remove('sounding');
  }
  function play(action, i) {
    const c = cards[pos], section = sections[pos];
    if (!c) return;
    const parts = window.PhonicsSounds?.[c.value];
    const mouth = section.querySelector('.mouth-guide')?.guide;
    mouth?.stop();
    let sequence;
    if (action === 'example') sequence = [{text:c.example}];
    else if (c.example) sequence = [{sound:window.phonicsMarkSound?.(c.value,c.example) || c.value,mouth}];
    else if (action === 'slide' && parts) sequence = [{sound:parts[i],i}];
    else if (action === 'blend' && parts) {
      sequence = parts.map((sound,i) => ({sound,i})).concat({text:c.value});
    } else sequence = [{text:c.value}];
    resetHighlights();
    listen.classList.add('active');
    section.classList.add('playing');
    section.classList.toggle('spoken-example', action === 'example');
    audio.play(sequence, item => {
      section.querySelector('.sounding')?.classList.remove('sounding');
      section.classList.toggle('separated',item.i != null);
      if (item.i != null) section.querySelectorAll('.unit')[item.i]?.classList.add('sounding');
    }, ok => {
      listen.classList.remove('active');
      if (ok) remember(c);
      else message('Couldn’t play this sound. Please try again.');
      if (action === 'slide' && stroke?.drag) section.classList.remove('playing');
      else resetHighlights();
    });
  }
  main.addEventListener('click', event => {
    const btn = event.target.closest('button');
    if (!btn || !sections[pos]?.contains(btn)) return;
    if (event.detail && performance.now() < ignoreClick) return;
    play(btn.matches('.example') ? 'example' : 'word');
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
      play('blend');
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
    if (['ArrowRight','ArrowDown','PageDown','ArrowLeft','ArrowUp','PageUp'].includes(event.key)) {
      event.preventDefault();
      go(pos + (['ArrowRight','ArrowDown','PageDown'].includes(event.key) ? 1 : -1));
    }
    if (event.key.toLowerCase() === 'b' && sections[pos].querySelector('.blendable')) play('blend');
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
  window.addEventListener('pageshow', e => { if (e.persisted) timer(true); });
  const index = recap || repeat || week.finished ? 0 : Math.min(cards.length-1,Math.max(0,week.index || 0));
  if (repeat) { try { history.replaceState(null,'',location.pathname); } catch {} }
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  select(index);
  main.scrollTop = index * main.clientHeight;
})();
