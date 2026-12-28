// The maths cards in the browser: showing a question and taking the answer. Each card only
// looks after itself. The reader in phonics/lesson.js moves between cards, plays the sound
// and keeps the score, through the "reader" it hands over.
(() => {
  'use strict';
  const {Maths, Practice} = window;
  if (!Maths || !Practice || document.body.classList.contains('home')) return;
  const {el, icon, press, shake, year} = Practice;
  const {html, width, pics:P} = Maths;
  const young = /^(reception|year-[12])$/.test(year); // these years hear each question without asking

  // ---------- Making today's cards ----------

  const voice = JSON.parse(document.querySelector('#voice')?.textContent || '{}');
  const {track} = document.body.dataset;
  // Numbers come from files every page shares. The words between them come from this lesson's file.
  function clips(pieces, own) {
    const out = [];
    pieces.forEach((piece, i) => {
      const last = out.length ? pieces[i-1] : null, stop = typeof last === 'string' && /[.?!]$/.test(last) || last?.end;
      const gap = out.length ? stop ? 330 : (typeof last === 'string' ? /[,:]$/.test(last) : last.comma) ? 140 : 20 : 0;
      if (piece.n != null) {
        Maths.numberClips(piece.n,piece.end).forEach((key,k,all) => {
          const [file,start,length] = window.MathsNumbers?.[key] || [];
          out.push({text:k ? '' : Maths.words(+piece.n), skip:k > 0, ...(file != null && {clip:[start,length],track:file}), gap:k ? 0 : gap, whole:all.length > 1});
        });
      } else {
        const text = piece.f ? piece.f + (piece.end ? '.' : '') : piece, clip = own.clips?.[text];
        out.push({text:piece.f || piece, ...(clip && {clip,track:own.track}), gap});
      }
    });
    // If any part is missing, the device's own voice reads the whole line instead of a mix.
    return out.every(item => item.clip) ? out : [{text:Maths.spoken(pieces)}];
  }
  // Keep only the recordings this card needs, so it still talks when it comes back another day.
  const own = (pieces, from) => Object.fromEntries(pieces.filter(p => p.n == null).map(p => p.f ? p.f + (p.end ? '.' : '') : p).filter(t => from[t]).map(t => [t,from[t]]));
  function fill(card) {
    const q = Maths.make(card.line,card.seed,young), about = {clips:card.clips,track:card.track};
    const parts = [...q.speech,...(q.helpSpeech || []),...(q.items || []).flatMap(item => item.speech || [])];
    const saved = {kind:'maths',line:card.line,seed:card.seed,value:card.line + '#' + card.seed,part:card.part,year:card.year,track:card.track,clips:own(parts,card.clips),...(card.stretch && {stretch:1})};
    const plain = (q.ask && !q.sum?.includes('=') ? q.ask : q.sum || q.ask).replace(/\n/g,' ');
    return {...q,...saved,saved,task:true,aloud:young && q.how !== 'drill',tag:card.stretch ? '' : card.part,tone:card.part === 'Look back' ? 'back' : card.stretch ? 'stretch' : 'task',
      said:clips(q.speech,about),helpSaid:young && q.helpSpeech ? clips(q.helpSpeech,about) : null,sayItem:item => clips(item.speech,about),
      short:q.how === 'drill' ? 'Quick facts' : q.how === 'check' ? 'Tables check' : plain,
      hear:'Hear the question'};
  }
  // A fresh set of questions each time, never the same one twice in a lesson.
  function fresh(sections) {
    const seen = new Set();
    return sections.map((section,idx) => {
      const data = JSON.parse(section.dataset.card), part = section.querySelector('.part').textContent;
      if (data.look) {
        const note = section.querySelector('.note').textContent;
        return {idx,kind:'look',part,value:'look ' + document.body.dataset.lesson + idx,year,note,html:section.querySelector('.look').innerHTML,tag:part,tone:'sound',aloud:young,short:note,hear:'Hear it read out',
          said:data.say ? [{text:data.say,...(voice[data.say] && {clip:voice[data.say],track})}] : [{text:note}]};
      }
      let card;
      for (let i = 0; i < 30; i++) {
        card = fill({line:data.q,seed:Math.floor(Math.random() * Maths.POOL),part,year,track,clips:voice,stretch:data.stretch});
        const same = [card.ask,card.sum,card.pic,(card.options || card.tiles || []).join()].join('|');
        if (!seen.has(same)) { seen.add(same); break; }
      }
      return {...card,idx};
    });
  }

  // ---------- Parts that cards share ----------

  const block = (cls, inner) => { const node = el('div',cls); node.innerHTML = inner; return node; };
  function top(c, extra) {
    const nodes = [];
    if (c.title) nodes.push(el('p','caption',c.title));
    if (c.ask) { const ask = el('p','ask'); ask.innerHTML = html(c.ask); if (c.ask.length > 95) ask.classList.add('long'); nodes.push(ask); }
    if (c.pic && !extra?.noPic) nodes.push(block('pic-box',c.pic));
    return nodes;
  }
  const helpLine = () => { const p = el('p','help'); p.setAttribute('role','status'); return p; };
  function say(line, text, cls = '') { line.innerHTML = html(text); line.className = 'help ' + cls; line.classList.toggle('long',text.length > 80); }
  // What happens after a wrong try: first a hint, and after two tries the answer to copy.
  function missed(c, reader, line, state, answer) {
    state.misses++;
    if (state.misses === 1 || !answer) { if (c.help) say(line,c.help); }
    else say(line,answer,'shown');
    reader.wrong('Not yet. ' + (line.textContent || 'Try again.'));
    if (c.helpSaid && state.misses === 1) reader.play(c.helpSaid);
  }
  function right(c, reader, line, state, focused) {
    state.solved = true;
    if (c.why) say(line,c.why,'why'); else { line.textContent = ''; }
    reader.solved(!state.misses,[],focused);
  }
  function button(label, cls, name) {
    const node = el('button',cls);
    node.setAttribute('aria-label',label);
    node.innerHTML = icon(name);
    return node;
  }

  // ---------- A number pad ----------

  function pad(type, erase, done, {point, minus} = {}) {
    const box = el('div','pad' + (point || minus ? ' wide' : ''));
    const key = (text,label) => { const k = el('button','key',text); if (label) k.setAttribute('aria-label',label); press(k,() => type(text)); return k; };
    const back = button('Delete','key erase','erase'), tick = button('Check my answer','key tick','tick');
    press(back,erase);
    press(tick,done);
    if (point && !minus || minus && !point) tick.classList.add('double');
    box.append(...['1','2','3','4','5'].map(t => key(t)),...(point ? [key('.','point')] : minus ? [key('−','minus')] : []),back,
      ...['6','7','8','9','0'].map(t => key(t)),...(point && minus ? [key('−','minus')] : []),tick);
    return box;
  }
  const digit = event => event.key === ',' ? '.' : event.key === '-' ? '−' : event.key;
  // Numbers over a thousand are shown with commas, as they are in school.
  const commas = t => t.replace(/^(−?)(\d+)/,(_,s,d) => s + (d.length > 3 ? d.replace(/\B(?=(\d{3})+$)/g,',') : d));
  const value = t => t === '' || t === '−' || t === '.' ? NaN : +t.replace('−','-');

  // The line of maths with its boxes. It looks after what is typed, and which box is next.
  function boxes(sum, {digital, plain} = {}, change = () => {}) {
    const line = el('p','sum');
    line.innerHTML = html(sum,i => `<button class="box" data-i="${i}"></button>`);
    line.style.setProperty('--n',width(sum)); line.style.setProperty('--l',sum.split('\n').length);
    const cells = [...line.querySelectorAll('.box')], typed = cells.map(() => ''), fixed = cells.map(() => false);
    let at = 0;
    function draw() {
      cells.forEach((cell,i) => {
        cell.textContent = digital || plain ? typed[i] : commas(typed[i]);
        cell.classList.toggle('next',i === at && !fixed[i]);
        cell.classList.toggle('right',fixed[i]);
        cell.setAttribute('aria-label',(cells.length > 1 ? 'Box ' + (i+1) + ' of ' + cells.length : 'Your answer') + ': ' + (typed[i] || 'empty'));
      });
      change();
    }
    const free = from => { for (let k = 0; k < cells.length; k++) { const i = (from+k) % cells.length; if (!fixed[i] && !typed[i]) return i; } return -1; };
    cells.forEach((cell,i) => press(cell,() => { if (!fixed[i]) { at = i; draw(); } }));
    draw();
    return {line,cells,typed,fixed,
      type(t) {
        if (fixed[at]) return;
        const now = typed[at];
        if (t === '−' ? now : t === '.' ? now.includes('.') : now.replace(/\D/g,'').length > 8) return;
        typed[at] = t === '.' && !now ? '0.' : now + t;
        // The hours of a clock are at most two digits, so move on to the minutes.
        if (digital && typed[at].length === 2 && at === 0 && !typed[1]) at = 1;
        draw();
      },
      erase() { if (!typed[at] && at && !fixed[at-1]) at--; if (!fixed[at]) typed[at] = typed[at].slice(0,-1); draw(); },
      empty: () => free(at), go(i) { at = i; draw(); }, draw,
      set(i,t,done = true) { typed[i] = t; fixed[i] = done; },
      clearWrong() { typed.forEach((_,i) => { if (!fixed[i]) typed[i] = ''; }); at = Math.max(0,free(0)); draw(); }};
  }
  function matches(c, typed) { // which boxes are right
    if (c.accept === 'equal') {
      const v = list => { const n = list.map(value); return n.length === 3 ? n[0] + n[1] / n[2] : n[0] / n[1]; };
      const ok = Math.abs(v(typed) - v(c.answer)) < 1e-9 && (typed.length < 3 || value(typed[1]) < value(typed[2]));
      return ok ? typed.map(() => true) : typed.map((t,i) => value(t) === value(c.answer[i]));
    }
    return typed.map((t,i) => value(t) === value(c.answer[i]) && (!c.digital || i === 0 || t.length === 2));
  }
  const filled = c => { let i = 0; const text = (c.sum || '_').split('\n').pop(); return text.replace(/_/g,() => commas(String(c.answer[i++]).replace('-','−'))); };

  function typing(c, reader) {
    const state = {misses:0,solved:false}, help = helpLine(), sum = boxes(c.sum,{digital:c.digital,plain:c.plain});
    if (c.prose) sum.line.classList.add('prose');
    let clearing;
    function settle() { if (!clearing) return; clearTimeout(clearing); clearing = null; sum.cells.forEach(cell => cell.classList.remove('bad')); sum.clearWrong(); }
    function check() {
      if (state.solved || clearing) return;
      const gap = sum.empty();
      if (gap >= 0) { sum.go(gap); return shake(sum.cells[gap]); }
      const ok = matches(c,sum.typed), all = ok.every(Boolean);
      if (all) {
        const focused = keys.contains(document.activeElement);
        // Show it written properly, such as £3.50 for 3.5.
        sum.cells.forEach((_,i) => sum.set(i,c.accept === 'equal' ? sum.typed[i] : String(c.answer[i]).replace('-','−')));
        sum.draw();
        sum.line.classList.add('solved');
        keys.classList.add('done');
        keys.inert = true;
        return right(c,reader,help,state,focused);
      }
      ok.forEach((good,i) => { if (good && c.accept !== 'equal') sum.set(i,sum.typed[i]); else sum.cells[i].classList.add('bad'); });
      shake(sum.line);
      missed(c,reader,help,state,/^_$|^£_$|^_ \S+$/.test(c.sum.split('\n').pop()) ? 'It is ' + filled(c) + '. Now you type it.' : filled(c));
      clearing = setTimeout(settle,900);
    }
    const keys = pad(t => { if (!state.solved) { settle(); sum.type(t); } },() => { if (!state.solved) { settle(); sum.erase(); } },check,{point:c.point,minus:c.negative});
    return {nodes:[...top(c),sum.line,help,keys], busy:() => !state.solved && sum.typed.some(Boolean), key(event) {
      const t = digit(event);
      if (/^\d$/.test(t) || t === '.' && c.point || t === '−' && c.negative) { settle(); if (!state.solved) sum.type(t); return true; }
      if (event.key === 'Backspace') { settle(); if (!state.solved) sum.erase(); return true; }
      if (event.key === 'Enter' && !state.solved) { check(); return true; }
      return false;
    }};
  }

  // ---------- Choosing ----------

  function picking(c, reader) {
    const state = {misses:0,solved:false}, help = helpLine(), list = el('div','options'), line = c.sum && el('p','sum');
    if (line) { line.innerHTML = html(c.sum,() => '<span class="hole"></span>'); line.style.setProperty('--n',width(c.sum)); line.style.setProperty('--l',c.sum.split('\n').length); }
    const longest = Math.max(...c.options.map(o => c.pictures ? 0 : width(o)));
    if (c.pictures) {
      // Wide drawings go one under the other. Square ones go side by side.
      const shape = c.options.map(o => { const [,w,h] = /viewBox="\S+ \S+ ([\d.]+) ([\d.]+)"/.exec(o); return w / h; }), wide = shape.reduce((x,y) => x+y,0) / shape.length > 1.7;
      list.className = 'options pictures ' + (wide ? 'rows' : 'cols') + ' of' + c.options.length;
    } else {
      const n = c.options.length;
      list.classList.add(c.row || longest * n < 21.5 && n < 5 ? 'line' : longest < 15 ? 'short' : 'text','of' + n);
      list.style.setProperty('--n',longest);
      list.style.setProperty('--of',n);
    }
    const buttons = c.options.map((option,i) => {
      const b = el('button','option');
      if (c.pictures) { b.innerHTML = option; b.setAttribute('aria-label',c.names ? 'Choice ' + (i+1) : ''); }
      else { b.innerHTML = '<span>' + html(option) + '</span>'; if (c.names && /[<=>]/.test(option)) b.setAttribute('aria-label',c.names[i]); }
      b.onclick = () => choose(i);
      list.append(b);
      return b;
    });
    function choose(i) {
      const b = buttons[i];
      if (!b || b.disabled || state.solved) return;
      const focused = document.activeElement === b;
      if (i !== c.right) {
        b.classList.add('no');
        b.disabled = true;
        shake(b);
        if (focused) buttons.find(o => !o.disabled).focus({preventScroll:true});
        return missed(c,reader,help,state);
      }
      b.classList.add('yes');
      if (!c.pictures) b.insertAdjacentHTML('beforeend',icon('tick'));
      buttons.forEach(o => { if (o !== b) o.disabled = true; });
      if (line) { const hole = line.querySelector('.hole'); if (hole) { hole.textContent = c.options[i]; hole.classList.add('filled'); } }
      right(c,reader,help,state,focused);
    }
    const nodes = top(c), look = {};
    if (c.flash) { // show it, then hide it
      const box = nodes.find(n => n.classList.contains('pic-box')), again = el('button','again-look','Look again');
      let timer;
      look.arrive = () => { clearTimeout(timer); if (state.solved) return; box.classList.remove('hidden'); timer = setTimeout(() => box.classList.add('hidden'),1700); };
      look.leave = () => clearTimeout(timer);
      again.onclick = look.arrive;
      nodes.push(again);
    }
    return {nodes:[...nodes,...(line ? [line] : []),list,help], busy:() => state.misses > 0 && !state.solved, ...look, key(event) {
      if (!/^[1-9]$/.test(event.key) || event.key > buttons.length || c.options.some(o => /^\d+$/.test(o))) return false;
      choose(event.key-1);
      return true;
    }};
  }

  // Put tiles in order, or find the two that go together.
  function ordering(c, reader) {
    const state = {misses:0,solved:false}, help = helpLine(), two = c.how === 'two', bank = el('div','bank'), long = c.tiles.reduce((n,t) => n + width(t) + 1,0) > 19 || c.wide;
    const slots = el('div','places' + (long ? ' tall' : '') + (/\{/.test(c.tiles[0]) ? ' tops' : '')), cells = two ? [] : c.answer.map(() => slots.appendChild(el('span','place')));
    bank.classList.toggle('wide',long);
    let at = 0, held = [];
    const buttons = c.tiles.map(text => { const t = el('button','tile'); t.innerHTML = html(text); t.dataset.t = text; press(t,() => choose(t)); bank.append(t); return t; });
    const mark = () => { cells.forEach((cell,i) => cell.classList.toggle('next',i === at)); slots.setAttribute('aria-label',at + ' of ' + c.answer.length + ' in place'); };
    slots.setAttribute('role','img');
    function choose(tile) {
      if (tile.disabled || state.solved) return;
      const focused = document.activeElement === tile;
      if (two) {
        if (held.includes(tile)) { held = held.filter(t => t !== tile); tile.classList.remove('held'); return; }
        held.push(tile); tile.classList.add('held');
        if (held.length < 2) return;
        const [x,y] = held.map(t => +t.dataset.t.replace(/,/g,'')), ok = (c.make[0] === 'x' ? x*y : x+y) === c.make[1], pair = held;
        held = [];
        if (ok) { bank.classList.add('done'); buttons.forEach(t => { t.disabled = true; }); return right(c,reader,help,state,focused); }
        pair.forEach(shake);
        setTimeout(() => pair.forEach(t => t.classList.remove('held')),450);
        return missed(c,reader,help,state,c.answer.join(' and ') + ' make ' + Maths.show(c.make[1]) + '.');
      }
      if (tile.dataset.t !== c.answer[at]) { shake(tile); if (state.misses) buttons.find(t => !t.disabled && t.dataset.t === c.answer[at]).classList.add('hint'); return missed(c,reader,help,state); }
      cells[at].innerHTML = html(c.answer[at]);
      cells[at].classList.add('filled');
      tile.classList.remove('hint');
      tile.disabled = true;
      at++;
      mark();
      if (at < c.answer.length) { if (focused) buttons.find(t => !t.disabled)?.focus({preventScroll:true}); return; }
      slots.classList.add('solved');
      bank.classList.add('done');
      right(c,reader,help,state,focused);
    }
    mark();
    return {nodes:[...top(c),...(two ? [] : [slots]),help,bank], busy:() => at > 0 && !state.solved, key:() => false};
  }

  // ---------- Answering on the picture ----------

  // A drawing to tap, with a tick to check it. "read" gives the answer so far.
  function board(c, reader, setup) {
    const state = {misses:0,solved:false}, help = helpLine(), box = block('pic-box live',c.pic), done = button('Check my answer','check-key','tick');
    const svg = box.querySelector('svg'), parts = setup(svg,state,box);
    svg.removeAttribute('role');
    function check() {
      if (state.solved) return;
      const answer = parts.read();
      if (answer == null) return shake(done);
      if (!parts.right(answer)) { shake(box); return missed(c,reader,help,state,parts.show?.()); }
      const focused = document.activeElement === done;
      box.classList.add('solved');
      box.inert = true;
      done.classList.add('gone');
      right(c,reader,help,state,focused);
    }
    done.onclick = check;
    const [first,...rest] = top(c,{noPic:true});
    return {nodes:[first,...rest,box,...(parts.under || []),help,done], busy:() => !state.solved && !!parts.started?.(), key(event) {
      if (event.key === 'Enter' && !state.solved && !event.target.closest?.('button,[role=button]')) { check(); return true; }
      return !state.solved && !!parts.key?.(event);
    }};
  }
  // Make a part of a drawing act like a button.
  function tappable(node, label, act) {
    node.setAttribute('role','button');
    node.setAttribute('tabindex','0');
    node.setAttribute('aria-label',label);
    node.classList.add('tap');
    node.addEventListener('click',act);
    node.addEventListener('keydown',event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); event.stopPropagation(); act(); } });
  }
  function point(svg, event) { // where a finger is, in the drawing's own units
    const at = new DOMPoint(event.clientX,event.clientY).matrixTransform(svg.getScreenCTM().inverse());
    return [at.x,at.y];
  }
  function drag(svg, move) {
    svg.style.touchAction = 'none';
    let on = null;
    svg.addEventListener('pointerdown',event => { if (event.button) return; on = event.pointerId; svg.setPointerCapture(on); move(...point(svg,event),true); });
    svg.addEventListener('pointermove',event => { if (event.pointerId === on) move(...point(svg,event),false); });
    for (const end of ['pointerup','pointercancel']) svg.addEventListener(end,() => { on = null; });
  }
  const SVG = 'http://www.w3.org/2000/svg';
  const shape = (tag, more) => { const node = document.createElementNS(SVG,tag); for (const [k,v] of Object.entries(more)) node.setAttribute(k,v); return node; };

  const BOARDS = {
    fill:c => svg => { // counters in a frame
      const cells = [...svg.querySelectorAll('.cell')], on = cells.map((_,i) => i < c.have);
      cells.forEach((cell,i) => {
        const r = cell.querySelector('rect'), x = +r.getAttribute('x') + 22, y = +r.getAttribute('y') + 22;
        cell.querySelector('circle')?.remove();
        const dot = shape('circle',{cx:x,cy:y,r:16,fill:i < c.have ? '#4a74f0' : '#ffcb3d'});
        dot.style.display = on[i] ? '' : 'none';
        cell.append(dot);
        if (i >= c.have) tappable(cell,'Space ' + (i+1),() => { on[i] = !on[i]; dot.style.display = on[i] ? '' : 'none'; cell.setAttribute('aria-pressed',on[i]); });
      });
      const count = () => on.filter(Boolean).length;
      return {read:() => count() === c.have ? null : count(),right:n => n === c.answer,started:() => count() > c.have,show:() => 'You have ' + count() + '. You need ' + c.answer + '.'};
    },
    shade:c => svg => {
      const parts = [...svg.querySelectorAll('.part')], on = parts.map(() => false);
      parts.forEach((part,i) => tappable(part,'Part ' + (i+1),() => { on[i] = !on[i]; part.setAttribute('fill',on[i] ? '#ffcb3d' : '#fff'); part.setAttribute('aria-pressed',on[i]); }));
      const count = () => on.filter(Boolean).length;
      return {read:() => count() || null,right:n => n === c.answer,started:() => count() > 0,show:() => 'Shade ' + c.answer + ' of the ' + c.parts + ' parts.'};
    },
    line:c => svg => {
      const {from,to,step} = c.along, count = Math.round((to-from) / step), x0 = +svg.dataset.x0, long = svg.dataset.x1 - x0, X = v => x0 + (v-from) / (to-from) * long, base = +/M[\d.]+ ([\d.]+)L/.exec(svg.innerHTML)[1];
      const mark = shape('g',{class:'marker'});
      mark.innerHTML = '<path d="M0 -10v-16" stroke="#e04a31" stroke-width="3.4"/><circle r="8" fill="#e04a31" stroke="#fff" stroke-width="2"/>';
      let at = null;
      svg.append(mark);
      mark.style.display = 'none';
      const put = k => { at = Math.max(0,Math.min(count,k)); mark.style.display = ''; mark.setAttribute('transform','translate(' + X(from + at*step) + ' ' + base + ')'); };
      drag(svg,x => put(Math.round((x-x0) / long * count)));
      return {read:() => at == null ? null : Maths.tidy(from + at*step),right:v => v === c.answer,started:() => at != null,show:() => 'Each mark is ' + Maths.show(step) + '. Count ' + Math.round((c.answer-from)/step) + ' marks from ' + Maths.show(from) + '.',
        key(event) { if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return false; put(at == null ? 0 : at + (event.key === 'ArrowRight' ? 1 : -1)); return true; }};
    },
    clock:c => svg => {
      const hour = svg.querySelector('.hour'), minute = svg.querySelector('.minute');
      let t = 0, moved = false, hand = null, turned = 0;
      const draw = () => { hour.setAttribute('transform','rotate(' + (t/2) + ' 84 84)'); minute.setAttribute('transform','rotate(' + (t%60*6) + ' 84 84)'); };
      const set = v => { t = ((v % 720) + 720) % 720; moved = true; draw(); };
      drag(svg,(x,y,first) => {
        const angle = (Math.atan2(x-84,84-y) * 180 / Math.PI + 360) % 360, far = Math.hypot(x-84,y-84);
        if (first) { // take the nearer hand
          const off = a => { const d = Math.abs(angle - a % 360) % 360; return Math.min(d,360-d); };
          hand = off(t/2) < off(t%60*6) - 4 || far < 42 && off(t/2) < 60 ? 'hour' : 'minute';
          turned = t % 60;
        }
        if (hand === 'minute') { // the short hand follows, as it does on a real clock
          let m = Math.round(angle / 6 / c.step) * c.step % 60, step = m - turned;
          if (step > 30) step -= 60; if (step < -30) step += 60;
          turned = m;
          if (step) set(t + step);
        } else set(Math.round((angle - t%60/2) / 30) * 60 + t % 60);
      });
      return {read:() => moved ? t : null,right:v => v === c.answer,started:() => moved,show:() => { const h = Math.floor(c.answer/60) || 12, m = c.answer % 60; return 'The long hand points to ' + (m/5 || 12) + '. The short hand is ' + (m ? m < 30 ? 'a little past ' : m === 30 ? 'halfway past ' : 'nearly at ' : 'on ') + (m > 30 ? h % 12 + 1 : h) + '.'; },
        key(event) { const d = {ArrowRight:c.step,ArrowLeft:-c.step,ArrowUp:60,ArrowDown:-60}[event.key]; if (!d) return false; set(t + d); return true; }};
    },
    plot:c => svg => {
      const spots = [...svg.querySelectorAll('.spot')], mark = shape('circle',{r:7,fill:'#e04a31',stroke:'#fff','stroke-width':2});
      let at = null;
      mark.style.display = 'none';
      svg.querySelector('.spot').parentNode.append(mark);
      const put = p => { const s = spots.find(q => +q.dataset.x === p[0] && +q.dataset.y === p[1]); if (!s) return; at = p; mark.style.display = ''; mark.setAttribute('cx',s.getAttribute('cx')); mark.setAttribute('cy',s.getAttribute('cy')); };
      // Tap a point, or slide to it. The nearest one to the finger counts.
      drag(svg,(x,y) => {
        const far = s => Math.hypot(s.getAttribute('cx')-x,s.getAttribute('cy')-y), near = spots.reduce((a,b) => far(b) < far(a) ? b : a);
        put([+near.dataset.x,+near.dataset.y]);
      });
      return {read:() => at,right:([x,y]) => x === c.answer[0] && y === c.answer[1],started:() => !!at,show:() => 'Go to ' + Maths.show(c.answer[0]) + ' along the bottom. Then go to ' + Maths.show(c.answer[1]) + ' up the side.',
        key(event) { const d = {ArrowRight:[1,0],ArrowLeft:[-1,0],ArrowUp:[0,1],ArrowDown:[0,-1]}[event.key]; if (!d) return false; put(at ? [at[0]+d[0],at[1]+d[1]] : [0,0]); return true; }};
    },
    squares:c => svg => { // finish a picture that matches on both sides
      const on = new Set();
      svg.querySelectorAll('.square').forEach(s => {
        const x = +s.dataset.x, id = x + ',' + s.dataset.y;
        if (x < c.half) return;
        tappable(s,'Row ' + (+s.dataset.y+1) + ', column ' + (x+1),() => { if (on.has(id)) on.delete(id); else on.add(id); s.setAttribute('fill',on.has(id) ? '#ffcb3d' : '#fff'); s.setAttribute('aria-pressed',on.has(id)); });
      });
      return {read:() => on.size || null,right:() => on.size === c.answer.length && c.answer.every(id => on.has(id)),started:() => on.size > 0,show:() => 'You need ' + c.answer.length + ' squares. Match them one row at a time.'};
    },
    coins:c => (svg,state,box) => { // tap coins to pay an amount
      const tray = el('div','tray'), got = [];
      tray.setAttribute('aria-label','Coins you have picked');
      const total = () => got.reduce((a,b) => a+b,0);
      const draw = () => { tray.replaceChildren(...got.map((p,i) => { const b = el('button','coin-key'); b.innerHTML = P.coins([p]); b.setAttribute('aria-label','Put back ' + Maths.money(p)); b.onclick = () => { if (state.solved) return; got.splice(i,1); draw(); }; return b; })); };
      svg.querySelectorAll('.coin').forEach(coin => tappable(coin,'Add ' + Maths.money(+coin.dataset.p),() => { if (got.length < 14 && !state.solved) { got.push(+coin.dataset.p); draw(); } }));
      draw();
      return {under:[tray],read:() => total() || null,right:v => v === c.answer,started:() => got.length > 0,show:() => 'You have ' + Maths.money(total()) + '. You need ' + Maths.money(c.answer) + '.'};
    }
  };

  // ---------- Written methods ----------

  // One digit at a time, in columns. The carried digits write themselves in.
  function columns(c, reader) {
    const state = {misses:0,solved:false}, help = helpLine(), tip = el('p','tip-line'), {grid} = c, box = el('div','working');
    tip.setAttribute('role','status');
    box.style.setProperty('--w',grid.w);
    box.style.setProperty('--h',grid.h);
    const cellAt = {};
    let at = 0, tries = 0;
    function put({x,y,t,cls,line,from,to,cross,wide}) {
      if (line != null) { const rule = el('i','rule'); rule.style.gridArea = (line+1) + ' / ' + (from+1) + ' / auto / ' + (to+1); box.append(rule); return; }
      if (cls?.includes('small')) { box.querySelector('.small[data-at="' + x + ',' + y + '"]')?.remove(); }
      const node = el('span','digit ' + (cls || ''),t);
      node.dataset.at = x + ',' + y;
      node.style.gridArea = (y+1) + ' / ' + (x+1) + (wide ? ' / auto / span ' + wide : '');
      box.append(node);
      if (cross) cellAt[cross.join()]?.classList.add('crossed');
      if (!cls) cellAt[x + ',' + y] = node;
      return node;
    }
    grid.cells.forEach(put);
    grid.lines.forEach(l => put({line:l.y,from:l.from,to:l.to}));
    if (c.bus) { const bus = el('i','bus'); bus.style.gridArea = (c.bus.y+1) + ' / ' + (c.bus.x+1) + ' / auto / ' + (c.bus.to+1); box.append(bus); }
    const holes = grid.steps.map(s => { const node = el('span','digit hole-digit'); node.style.gridArea = (s.y+1) + ' / ' + (s.x+1); box.append(node); return node; });
    const table = c.table && el('p','facts-line','The ' + c.table[0] + ' times table: ' + c.table.join(', '));
    function ready() {
      const s = grid.steps[at];
      if (s.clear) box.querySelectorAll('.carry').forEach(n => n.remove());
      (s.before || []).forEach(put);
      holes.forEach((h,i) => h.classList.toggle('next',i === at));
      tip.textContent = s.tip;
      tip.classList.remove('wrong');
    }
    function type(t) {
      if (state.solved || !/^\d$/.test(t)) return;
      const s = grid.steps[at], hole = holes[at];
      hole.classList.remove('bad');
      if (+t !== s.d) {
        hole.textContent = t;
        hole.classList.add('bad');
        shake(hole);
        setTimeout(() => { if (hole.classList.contains('bad')) { hole.textContent = ''; hole.classList.remove('bad'); } },700);
        tries++;
        state.misses++;
        // The first time, just try again. After that, say how this column works.
        if (tries > 1) { tip.textContent = s.help; tip.classList.add('wrong'); }
        return reader.wrong(tries > 1 ? s.help : 'Not that one. Try again.');
      }
      hole.textContent = t;
      hole.classList.add('done');
      if (s.wipe) box.querySelectorAll('.carry').forEach(n => n.remove());
      s.then.forEach(put);
      help.textContent = '';
      at++; tries = 0;
      if (at < grid.steps.length) return ready();
      holes.forEach(h => h.classList.remove('next'));
      tip.textContent = '';
      const focused = keys.contains(document.activeElement);
      box.classList.add('solved');
      keys.classList.add('done');
      keys.inert = true;
      let i = 0;
      const answer = [].concat(c.answer);
      say(help,c.sum.replace(/_/g,() => Maths.show(answer[i++])),'why');
      state.solved = true;
      reader.solved(!state.misses,[],focused);
    }
    const keys = el('div','pad digits');
    for (const t of '1234567890') { const k = el('button','key',t); press(k,() => type(t)); keys.append(k); }
    ready();
    box.setAttribute('role','group');
    box.setAttribute('aria-label',c.sum.replace(/ = _( r _)?$/,'') + ', set out in columns');
    return {nodes:[box,...(table ? [table] : []),tip,help,keys], busy:() => at > 0 && !state.solved, key(event) { if (!/^\d$/.test(event.key)) return false; type(event.key); return true; }};
  }

  // ---------- Quick facts, and the tables check ----------

  function drill(c, reader) {
    const queue = c.items.map((item,i) => ({...item,i})), dots = el('div','dots'), stage = el('div','stage'), help = helpLine();
    const marks = c.items.map(() => dots.appendChild(el('span','dot'))), wrongOnes = new Set();
    dots.setAttribute('role','img');
    let sum, item, solved = false, showing;
    function next() {
      item = queue.shift();
      c.said = item ? c.sayItem(item) : []; // the speaker reads out the one on show
      dots.setAttribute('aria-label',marks.filter(m => m.classList.contains('on')).length + ' of ' + marks.length + ' done');
      if (!item) {
        solved = true;
        stage.replaceChildren(el('p','sum all-done','All done!'));
        const focused = keys.contains(document.activeElement);
        keys.classList.add('done'); keys.inert = true;
        help.textContent = '';
        return reader.solved(!wrongOnes.size,[],focused);
      }
      sum = boxes(item.sum);
      const ask = item.ask ? el('p','ask small') : null;
      if (ask) ask.innerHTML = html(item.ask);
      stage.replaceChildren(...(ask ? [ask] : []),sum.line);
      help.textContent = '';
    }
    function check() {
      if (solved || showing) return;
      const gap = sum.empty();
      if (gap >= 0) return shake(sum.line);
      const ok = matches(item,sum.typed).every(Boolean);
      if (ok) { sum.cells.forEach((_,i) => sum.set(i,sum.typed[i])); sum.draw(); sum.line.classList.add('solved'); if (!item.again) marks[item.i].classList.add('on'); else marks[item.i].classList.add('on','late'); showing = setTimeout(() => { showing = null; next(); },420); return; }
      // Show the right answer for a moment, then ask it again at the end.
      if (!wrongOnes.has(item.i)) { wrongOnes.add(item.i); reader.wrong('Not yet. ' + item.sum.replace('_',item.answer[0]),{line:item.line,only:item}); }
      queue.push({...item,again:true});
      sum.cells.forEach((cell,i) => { sum.set(i,item.answer[i]); });
      sum.draw();
      sum.line.classList.add('told');
      say(help,'It comes back at the end.');
      showing = setTimeout(() => { showing = null; next(); },2100);
    }
    const keys = pad(t => { if (!solved && !showing) sum.type(t); },() => { if (!solved && !showing) sum.erase(); },check,{point:c.point,minus:c.negative});
    next();
    return {nodes:[dots,stage,help,keys], busy:() => !solved && marks.some(m => m.classList.contains('on')), key(event) {
      const t = digit(event);
      if (/^\d$/.test(t) || t === '.') { if (!solved && !showing) sum.type(t); return true; }
      if (event.key === 'Backspace') { if (!solved && !showing) sum.erase(); return true; }
      if (event.key === 'Enter' && !solved) { check(); return true; }
      return false;
    }};
  }

  // The Year 4 check: 25 questions, six seconds each and three seconds between them.
  function tablesCheck(c, reader) {
    const stage = el('div','stage check-stage'), bar = el('div','time-bar'), fillBar = bar.appendChild(el('div')), count = el('p','count'), help = helpLine();
    let at = -1, timer, sum, state = 'ready', score = 0, missedOnes = [];
    const ready = c.said;
    const start = el('button','button start-check','Start');
    const keys = pad(t => { if (state === 'on') sum.type(t); },() => { if (state === 'on') sum.erase(); },() => { if (state === 'on' && sum.typed[0]) mark(); });
    function intro() {
      state = 'ready'; at = -1; score = 0; missedOnes = []; c.said = ready;
      count.textContent = ''; bar.classList.remove('run');
      stage.replaceChildren(el('p','ask','25 questions, with 6 seconds for each one. There are 3 seconds to rest in between.'),start);
      keys.classList.add('done'); keys.inert = true;
    }
    function ask() {
      at++;
      if (at === c.items.length) return finish();
      state = 'on';
      count.textContent = (at+1) + ' of ' + c.items.length;
      sum = boxes(c.items[at].sum);
      c.said = c.sayItem(c.items[at]);
      stage.replaceChildren(sum.line);
      keys.classList.remove('done'); keys.inert = false;
      bar.classList.remove('run'); void bar.offsetWidth; bar.classList.add('run');
      timer = setTimeout(mark,6000);
    }
    function mark() {
      clearTimeout(timer);
      state = 'rest';
      c.said = [];
      const item = c.items[at], ok = value(sum.typed[0]) === +item.answer[0];
      if (ok) score++; else missedOnes.push(item);
      bar.classList.remove('run');
      // The real check doesn't say what was right, and neither does this one until the end.
      stage.replaceChildren(el('p','rest-line',at === c.items.length - 1 ? 'That was the last one.' : 'Get ready.'));
      timer = setTimeout(ask,3000);
    }
    function finish() {
      state = 'done';
      count.textContent = ''; bar.classList.remove('run');
      keys.classList.add('done'); keys.inert = true;
      const list = el('p','missed-list');
      list.append(...missedOnes.flatMap(i => [el('span','',i.sum.replace('_',i.answer[0])),' ']));
      stage.replaceChildren(el('p','sum all-done',score + ' out of 25'),...(missedOnes.length ? [el('p','ask small','Learn these next:'),list] : [el('p','ask small','Every one right!')]));
      missedOnes.forEach(i => reader.wrong('',{line:i.line,only:i}));
      reader.solved(!missedOnes.length,[],false);
    }
    start.onclick = ask;
    intro();
    return {nodes:[count,bar,stage,help,keys], leave() { clearTimeout(timer); if (state !== 'done') intro(); }, busy:() => state === 'on' || state === 'rest', key(event) {
      if (state === 'ready' && event.key === 'Enter') { ask(); return true; }
      if (state !== 'on') return false;
      if (/^\d$/.test(event.key)) { sum.type(event.key); return true; }
      if (event.key === 'Backspace') { sum.erase(); return true; }
      if (event.key === 'Enter') { if (sum.typed[0]) mark(); return true; }
      return false;
    }};
  }

  // The teaching card at the start.
  function look(c) {
    return {nodes:[block('look',c.html),el('p','explain',c.note)], busy:() => false, key:() => false};
  }

  window.MathsCards = {fresh, restore:card => fill({...card,clips:card.clips || {}}),
    // One fact from a set, saved for another day by itself.
    single:(card,{line,only}) => { const {kind,part,year,track,clips} = card.saved; for (let seed = 0; seed < 400; seed++) { const q = Maths.make(line,seed,young); if (q.sum === only.sum) return {kind,part,year,track,clips,line,seed,value:line + '#' + seed}; } return null; },
    make(c, reader) {
      if (c.kind === 'look') return look(c);
      if (c.how === 'type') return typing(c,reader);
      if (c.how === 'pick') return picking(c,reader);
      if (c.how === 'order' || c.how === 'two') return ordering(c,reader);
      if (c.how === 'column') return columns(c,reader);
      if (c.how === 'drill') return drill(c,reader);
      if (c.how === 'check') return tablesCheck(c,reader);
      return board(c,reader,BOARDS[c.how](c));
    }};
})();
