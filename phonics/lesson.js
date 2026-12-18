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
  const cards = recap ? pending.map((item,idx) => ({...item.card,idx,again:false})) : original.slice();
  const limit = cards.length;
  const keyOf = c => [c.part, c.value, c.example].join('|');
  const label = c => c.example ? c.value + ' (' + c.example + ')' : c.value;
  const revisionKeys = new Set();
  // Store repeat positions alongside the original lesson. This lets a child
  // leave on a "Try again" card and return without rewinding the lesson.
  if (!repeat && !recap && !week.finished && Array.isArray(week.extras)) {
    for (const [at, idx] of week.extras.slice(0,4)) {
      if (!original[idx] || at < 1 || at > cards.length) continue;
      cards.splice(at,0,{...original[idx],again:true});
      revisionKeys.add(keyOf(original[idx]));
    }
  }
  const helped = new Map();
  const viewed = new Set();
  const words = new Set();
  const actualTitle = recap ? 'Today’s revision' : title;
  const star = end.querySelector('.star');
  const top = el('header','reader-top');
  const pause = control('pause','Pause practice');
  const info = control('help','Parent guide');
  const stage = el('div','stage');
  const part = el('strong');
  const counter = el('span','counter');
  const track = el('div','track');
  const fill = el('div');
  track.append(fill);
  stage.append(part,counter,track);
  top.append(pause,stage,info);
  const nav = el('nav','reader-nav');
  const prev = control('previous','Previous card');
  const next = control('next','Next card','circle primary');
  const hint = el('span','hint','Swipe up for the next card');
  nav.append(prev,hint,next);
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
    node.append(value);
    if (c.example) {
      const example = el('button','example',c.example);
      example.setAttribute('aria-label','Hear '+c.example);
      node.append(example);
    }
    const actions = el('div','actions');
    const listen = control('listen', c.example ? 'Play sound' : 'Listen', 'audio-action');
    actions.append(listen);
    if (groups && groups.length > 1) {
      const blend = control('blend','Sound it out','split');
      blend.append('Sound it out');
      actions.append(blend);
    }
    node.append(actions);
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
      const extras = finished ? [] : cards.flatMap((c,i) => c.again ? [[i,c.idx]] : []);
      week = {index:finished ? 0 : pos, extras, finished,
        completed:week.completed || finished, seen:Math.max(week.seen || 0,finished ? limit : (card?.idx ?? 0)+1)};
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
    // Give this item another turn without changing the school's order.
    if (!recap && !revisionKeys.has(key) && revisionKeys.size < 4 && pos + 2 < cards.length) {
      const at = Math.min(cards.length, pos+4);
      const clone = {...c,again:true};
      const node = cardElement(clone);
      main.insertBefore(node,sections[at] || end);
      sections.splice(at,0,node);
      cards.splice(at,0,clone);
      revisionKeys.add(key);
      updateTop();
    }
    persist(false,true);
  }
  function updateTop() {
    const c = cards[pos];
    if (!c) return;
    part.textContent = c.again ? 'Try again' : c.part;
    counter.textContent = (pos+1) + ' / ' + cards.length;
    fill.style.transform = 'scaleX('+(pos+1)/cards.length+')';
    prev.disabled = pos === 0;
    hint.textContent = pos === 0 ? 'Swipe up for the next card' : sections[pos].querySelector('.split')
      ? 'Hold or slide across the word' : actualTitle;
    document.body.dataset.tone = c.example ? 'sound' : c.part === 'Tricky words' ? 'tricky' : 'read';
  }
  function summary(complete) {
    const body = el('div','report');
    body.append(star,el('h2','cheer','Well done!'),el('p','context',actualTitle));
    const stats = el('dl','stats');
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
    const sheet = panel(deadline ? 'Five minutes done!' : 'Practice paused', () => timer(true));
    sheet.append(el('p','context',actualTitle+' · '+clock()));
    const resume = el('button','button',deadline ? 'Keep going' : 'Continue');
    resume.onclick = () => sheet.close();
    const finish = el('button','again','Finish for now');
    finish.onclick = () => { sheet.close(); complete(false); };
    const back = el('a','again','All weeks');
    back.href = home;
    sheet.append(resume,finish,back);
    sheet.showModal();
  }
  pause.onclick = () => pausePractice();
  info.onclick = () => {
    timer(false);
    clearInteraction();
    guide(cards[pos]?.note, () => timer(true));
  };
  prev.onclick = () => go(pos-1);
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
    resetHighlights();
  }
  function resetHighlights() {
    const section = sections[pos];
    section?.classList.remove('playing','separated','spoken-example');
    section?.querySelector('.sounding')?.classList.remove('sounding');
  }
  function play(action, i) {
    const c = cards[pos], section = sections[pos];
    if (!c) return;
    const parts = window.PhonicsSounds?.[c.value];
    let sequence;
    if (action === 'example') sequence = [{text:c.example}];
    else if (c.example) sequence = [{sound:window.phonicsMarkSound?.(c.value,c.example) || c.value}];
    else if (action === 'slide' && parts) sequence = [{sound:parts[i],i}];
    else if (action === 'blend' && parts) {
      sequence = parts.map((sound,i) => ({sound,i})).concat({text:c.value});
    } else sequence = [{text:c.value}];
    resetHighlights();
    section.classList.add('playing');
    section.classList.toggle('spoken-example', action === 'example');
    audio.play(sequence, item => {
      section.querySelector('.sounding')?.classList.remove('sounding');
      section.classList.toggle('separated',item.i != null);
      if (item.i != null) section.querySelectorAll('.unit')[item.i]?.classList.add('sounding');
    }, ok => {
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
    play(btn.matches('.example') ? 'example' : btn.matches('.split') ? 'blend' : 'word');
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
    if (!word || !sections[pos]?.contains(word) || !sections[pos].querySelector('.split')) return;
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
