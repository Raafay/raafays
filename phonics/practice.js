(() => {
  'use strict';
  const key = 'phonics.reception.v1';
  const shapes = {
    forward: '<path d="M4 12h16m-7-7 7 7-7 7" stroke-width="3.2"/>',
    next: '<path d="m9 5 7 7-7 7"/>',
    previous: '<path d="m15 5-7 7 7 7"/>',
    help: '<path d="M8 8a4 4 0 1 1 6 3.46c-1.5.87-2 1.54-2 3.04M12 19h.01"/>',
    close: '<path d="m6 6 12 12M18 6 6 18"/>',
    pause: '<path stroke-width="4" d="M8 5v14M16 5v14"/>',
    play: '<path fill="currentColor" d="M7 5q0-1.7 1.5-.9l11 7q1.3.9 0 1.8l-11 7Q7 20.7 7 19Z"/>',
    gold: '<path d="M10.4 2.7Q12-.3 13.6 2.7l2.2 4.8 5.1.7q3.4.4.95 2.8l-3.8 3.8.9 5.1q.5 3.2-2.3 1.7L12 19l-4.65 2.6Q4.55 23.1 5 19.9l.9-5.1L2.1 11Q-.3 8.6 3 8.2l5.2-.7Z" fill="#ffc42f" stroke="#df9007" stroke-width="1.1"/><path d="m9.8 9 2.2-4M5 10l2.4-.3" stroke="#fff1a8" stroke-width="1.8"/>',
    listen: '<path d="M3 9v6h4l5 4V5L7 9H3Zm13-1a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"/>',
    blend: '<path stroke-width="3" d="M3 11v2m6-7v12m6-10v8m6-5v2"/>',
    repeat: '<path d="M4 11a8 8 0 1 1 2.3 6.7M4 5v6h6"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'
  };
  function icon(name) {
    return '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">' + shapes[name] + '</svg>';
  }
  function el(tag, cls, text) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text != null) node.textContent = text;
    return node;
  }
  function control(name, label, cls = 'circle') {
    const btn = el('button', cls);
    btn.setAttribute('aria-label', label);
    btn.innerHTML = icon(name);
    return btn;
  }
  function day(offset = 0) {
    const d = new Date();
    d.setDate(d.getDate() + offset);
    return [d.getFullYear(), String(d.getMonth()+1).padStart(2,'0'), String(d.getDate()).padStart(2,'0')].join('-');
  }
  let writable = true;
  function read() {
    try {
      const data = JSON.parse(localStorage.getItem(key));
      if (data && typeof data.weeks === 'object' && data.weeks && Array.isArray(data.review)) return data;
    } catch { writable = false; }
    return {weeks:{},review:[]};
  }
  function save(data) {
    try {
      localStorage.setItem(key, JSON.stringify(data));
      writable = true;
    } catch { writable = false; }
    return writable;
  }
  // Fold old saved copies into one card per sound, keeping distinct readings
  // (moon and book, for instance) and the separate, optional revision deck.
  function cardKey(c) {
    const variant = c.example && ({book:'short',cook:'short',this:'voiced',bags:'buzz'})[c.example];
    return [c.part,c.value,variant || ''].join('|');
  }
  const due = data => {
    const unique = new Map();
    for (const entry of data.review) {
      if (entry?.card?.value && entry.due <= day()) unique.set(cardKey(entry.card),entry);
    }
    return [...unique.values()].slice(0,10);
  };
  function panel(title, onClose) {
    const dialog = el('dialog', 'sheet');
    const close = control('close', 'Close', 'circle dismiss');
    const heading = el('h2', '', title);
    dialog.setAttribute('aria-label', title);
    close.onclick = () => dialog.close();
    dialog.append(heading, close);
    dialog.addEventListener('click', event => {
      const r = dialog.getBoundingClientRect();
      if (event.target === dialog && (event.clientX < r.left || event.clientX > r.right ||
          event.clientY < r.top || event.clientY > r.bottom)) dialog.close();
    });
    dialog.addEventListener('close', () => { dialog.remove(); onClose?.(); });
    document.body.append(dialog);
    return dialog;
  }
  function guide(note, onClose) {
    const sheet = panel('Parent guide', onClose);
    if (note) sheet.append(el('p', 'tip', note));
    for (const [title,body] of [
      ['Listen', 'Let your child try first. Tap a letter or the face to watch the mouth and hear the sound. Tap the example to hear the word.'],
      ['Sound it out', 'Hold a word to hear each sound, then the whole word. Slide a finger across the letters to go at your own pace. Tricky words play as a whole.'],
      ['Move between cards', 'Tap the arrow or swipe up to move on. Swipe down to go back. Each finished card earns a gold star. Finish the lesson to keep a star beside its name.'],
      ['Practise again', 'Each card appears once. Cards you play aloud are saved for an optional review the next day.'],
      ['Record & compare', 'Pause on a card and choose Record & compare. For sounds like m and n, you can get a hint about how long the sound lasted. A grown-up rates the pronunciation and sees a tip. The clip stays on this device and clears on closing.'],
      ['On this device', writable ? 'This browser saves your place and revision cards. No account or microphone is needed.' : 'Storage is unavailable. Progress will last only until you leave this page.']
    ]) sheet.append(el('h3','',title),el('p','',body));
    sheet.showModal();
  }
  window.Practice = {icon,el,control,read,save,day,due,panel,guide,cardKey};
  if (!document.body.classList.contains('home')) return;

  const help = document.querySelector('.help');
  help.hidden = false;
  help.innerHTML = icon('help');
  help.onclick = () => guide();
  const all = [...document.querySelectorAll('.lessons a')];
  const terms = document.querySelector('#terms');
  const quick = document.querySelector('#quick');
  const rows = [...document.querySelectorAll('#weeks h2')];
  const names = ['Autumn','Spring','Summer'];
  terms.setAttribute('role','group');
  terms.setAttribute('aria-label','School term');
  function show(term) {
    [...terms.children].forEach(b => b.setAttribute('aria-pressed',b.textContent.toLowerCase() === term));
    for (const heading of rows) {
      heading.hidden = heading.nextElementSibling.hidden = !heading.id.startsWith(term);
    }
  }
  for (const name of names) {
    const tab = el('button','',name);
    tab.onclick = () => {
      try { history.replaceState(null,'','#'+name.toLowerCase()); } catch {}
      render(name.toLowerCase());
    };
    terms.append(tab);
  }

  function render(selected) {
    const data = read();
    const current = all.find(a => a.dataset.slug === data.last);
    const term = typeof selected === 'string' ? selected : location.hash.slice(1).split('-')[0];
    const lesson = current || all.find(a => term && a.dataset.slug.startsWith(term+'-')) || all[0];
    const progress = data.weeks[lesson.dataset.slug];
    const resume = progress && !progress.finished;
    show(names.some(n => n.toLowerCase() === term) ? term : lesson.dataset.slug.split('-')[0]);
    const hero = el('a', 'hero');
    hero.href = lesson.href;
    const copy = el('div', 'hero-copy');
    copy.append(el('span','hero-week',lesson.dataset.title));
    copy.append(el('strong','',resume ? 'Continue' : progress?.finished ? 'Read again' : 'Start practice'));
    const detail = el('span','hero-detail');
    detail.innerHTML = icon('clock');
    detail.append('5 minutes');
    copy.append(detail);
    const art = el('span','tiles');
    art.setAttribute('aria-hidden','true');
    for (const unit of lesson.dataset.letters.split(' ')) {
      art.append(el('i', unit.length > 1 ? 'compound' : '', unit));
    }
    art.insertAdjacentHTML('beforeend','<svg viewBox="0 0 170 120" fill="none"><path d="M101 5q1 14 13 14-12 0-13 14 0-14-13-14Q101 19 101 5" fill="#ffdc67"/><path d="m15 33-6-7m17 1-2-9m109 81 5 8m6-18 9 4" stroke="#bcd9ff" stroke-width="4" stroke-linecap="round"/><circle cx="158" cy="25" r="4" fill="#7ce4cc"/><circle cx="53" cy="107" r="3" fill="#ffdb74"/></svg>');
    const play = el('span','hero-play');
    play.innerHTML = icon('play');
    hero.append(copy,art,play);
    quick.replaceChildren(hero);
    const waiting = due(data);
    if (waiting.length) {
      const row = el('a','revisit');
      row.href = lesson.href + '?practice=recap';
      row.innerHTML = icon('repeat') + '<strong>Today’s revision</strong><span>' + waiting.length +
        (waiting.length === 1 ? ' card' : ' cards') + '</span>' + icon('next');
      quick.append(row);
    }
    for (const a of all) {
      const {slug, count} = a.dataset;
      const entry = data.weeks[slug];
      const status = a.querySelector('.status');
      const completed = entry?.completed;
      const pct = Math.min(99, Math.round(100 * ((entry?.seen || 0) / Number(count))));
      a.classList.toggle('current',a === current && !entry?.finished);
      a.classList.toggle('completed',!!completed);
      status.innerHTML = completed ? icon('gold') : pct ? '' : icon('next');
      status.classList.toggle('progress', !completed && !!pct);
      status.style.setProperty('--progress',pct+'%');
      a.setAttribute('aria-label', [a.dataset.title, a.querySelector('.preview').textContent,
        completed ? 'completed, gold star' : pct ? pct+'% viewed' : ''].join(' '));
    }
    document.querySelector('#storage').textContent = writable ? 'Progress stays on this device' : 'Progress can’t be saved here';
  }
  render();
  window.addEventListener('pageshow',event => { if (event.persisted) render(); });
  window.addEventListener('hashchange', render);
  window.addEventListener('storage',event => { if (event.key === key) render(); });
})();
