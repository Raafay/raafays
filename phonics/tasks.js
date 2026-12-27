// The cards a child answers: spelling a word from tiles, typing it, or choosing.
// Each one only looks after its own answer. lesson.js plays the sounds, keeps the
// score and moves between cards, through the "reader" it hands over.
(() => {
  'use strict';
  if (!window.Practice) return;
  const {el, icon} = window.Practice;

  // Act as soon as a finger lands, so fast typing keeps up. A click with no finger
  // before it comes from a keyboard or a screen reader.
  function press(button, act) {
    let touched = false, timer;
    button.addEventListener('pointerdown', event => {
      if (event.button) return;
      clearTimeout(timer);
      touched = true;
      act();
    });
    for (const type of ['pointerup','pointercancel']) {
      button.addEventListener(type, () => { timer = setTimeout(() => { touched = false; },400); });
    }
    button.addEventListener('click', () => { if (!touched) act(); });
  }
  function shake(node) {
    node.classList.remove('shake');
    void node.offsetWidth;
    node.classList.add('shake');
    setTimeout(() => node.classList.remove('shake'),450);
  }
  function slots(count, cls) {
    const row = el('div','slots ' + cls);
    row.setAttribute('role','img');
    const cells = Array.from({length:count}, () => row.appendChild(el('span','slot')));
    return {row,cells};
  }
  // A sentence with a space to fill. "blank" is read out by screen readers.
  function question(before, after) {
    const line = el('p','ask',before);
    const blank = el('span','blank');
    if (after != null) {
      blank.setAttribute('role','img');
      blank.setAttribute('aria-label','blank');
      line.append(blank,after);
    }
    return {line, fill(word) {
      blank.removeAttribute('role');
      blank.removeAttribute('aria-label');
      blank.classList.add('filled');
      blank.textContent = word;
    }};
  }

  // Build a heard word from letter tiles, one space at a time.
  function tiles(c, reader) {
    const {units} = c;
    const {row,cells} = slots(units.length,'built');
    const bank = el('div','bank');
    let at = 0, misses = 0, tries = 0, typed = '';
    // Letters that share one sound, like the a and e in cake, are heard once both are in.
    const soundAt = i => c.sounds && (c.on ? c.sounds[c.on.findIndex(group => group[group.length-1] === i)] : c.sounds[i]);
    const buttons = c.tiles.map(text => {
      const tile = el('button','tile',text);
      press(tile, () => choose(tile));
      bank.append(tile);
      return tile;
    });
    const spare = text => buttons.find(tile => !tile.disabled && tile.textContent === text);
    // Size the spaces so the longest word still fits across a small phone.
    row.style.setProperty('--em',units.reduce((sum,unit) => sum + Math.max(1.1,unit.length*.6+.34) + .16,0));
    bank.classList.toggle('many',buttons.length > 8);
    function describe() {
      cells.forEach((cell,i) => cell.classList.toggle('next',i === at));
      row.setAttribute('aria-label','Your word: ' + (at ? units.slice(0,at).join(' ') + (at < units.length ? ', then ' : '') : '') +
        (at < units.length ? (units.length-at) + ' to go' : ''));
    }
    function wrong(tile) {
      misses++;
      typed = '';
      shake(tile || row);
      if (++tries >= 2) spare(units[at]).classList.add('hint');
      reader.wrong('Not that one. Try again.');
    }
    function choose(tile) {
      if (tile.disabled || at === units.length) return;
      if (tile.textContent !== units[at]) return wrong(tile);
      const sound = soundAt(at);
      const focused = document.activeElement === tile;
      cells[at].textContent = units[at];
      cells[at].classList.add('filled');
      tile.classList.remove('hint');
      tile.disabled = true;
      at++; tries = 0; typed = '';
      describe();
      if (at < units.length) {
        if (focused) buttons.find(t => !t.disabled)?.focus({preventScroll:true});
        reader.play(sound ? [{sound}] : []);
      } else {
        row.classList.add('solved');
        bank.classList.add('done');
        reader.solved(!misses,sound ? [{sound},'word'] : ['word'],focused);
      }
    }
    describe();
    return {nodes:[row,bank], busy:() => at > 0 && at < units.length, key(event) {
      const letter = event.key.toLowerCase().replace("'",'’');
      if (!/^[a-z’-]$/.test(letter) || at === units.length) return false;
      typed += letter;
      if (typed === units[at]) choose(spare(typed));
      else if (!units[at].startsWith(typed)) {
        wrong(buttons.find(t => !t.disabled && t.textContent !== units[at] && t.textContent.startsWith(letter)));
      }
      return true;
    }};
  }

  // Type a heard word. Right letters stay. After two tries the word is shown to
  // learn, and it hides again as soon as typing starts.
  function typing(c, reader) {
    const answer = [...c.answer];
    const {line,fill} = question(...c.gap);
    const {row,cells} = slots(answer.length,'typed');
    const model = el('p','model');
    const keys = el('div','keys');
    const letters = answer.map(() => ''), fixed = answer.map(() => false);
    let misses = 0, solved = false, clearing;
    row.style.setProperty('--em',answer.length);
    model.hidden = true;
    for (const letters of ['qwertyuiop','asdfghjkl','zxcvbnm' + (c.keys || '')]) {
      const keyRow = keys.appendChild(el('div','key-row'));
      for (const letter of letters) {
        const key = el('button','key',letter);
        if (letter === '’') key.setAttribute('aria-label','apostrophe');
        if (letter === '-') key.setAttribute('aria-label','hyphen');
        press(key, () => type(letter));
        keyRow.append(key);
      }
    }
    const erase = el('button','key erase');
    erase.setAttribute('aria-label','Delete');
    erase.innerHTML = icon('erase');
    press(erase, back);
    keys.lastChild.append(erase);

    const same = i => letters[i].toLowerCase() === answer[i].toLowerCase();
    const gapAt = () => letters.findIndex(letter => !letter);
    function draw() {
      const next = solved ? -1 : gapAt();
      cells.forEach((cell,i) => {
        cell.textContent = letters[i];
        cell.classList.toggle('next',i === next);
        cell.classList.toggle('right',fixed[i]);
      });
      model.classList.toggle('covered',letters.some((letter,i) => letter && !fixed[i]));
      row.setAttribute('aria-label',answer.length + ' letters: ' + letters.map(letter => letter || 'blank').join(' '));
    }
    // Take the wrong letters away, after a moment to see them.
    function settle() {
      if (!clearing) return;
      clearTimeout(clearing);
      clearing = null;
      cells.forEach((cell,i) => { cell.classList.remove('bad'); if (!fixed[i]) letters[i] = ''; });
      if (misses >= 2) model.hidden = false;
      draw();
    }
    function type(letter) {
      if (solved) return;
      settle();
      const i = gapAt();
      letters[i] = /[A-Z]/.test(answer[i]) ? letter.toUpperCase() : letter;
      draw();
      if (gapAt() < 0) check();
    }
    function back() {
      if (solved) return;
      if (clearing) return settle();
      let i = letters.length - 1;
      while (i >= 0 && (!letters[i] || fixed[i])) i--;
      if (i >= 0) letters[i] = '';
      draw();
    }
    function check() {
      if (letters.every((_,i) => same(i))) {
        const focused = keys.contains(document.activeElement);
        solved = true;
        row.classList.add('solved');
        keys.classList.add('done');
        keys.inert = true;
        model.classList.add('covered');
        fill(c.answer);
        draw();
        return reader.solved(!misses,['word'],focused);
      }
      misses++;
      model.replaceChildren(...answer.map((letter,i) => el(same(i) ? 'span' : 'b','',letter)));
      letters.forEach((_,i) => { fixed[i] = same(i); cells[i].classList.toggle('bad',!same(i)); });
      draw();
      shake(row);
      reader.wrong(misses >= 2 ? 'Not yet. The word is spelt ' + answer.join(' ') + '. Try again.' : 'Not yet. The right letters stay. Try again.');
      clearing = setTimeout(settle,1100);
    }
    draw();
    const hint = c.hint ? [el('p','hint-line',c.hint)] : [];
    return {nodes:[line,...hint,model,row,keys], busy:() => !solved && letters.some(Boolean), key(event) {
      if (event.key === 'Backspace') { back(); return true; }
      const letter = event.key.toLowerCase().replace("'",'’');
      if (!/^[a-z’-]$/.test(letter)) return false;
      type(letter);
      return true;
    }};
  }

  // Choose the right word or answer.
  function pick(c, reader) {
    const [before,after] = c.value.split('...');
    const {line,fill} = question(before,after === '' ? '.' : after);
    const list = el('div','options');
    const why = el('p','why');
    let misses = 0, solved = false;
    list.classList.toggle('short',c.options.every(option => option.length < 13));
    const buttons = c.options.map((option,i) => {
      const button = el('button','option',option);
      button.onclick = () => choose(i);
      list.append(button);
      return button;
    });
    function choose(i) {
      const button = buttons[i];
      if (!button || button.disabled || solved) return;
      if (i !== c.right) {
        misses++;
        const focused = document.activeElement === button;
        button.classList.add('no');
        button.disabled = true;
        shake(button);
        if (focused) buttons.find(b => !b.disabled).focus({preventScroll:true});
        return reader.wrong('Not that one. Try again.');
      }
      solved = true;
      button.classList.add('yes');
      button.insertAdjacentHTML('beforeend',icon('tick'));
      buttons.forEach(b => { if (b !== button) b.disabled = true; });
      if (after != null) fill(c.options[i]);
      if (c.why) why.textContent = c.why;
      reader.solved(!misses,after != null ? ['answer'] : [],document.activeElement === button);
    }
    return {nodes:[line,list,why], busy:() => misses > 0 && !solved, key(event) {
      if (!/^[1-9]$/.test(event.key) || event.key > buttons.length) return false;
      choose(event.key-1);
      return true;
    }};
  }

  // A small friendly creature marks a made-up word. The same word always gets the same one.
  function creature(word) {
    const pickFrom = (list,step) => list[Math.floor([...word].reduce((n,ch) => n*31 + ch.charCodeAt(0),7)/step) % list.length];
    const colour = pickFrom(['#8fe3d0','#ffd66b','#c3b5fb','#ffb1a3'],1);
    const [body,top] = pickFrom([
      ['M20 84c-6-30 4-54 30-54s36 24 30 54c-1 6-9 6-12 0-3 6-11 6-14 1-3 5-11 5-14-1-3 6-19 6-20 0Z',
        '<path d="M40 32 33 14M60 32l7-18"/><circle cx="32" cy="12" r="5"/><circle cx="68" cy="12" r="5"/>'],
      ['M18 62c0-22 14-34 32-34s32 12 32 34-12 28-32 28-32-6-32-28Z',
        '<path d="M50 30V15"/><path d="M50 15c-9 1-13-4-13-9 8-1 13 2 13 9Zm0 0c9 1 13-4 13-9-8-1-13 2-13 9Z"/>'],
      ['M24 42c0-9 7-14 26-14s26 5 26 14v32c0 11-7 15-26 15s-26-4-26-15Z',
        '<path d="M27 36 18 19l17 9M73 36l9-17-17 9"/>']
    ],4);
    const eyes = pickFrom([
      '<circle cx="50" cy="54" r="12" fill="#fff"/><circle cx="51" cy="55" r="5.5" fill="#172445" stroke="none"/>',
      '<circle cx="39" cy="54" r="8" fill="#fff"/><circle cx="61" cy="54" r="8" fill="#fff"/><g fill="#172445" stroke="none"><circle cx="40" cy="55" r="3.6"/><circle cx="60" cy="55" r="3.6"/></g>'
    ],12);
    return '<svg class="creature" viewBox="0 0 100 100" aria-hidden="true" fill="' + colour + '" stroke="#172445" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round">' +
      top + '<path d="' + body + '"/>' + eyes + '<path d="M42 71q8 7 16 0" fill="none"/></svg>';
  }

  window.PhonicsTasks = {creature,
    make:(c,reader) => (c.kind === 'pick' ? pick : c.tiles ? tiles : typing)(c,reader)};
})();
